import prisma from '../prisma.js';
import { HttpError } from '../utils/httpError.js';
import { emitSlotUpdate, emitReservationChange } from './socketService.js';
import { offerWaitlistForSlot } from './waitlistService.js';
import { audit, actorName } from './auditService.js';
import { notifyUser } from './notificationService.js';

export const RESERVATION_STATUSES = ['reserved', 'occupied', 'expired', 'cancelled', 'no_show'];
export const ACTIVE_STATUSES = ['reserved', 'occupied'];

/** Allowed status transitions. Terminal states (expired, cancelled, no_show) go nowhere. */
export const TRANSITIONS = {
  reserved: ['occupied', 'cancelled', 'expired', 'no_show'],
  occupied: ['expired'],
  expired: [],
  cancelled: [],
  no_show: [],
};

const VERB = {
  occupied: 'checked in',
  expired: 'completed',
  cancelled: 'cancelled',
  no_show: 'marked as a no-show',
};

export function canTransition(from, to) {
  return (TRANSITIONS[from] || []).includes(to);
}

/** Slot status that follows a reservation entering `status`. */
export function slotStatusFor(status) {
  return status === 'occupied' ? 'occupied' : 'available';
}

function transitionError(from, to) {
  if (to === 'occupied') return `Cannot check in a reservation that is ${from}.`;
  if (to === 'cancelled' && from === 'occupied') {
    return 'Only reservations that have not been checked in can be cancelled.';
  }
  if (to === 'no_show' && from !== 'reserved') return `Cannot mark a ${from} reservation as a no-show.`;
  return `Cannot change a ${from} reservation to ${to}.`;
}

/**
 * Applies a reservation status change with transition rules, slot sync, real-time
 * events, waitlist hand-off, audit logging and an owner notification.
 *
 * @param {object} opts
 * @param {number} opts.reservationId
 * @param {string} opts.status            target status
 * @param {object|null} opts.actor        req.user, or null for system jobs
 * @param {number} [opts.zoneId]          restrict to a zone (staff scope)
 * @param {number} [opts.ownerId]         restrict to a reservation owner (user self-service)
 * @param {string} [opts.reason]          free-text reason, stored in audit + notification
 * @param {boolean} [opts.record=true]    write an audit-log entry
 * @returns {Promise<object>} updated reservation (with slot.zone and vehicle)
 */
export async function changeReservationStatus({
  reservationId,
  status,
  actor = null,
  zoneId = null,
  ownerId = null,
  reason = null,
  record = true,
}) {
  if (!RESERVATION_STATUSES.includes(status)) {
    throw new HttpError(400, `Unknown reservation status "${status}".`);
  }

  const reservation = await prisma.reservation.findFirst({
    where: {
      id: reservationId,
      ...(zoneId ? { slot: { zoneId } } : {}),
      ...(ownerId ? { userId: ownerId } : {}),
    },
    include: { slot: { include: { zone: true } }, vehicle: true },
  });

  if (!reservation) {
    throw new HttpError(404, zoneId ? 'Reservation not found in your assigned zone.' : 'Reservation not found or unauthorized.');
  }

  const from = reservation.status;
  if (!canTransition(from, status)) {
    throw new HttpError(400, transitionError(from, status), 'INVALID_TRANSITION');
  }

  const now = new Date();
  if (status === 'occupied' && now > reservation.endTime) {
    throw new HttpError(400, 'Cannot check in: the reservation end time has already passed.');
  }

  const nextSlotStatus = slotStatusFor(status);
  const data = { status };
  // Checking out early frees the slot from now on.
  if (status === 'expired' && from === 'occupied' && now < reservation.endTime) {
    data.endTime = now;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.reservation.update({
      where: { id: reservation.id },
      data,
      include: { slot: { include: { zone: true } }, vehicle: true },
    });
    // Never pull a slot out of maintenance as a side effect.
    if (reservation.slot.status !== 'maintenance' || nextSlotStatus === 'occupied') {
      await tx.slot.update({ where: { id: reservation.slotId }, data: { status: nextSlotStatus } });
    }
    return res;
  });

  const zone = reservation.slot.zone;
  emitSlotUpdate(reservation.slotId, nextSlotStatus, zone.id);
  emitReservationChange(status, {
    id: reservation.id,
    status,
    userId: reservation.userId,
    slotId: reservation.slotId,
    zoneId: zone.id,
    reason: reason || undefined,
  });

  if (nextSlotStatus === 'available') {
    await offerWaitlistForSlot(reservation.slotId).catch((err) =>
      console.error('[Waitlist] Failed to offer slot:', err.message)
    );
  }

  const label = `${reservation.referenceCode} (slot ${reservation.slot.slotNumber}, ${zone.name})`;
  if (record) {
    await audit(
      actor,
      `RESERVATION_${status.toUpperCase()}`,
      `${actorName(actor)} ${VERB[status] || `set to ${status}`} reservation ${label}.${reason ? ` Reason: ${reason}` : ''}`,
      { entityType: 'reservation', entityId: reservation.id }
    );
  }

  // Tell the owner when someone else (or the system) changed their booking.
  const byOwner = actor && actor.id === reservation.userId;
  if (!byOwner && ['cancelled', 'no_show', 'occupied'].includes(status)) {
    const titles = {
      cancelled: 'Reservation cancelled',
      no_show: 'Reservation marked as no-show',
      occupied: 'You are checked in',
    };
    const messages = {
      cancelled: `Your reservation ${label} was cancelled by ${actor ? 'campus staff' : 'the system'}.${reason ? ` Reason: ${reason}` : ''}`,
      no_show: `You did not check in for reservation ${label} within the grace period, so the slot was released.`,
      occupied: `You were checked in for reservation ${label}. Remember to check out when you leave.`,
    };
    await notifyUser(reservation.userId, {
      type: `reservation_${status}`,
      title: titles[status],
      message: messages[status],
      data: { reservationId: reservation.id, referenceCode: reservation.referenceCode },
    });
  }

  return updated;
}
