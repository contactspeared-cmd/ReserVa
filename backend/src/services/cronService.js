import cron from 'node-cron';
import prisma from '../prisma.js';
import { BUSINESS_RULES } from '../config/constants.js';
import { offerWaitlistForSlot } from './waitlistService.js';
import { changeReservationStatus } from './reservationStatusService.js';
import { notifyUser } from './notificationService.js';

const REMINDER_LEAD_MINUTES = 15;

async function safeTransition(id, status, opts = {}) {
  try {
    await changeReservationStatus({ reservationId: id, status, actor: null, ...opts });
    return true;
  } catch (err) {
    // Another actor may have changed it between the query and now.
    if (err.status !== 400 && err.status !== 404) {
      console.error(`[CRON] Failed to set reservation #${id} to ${status}:`, err.message);
    }
    return false;
  }
}

/** One pass of the housekeeping job. Exported for tests. */
export async function runReservationSweep(now = new Date()) {
  const gracePeriodMs = BUSINESS_RULES.GRACE_PERIOD_MINUTES * 60 * 1000;
  const leewayThreshold = new Date(now.getTime() - gracePeriodMs);
  let noShows = 0;
  let ended = 0;
  let reminders = 0;

  // 1. Never checked in within the grace period → no-show (slot released, owner notified).
  const noShowReservations = await prisma.reservation.findMany({
    where: { status: 'reserved', startTime: { lt: leewayThreshold } },
    select: { id: true },
  });
  for (const r of noShowReservations) {
    if (await safeTransition(r.id, 'no_show', { reason: `Not checked in within ${BUSINESS_RULES.GRACE_PERIOD_MINUTES} minutes` })) {
      noShows += 1;
    }
  }

  // 2. Checked in and past the end time → completed (expired).
  const endedReservations = await prisma.reservation.findMany({
    where: { status: 'occupied', endTime: { lte: now } },
    select: { id: true },
  });
  for (const r of endedReservations) {
    if (await safeTransition(r.id, 'expired', { record: false, reason: 'End time elapsed' })) ended += 1;
  }

  // 3. Remind people whose parking is about to end.
  const soon = new Date(now.getTime() + REMINDER_LEAD_MINUTES * 60 * 1000);
  const ending = await prisma.reservation.findMany({
    where: { status: 'occupied', endTime: { gt: now, lte: soon }, reminderSentAt: null },
    include: { slot: { select: { slotNumber: true } } },
  });
  for (const r of ending) {
    await prisma.reservation.update({ where: { id: r.id }, data: { reminderSentAt: now } });
    const mins = Math.max(1, Math.round((r.endTime.getTime() - now.getTime()) / 60000));
    await notifyUser(r.userId, {
      type: 'reservation_ending',
      title: 'Parking time ending soon',
      message: `Your reservation ${r.referenceCode} at slot ${r.slot.slotNumber} ends in about ${mins} minutes. Extend it or check out.`,
      data: { reservationId: r.id, referenceCode: r.referenceCode },
    });
    reminders += 1;
  }

  // 4. Expire stale waitlist offers and pass the slot to the next person in line.
  const staleOffers = await prisma.preBooking.findMany({
    where: { status: 'notified', expiresAt: { lte: now } },
  });
  for (const offer of staleOffers) {
    await prisma.preBooking.update({ where: { id: offer.id }, data: { status: 'expired' } });
    if (offer.slotId) {
      await offerWaitlistForSlot(offer.slotId).catch((err) =>
        console.error('[Waitlist] Failed to re-offer slot:', err.message)
      );
    }
  }

  // 5. Waiting pre-bookings whose window has passed can never be fulfilled.
  await prisma.preBooking.updateMany({
    where: { status: 'waiting', endTime: { lte: now } },
    data: { status: 'expired' },
  });

  return { noShows, ended, reminders, staleOffers: staleOffers.length };
}

export function startAutoExpiryCron() {
  let running = false;
  const task = cron.schedule('* * * * *', async () => {
    if (running) return; // never overlap runs
    running = true;
    try {
      const result = await runReservationSweep();
      if (result.noShows || result.ended) {
        console.log(
          `[CRON] ${result.noShows} no-shows, ${result.ended} completed, ${result.reminders} reminders at ${new Date().toISOString()}`
        );
      }
    } catch (err) {
      console.error('[CRON] Error during reservation sweep:', err.message);
    } finally {
      running = false;
    }
  });

  console.log('[CRON] 1-minute reservation sweep job started.');
  return task;
}
