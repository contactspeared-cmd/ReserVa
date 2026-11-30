import cron from 'node-cron';
import prisma from '../prisma.js';
import { BUSINESS_RULES } from '../config/constants.js';
import { emitSlotUpdate, emitReservationChange } from './socketService.js';

export function startAutoExpiryCron() {
  // Runs every minute
  cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();
      const gracePeriodMs = BUSINESS_RULES.GRACE_PERIOD_MINUTES * 60 * 1000;

      // 1. Check reservations that missed their 15-minute arrival leeway
      // status = 'reserved' AND now > startTime + leeway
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

          // Only release slot if there are no other active bookings right now
          await tx.slot.update({
            where: { id: res.slotId },
            data: { status: 'available' },
          });
        });

        emitSlotUpdate(res.slotId, 'available', res.slot.zoneId);
        emitReservationChange('expired', { id: res.id, reason: '15_min_leeway_exceeded' });
      }

      // 2. Check reservations that have completed their booked end time
      // (status = 'reserved' OR status = 'occupied') AND now >= endTime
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
      }

      if (noShowReservations.length > 0 || endedReservations.length > 0) {
        console.log(
          `[CRON] Auto-expired ${noShowReservations.length} no-shows and ${endedReservations.length} completed reservations at ${now.toISOString()}`
        );
      }
    } catch (err: any) {
      console.error('[CRON] Error during reservation auto-expiry check:', err.message);
    }
  });

  console.log('[CRON] 1-minute reservation auto-expiry job started.');
}
