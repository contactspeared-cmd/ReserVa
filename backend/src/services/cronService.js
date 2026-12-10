import cron from 'node-cron';
import prisma from '../prisma.js';
import { BUSINESS_RULES } from '../config/constants.js';
import { emitSlotUpdate, emitReservationChange } from './socketService.js';
import { offerWaitlistForSlot } from './waitlistService.js';

export function startAutoExpiryCron() {
  const task = cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();
      const gracePeriodMs = BUSINESS_RULES.GRACE_PERIOD_MINUTES * 60 * 1000;

      const leewayThreshold = new Date(now.getTime() - gracePeriodMs);

      const noShowReservations = await prisma.reservation.findMany({
        where: {
          status: 'reserved',
          startTime: {
            lt: leewayThreshold,
          },
        },
        include: { slot: true },
      });

      for (const res of noShowReservations) {
        await prisma.$transaction(async (tx) => {
          await tx.reservation.update({
            where: { id: res.id },
            data: { status: 'expired' },
          });

          await tx.slot.update({
            where: { id: res.slotId },
            data: { status: 'available' },
          });
        });

        emitSlotUpdate(res.slotId, 'available', res.slot.zoneId);
        emitReservationChange('expired', { id: res.id, reason: '15_min_leeway_exceeded' });

        await offerWaitlistForSlot(res.slotId).catch((err) =>
          console.error('[Waitlist] Failed to offer slot:', err.message)
        );
      }

      const endedReservations = await prisma.reservation.findMany({
        where: {
          status: { in: ['reserved', 'occupied'] },
          endTime: {
            lte: now,
          },
        },
        include: { slot: true },
      });

      for (const res of endedReservations) {
        await prisma.$transaction(async (tx) => {
          await tx.reservation.update({
            where: { id: res.id },
            data: { status: 'expired' },
          });

          await tx.slot.update({
            where: { id: res.slotId },
            data: { status: 'available' },
          });
        });

        emitSlotUpdate(res.slotId, 'available', res.slot.zoneId);
        emitReservationChange('expired', { id: res.id, reason: 'end_time_elapsed' });

        await offerWaitlistForSlot(res.slotId).catch((err) =>
          console.error('[Waitlist] Failed to offer slot:', err.message)
        );
      }

      // Expire stale waitlist offers and pass the slot to the next person in line.
      const staleOffers = await prisma.preBooking.findMany({
        where: { status: 'notified', expiresAt: { lte: now } },
      });

      for (const offer of staleOffers) {
        await prisma.preBooking.update({
          where: { id: offer.id },
          data: { status: 'expired' },
        });
        if (offer.slotId) {
          await offerWaitlistForSlot(offer.slotId).catch((err) =>
            console.error('[Waitlist] Failed to re-offer slot:', err.message)
          );
        }
      }

      if (noShowReservations.length > 0 || endedReservations.length > 0) {
        console.log(
          `[CRON] Auto-expired ${noShowReservations.length} no-shows and ${endedReservations.length} completed reservations at ${now.toISOString()}`
        );
      }
    } catch (err) {
      console.error('[CRON] Error during reservation auto-expiry check:', err.message);
    }
  });

  console.log('[CRON] 1-minute reservation auto-expiry job started.');
  return task;
}
