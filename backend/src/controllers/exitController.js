import prisma from '../prisma.js';
import { HttpError } from '../utils/httpError.js';
import { parsePositiveIntId } from '../middleware/validate.js';
import { changeReservationStatus } from '../services/reservationStatusService.js';
import { emitReservationChange } from '../services/socketService.js';
import { audit, actorName } from '../services/auditService.js';
import { resolveScopeZone, zoneOfReservation } from './staffController.js';

/** A driver has this long to drive from the bay to the gate. */
export const LEAVING_WINDOW_MINUTES = 30;

const include = {
  user: { select: { id: true, fullName: true, email: true, phone: true } },
  vehicle: { select: { id: true, plateNumber: true, model: true, color: true, type: true } },
  slot: { select: { id: true, slotNumber: true, vehicleType: true, zoneId: true } },
};

/** Drivers who freed their bay but haven't been seen leaving through the gate yet. */
export async function getLeaving(req, res, next) {
  try {
    const zone = await resolveScopeZone(req, res);
    if (!zone) return;
    const reservations = await prisma.reservation.findMany({
      where: {
        slot: { zoneId: zone.id },
        status: 'expired',
        exitedAt: null,
        checkOutMethod: { notIn: ['auto', 'next_driver'] },
        checkedOutAt: { gte: new Date(Date.now() - LEAVING_WINDOW_MINUTES * 60000) },
      },
      include,
      orderBy: { checkedOutAt: 'asc' },
    });
    res.json({ success: true, count: reservations.length, reservations });
  } catch (err) {
    next(err);
  }
}

/**
 * The car is at the gate, leaving the zone. Also checks the driver out when they
 * forgot to, since a car at the gate is certainly no longer in its bay.
 */
export async function confirmExit(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) throw new HttpError(400, 'Invalid reservation ID.');
    const zone = await zoneOfReservation(req, res);
    if (!zone) return;

    const r = await prisma.reservation.findFirst({ where: { id, slot: { zoneId: zone.id } } });
    if (!r) throw new HttpError(404, 'Reservation not found in your assigned zone.');
    if (r.exitedAt) throw new HttpError(409, 'This vehicle has already left.', 'ALREADY_EXITED');

    if (r.checkedOutAt && Date.now() - r.checkedOutAt.getTime() > 12 * 3600000) {
      throw new HttpError(400, 'This booking ended too long ago to record an exit.');
    }

    const parked = r.status === 'occupied' || r.status === 'overstay';
    if (!parked && !(r.status === 'expired' && r.checkedOutAt)) {
      throw new HttpError(400, 'This driver hasn’t checked in, so there is no exit to confirm.');
    }
    if (parked) {
      await changeReservationStatus({
        reservationId: id,
        status: 'expired',
        actor: req.user,
        zoneId: zone.id,
        reason: 'Left through the gate',
        checkOutMethod: 'gate',
      });
    }
    const claimed = await prisma.reservation.updateMany({ where: { id, exitedAt: null }, data: { exitedAt: new Date() } });
    if (claimed.count === 0) throw new HttpError(409, 'This vehicle has already left.', 'ALREADY_EXITED');

    const reservation = await prisma.reservation.findUnique({ where: { id }, include });
    await audit(req.user, 'RESERVATION_EXITED', `${actorName(req.user)} confirmed ${reservation.vehicle.plateNumber} left ${zone.name} (${reservation.referenceCode}).`, {
      entityType: 'reservation',
      entityId: id,
    });
    emitReservationChange('exited', { id, status: reservation.status, userId: reservation.userId, slotId: reservation.slotId, zoneId: zone.id });
    res.json({ success: true, message: `${reservation.vehicle.plateNumber} has left ${zone.name}.`, reservation });
  } catch (err) {
    next(err);
  }
}
