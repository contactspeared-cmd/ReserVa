import prisma from '../prisma.js';
import { HttpError } from '../utils/httpError.js';
import { blockingWhere } from '../utils/overlap.js';
import { ACTIVE_RESERVATION_STATUSES } from '../config/constants.js';
import { parsePositiveIntId } from '../middleware/validate.js';
import { changeReservationStatus, syncSlotStatus, timingError, UNDO_CHECKOUT_MS } from '../services/reservationStatusService.js';
import { emitReservationChange, emitSlotUpdate } from '../services/socketService.js';
import { audit, actorName } from '../services/auditService.js';
import { verifyPresence } from './reservationController.js';
import { zoneOfReservation } from './staffController.js';

/**
 * The bay is physically empty but the last driver never checked out. Closes
 * their booking and checks the waiting driver in.
 */
async function takeOverBay(reservation, { actor, checkIn = null, anyTime = false }) {
  if (reservation.status !== 'reserved') throw new HttpError(400, 'This booking is not waiting to be checked in.');
  const now = new Date();
  // Check first, so a booking that can't be checked in doesn't close someone else's.
  const timing = timingError(reservation, 'occupied', now);
  if (timing) throw new HttpError(400, timing.message, timing.code);

  const previous = await prisma.reservation.findFirst({
    where: { slotId: reservation.slotId, id: { not: reservation.id }, status: { in: ['occupied', 'overstay'] } },
  });
  if (previous) {
    if (!anyTime && previous.endTime > now) {
      const until = previous.endTime.toLocaleTimeString('en-PH', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' });
      throw new HttpError(409, `The previous booking runs until ${until}. Please wait, or ask the guard.`, 'BAY_STILL_BOOKED');
    }
    await changeReservationStatus({
      reservationId: previous.id,
      status: 'expired',
      actor,
      reason: 'The bay was found empty',
      checkOutMethod: 'next_driver',
    });
  }
  return changeReservationStatus({ reservationId: reservation.id, status: 'occupied', actor, checkIn });
}

const withSlot = { slot: { include: { zone: true } } };

export async function driverBayEmpty(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id);
    const r = id ? await prisma.reservation.findFirst({ where: { id, userId: req.user.id }, include: withSlot }) : null;
    if (!r) throw new HttpError(404, 'Reservation not found or unauthorized.');
    const checkIn = verifyPresence(r.slot, req.body);
    const reservation = await takeOverBay(r, { actor: req.user, checkIn });
    res.json({ success: true, message: 'Checked in successfully.', reservation });
  } catch (err) {
    next(err);
  }
}

export async function staffBayEmpty(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id);
    const zone = await zoneOfReservation(req, res);
    if (!zone) return;
    const r = id ? await prisma.reservation.findFirst({ where: { id, slot: { zoneId: zone.id } }, include: withSlot }) : null;
    if (!r) throw new HttpError(404, 'Reservation not found in your assigned zone.');
    const reservation = await takeOverBay(r, { actor: req.user, anyTime: true });
    res.json({ success: true, message: `Checked in at slot ${r.slot.slotNumber}.`, reservation });
  } catch (err) {
    next(err);
  }
}

/** Takes back a check-out made by mistake, while the bay is still free. */
export async function undoCheckOut(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id);
    const owned = id ? await prisma.reservation.findFirst({ where: { id, userId: req.user.id }, select: { slotId: true } }) : null;
    if (!owned) throw new HttpError(404, 'Reservation not found or unauthorized.');

    const { reservation, slot } = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${req.user.id} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM slots WHERE id = ${owned.slotId} FOR UPDATE`;
      const now = new Date();
      const r = await tx.reservation.findFirst({ where: { id }, include: withSlot });
      const undoable =
        r.status === 'expired' && r.checkOutMethod === 'self' && !r.exitedAt && r.checkedOutAt && now - r.checkedOutAt <= UNDO_CHECKOUT_MS;
      if (!undoable) throw new HttpError(400, 'It’s too late to undo this check-out.', 'UNDO_EXPIRED');

      const endTime = r.bookedEndTime || r.endTime;
      const others = { id: { not: id } };
      const taken =
        r.slot.status === 'maintenance' ||
        (await tx.reservation.findFirst({ where: { ...others, slotId: r.slotId, ...blockingWhere(now, endTime > now ? endTime : new Date(now.getTime() + 1), now) } })) ||
        (await tx.reservation.findFirst({ where: { ...others, slotId: r.slotId, status: { in: ['occupied', 'overstay'] } } })) ||
        (await tx.preBooking.findFirst({ where: { slotId: r.slotId, status: 'notified', expiresAt: { gt: now }, userId: { not: req.user.id } } }));
      if (taken) throw new HttpError(409, 'Your bay has already been given to someone else. Please ask the guard for help.', 'BAY_TAKEN');
      const busy = await tx.reservation.findFirst({ where: { ...others, userId: req.user.id, status: { in: ACTIVE_RESERVATION_STATUSES } } });
      if (busy) throw new HttpError(409, 'You’ve already made another booking.', 'ACTIVE_RESERVATION');

      const updated = await tx.reservation.update({
        where: { id },
        data: {
          status: endTime > now ? 'occupied' : 'overstay',
          endTime,
          bookedEndTime: null,
          checkedOutAt: null,
          checkOutMethod: null,
          waitlistOfferAt: null,
        },
        include: withSlot,
      });
      return { reservation: updated, slot: await syncSlotStatus(tx, r.slotId, now) };
    });

    if (slot.changed) emitSlotUpdate(reservation.slotId, slot.status, slot.zoneId);
    emitReservationChange('check_out_undone', {
      id,
      status: reservation.status,
      userId: reservation.userId,
      slotId: reservation.slotId,
      zoneId: slot.zoneId,
    });
    await audit(req.user, 'RESERVATION_CHECK_OUT_UNDONE', `${actorName(req.user)} undid their check-out of ${reservation.referenceCode} (slot ${reservation.slot.slotNumber}).`, {
      entityType: 'reservation',
      entityId: id,
    });
    res.json({ success: true, message: 'You’re still checked in.', reservation });
  } catch (err) {
    next(err);
  }
}
