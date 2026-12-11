import cron from 'node-cron';
import prisma from '../prisma.js';
import { BUSINESS_RULES } from '../config/constants.js';
import { offerWaitlistForSlot } from './waitlistService.js';
import { changeReservationStatus, syncSlotStatus } from './reservationStatusService.js';
import { relocateMatching } from './relocationService.js';
import { alertLongStays, keepFacultyParked } from './stayService.js';
import { permitDay } from '../utils/permit.js';
import { emitSlotUpdate } from './socketService.js';
import { getManilaDateTimeParts } from '../controllers/reservationController.js';
import { emailUser, notifyUser, notifyZoneStaff } from './notificationService.js';

const REMINDER_LEAD_MINUTES = 15;

async function safeTransition(id, status, opts = {}) {
  try {
    await changeReservationStatus({ reservationId: id, status, actor: null, ...opts });
    return true;
  } catch (err) {
    // Another actor may have changed it between the query and now.
    if (![400, 404, 409].includes(err.status)) {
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

  // 0. A driver whose bay still has another car in it isn't late: keep their grace
  //    period open until it clears, and let them off if it never does.
  const anotherCar = { some: { status: { in: ['occupied', 'overstay'] } } };
  const blocked = { status: 'reserved', startTime: { lte: now }, slot: { reservations: anotherCar } };
  const neverFree = await prisma.reservation.findMany({ where: { ...blocked, endTime: { lte: now } }, select: { id: true } });
  for (const r of neverFree) {
    await safeTransition(r.id, 'cancelled', { reason: 'Another car stayed in your bay. This does not count as a no-show.' });
  }
  await prisma.reservation.updateMany({
    where: { ...blocked, OR: [{ graceFrom: null }, { graceFrom: { lt: now } }] },
    data: { graceFrom: now },
  });

  // 1. Never checked in within the grace period → no-show (slot released, owner notified).
  const noShowReservations = await prisma.reservation.findMany({
    where: {
      status: 'reserved',
      startTime: { lt: leewayThreshold },
      OR: [{ graceFrom: null }, { graceFrom: { lt: leewayThreshold } }],
      slot: { reservations: { none: { status: { in: ['occupied', 'overstay'] } } } },
    },
    select: { id: true },
  });
  for (const r of noShowReservations) {
    if (await safeTransition(r.id, 'no_show', { reason: `Not checked in within ${BUSINESS_RULES.GRACE_PERIOD_MINUTES} minutes` })) {
      noShows += 1;
    }
  }

  await keepFacultyParked(now);

  // 2. Checked in and past the end time without checking out → overstay.
  //    The car may still be there, so the bay stays occupied (never offered to others).
  const endedReservations = await prisma.reservation.findMany({
    where: { status: 'occupied', endTime: { lte: now } },
    select: { id: true },
  });
  for (const r of endedReservations) {
    if (await safeTransition(r.id, 'overstay', { reason: 'End time passed without check-out' })) ended += 1;
  }

  // 2b. Overstays: alert staff once, move the next driver's booking off the bay,
  //     and close overstays left over from a previous day.
  const overstays = await prisma.reservation.findMany({
    where: { status: 'overstay' },
    include: { slot: { include: { zone: true } }, vehicle: { select: { plateNumber: true } } },
  });
  const today = getManilaDateTimeParts(now).dateStr;
  for (const r of overstays) {
    if (getManilaDateTimeParts(r.endTime).dateStr !== today) {
      if (await safeTransition(r.id, 'expired', { reason: 'Auto-closed at the end of the day' })) {
        await notifyZoneStaff(r.slot.zoneId, {
          type: 'staff_bay_check',
          title: 'Check a bay',
          message: `${r.vehicle.plateNumber} never checked out of slot ${r.slot.slotNumber} (${r.slot.zone.name}) yesterday. Make sure the bay is empty.`,
          data: { reservationId: r.id, referenceCode: r.referenceCode, zoneId: r.slot.zoneId },
        });
      }
      continue;
    }
    const alertAt = r.endTime.getTime() + BUSINESS_RULES.OVERSTAY_GRACE_MINUTES * 60 * 1000;
    // Give them a few minutes to pull out before anyone else is affected.
    if (now.getTime() < alertAt) continue;
    if (!r.overstayAlertedAt) {
      await prisma.reservation.update({ where: { id: r.id }, data: { overstayAlertedAt: now } });
      {
        await notifyZoneStaff(r.slot.zoneId, {
          type: 'staff_overstay',
          title: 'Car overstaying',
          message: `${r.vehicle.plateNumber} in slot ${r.slot.slotNumber} (${r.slot.zone.name}) has not checked out ${BUSINESS_RULES.OVERSTAY_GRACE_MINUTES}+ minutes after its booking ended (${r.referenceCode}).`,
          data: { reservationId: r.id, referenceCode: r.referenceCode },
        });
      }
    }
    // The next booking on this bay starting within 30 minutes gets another bay.
    await relocateMatching(
      { slotId: r.slotId, startTime: { lte: new Date(now.getTime() + 30 * 60 * 1000) } },
      { reason: `The driver before you has not left bay ${r.slot.slotNumber} yet.`, excludeSlotIds: [r.slotId], cancelIfNone: false }
    );
  }

  await alertLongStays(now);

  // 2c. Bookings starting now: the bay shows as reserved (and back to available when one ends).
  const touching = await prisma.reservation.findMany({
    where: {
      status: 'reserved',
      OR: [
        { startTime: { lte: now, gt: new Date(now.getTime() - 2 * 60 * 1000) } },
        { startTime: { lte: now }, slot: { status: 'available' } },
      ],
    },
    select: { slotId: true, slot: { select: { zoneId: true } } },
  });
  for (const t of new Map(touching.map((x) => [x.slotId, x])).values()) {
    const sync = await prisma.$transaction((tx) => syncSlotStatus(tx, t.slotId, now));
    if (sync.changed) emitSlotUpdate(t.slotId, sync.status, t.slot.zoneId);
  }

  // 3. Remind people whose parking is about to end.
  const soon = new Date(now.getTime() + REMINDER_LEAD_MINUTES * 60 * 1000);
  const ending = await prisma.reservation.findMany({
    // Faculty are kept parked automatically, so "time's nearly up" would be wrong for them.
    where: { status: 'occupied', endTime: { gt: now, lte: soon }, reminderSentAt: null, user: { isFaculty: false } },
    include: { slot: { select: { slotNumber: true } } },
  });
  for (const r of ending) {
    await prisma.reservation.update({ where: { id: r.id }, data: { reminderSentAt: now } });
    const mins = Math.max(1, Math.round((r.endTime.getTime() - now.getTime()) / 60000));
    const title = 'Parking time ending soon';
    const message = `Your reservation ${r.referenceCode} at slot ${r.slot.slotNumber} ends in about ${mins} minutes. Extend it or check out.`;
    emailUser(r.userId, { title, message });
    await notifyUser(r.userId, {
      type: 'reservation_ending',
      title,
      message,
      data: { reservationId: r.id, referenceCode: r.referenceCode },
    });
    reminders += 1;
  }

  // 3b. Remind people whose booking is about to start (unless they only just made it).
  const lead = 30 * 60 * 1000;
  const starting = await prisma.reservation.findMany({
    where: { status: 'reserved', startTime: { gt: now, lte: new Date(now.getTime() + lead) }, startReminderSentAt: null },
    include: { slot: { include: { zone: { select: { name: true } } } } },
  });
  for (const r of starting) {
    await prisma.reservation.update({ where: { id: r.id }, data: { startReminderSentAt: now } });
    if (r.startTime.getTime() - r.createdAt.getTime() < lead) continue;
    await notifyUser(r.userId, {
      type: 'reservation_starting',
      title: 'Your parking starts soon',
      message: `Slot ${r.slot.slotNumber} at ${r.slot.zone.name} is yours in about ${Math.max(1, Math.round((r.startTime - now) / 60000))} minutes. Check in within ${BUSINESS_RULES.GRACE_PERIOD_MINUTES} minutes of the start or it is released.`,
      data: { reservationId: r.id, referenceCode: r.referenceCode },
    });
    reminders += 1;
  }

  // 3c. Bays whose driver can no longer undo their check-out go to the waitlist.
  const freed = await prisma.reservation.findMany({ where: { waitlistOfferAt: { lte: now } }, select: { id: true, slotId: true } });
  for (const r of freed) {
    const claimed = await prisma.reservation.updateMany({ where: { id: r.id, waitlistOfferAt: { lte: now } }, data: { waitlistOfferAt: null } });
    if (claimed.count) {
      await offerWaitlistForSlot(r.slotId).catch((err) => console.error('[Waitlist] Failed to offer slot:', err.message));
    }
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

  // 6. Permission to park ending within a week: one reminder.
  const ending7 = await prisma.user.findMany({
    where: { status: 'active', permitWarnedAt: null, permitUntil: { gt: now, lte: new Date(now.getTime() + 7 * 86400000) } },
    select: { id: true, permitUntil: true },
  });
  for (const u of ending7) {
    await prisma.user.update({ where: { id: u.id }, data: { permitWarnedAt: now } });
    const title = 'Your parking permission ends soon';
    const message = `You can park on campus until ${permitDay(u.permitUntil)}. Contact the campus parking office to renew it.`;
    emailUser(u.id, { title, message });
    await notifyUser(u.id, { type: 'account_permit', title, message });
  }

  // 7. Declined account requests aren't kept (Data Privacy Act).
  await prisma.accessRequest.deleteMany({ where: { status: 'declined', decidedAt: { lt: new Date(now.getTime() - 30 * 86400000) } } });

  return { noShows, ended, reminders, staleOffers: staleOffers.length };
}

export function startAutoExpiryCron() {
  let running = false;
  const task = cron.schedule('* * * * *', async () => {
    if (running) return; // never overlap runs
    running = true;
    try {
      // Only one server instance may sweep at a time. The lock belongs to this
      // transaction: a session lock could be taken and released on different pooled
      // connections, which would leak it and stop the sweep for good.
      await prisma.$transaction(
        async (tx) => {
          const [{ locked }] = await tx.$queryRaw`SELECT pg_try_advisory_xact_lock(727001) AS locked`;
          if (!locked) return;
          const result = await runReservationSweep();
          if (result.noShows || result.ended) {
            console.log(
              `[CRON] ${result.noShows} no-shows, ${result.ended} overstays, ${result.reminders} reminders at ${new Date().toISOString()}`
            );
          }
        },
        { timeout: 55000, maxWait: 5000 }
      );
    } catch (err) {
      console.error('[CRON] Error during reservation sweep:', err.message);
    } finally {
      running = false;
    }
  });

  console.log('[CRON] 1-minute reservation sweep job started.');
  return task;
}
