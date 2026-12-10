import prisma from '../prisma.js';
import { HttpError } from '../utils/httpError.js';
import { emitSlotUpdate, emitReservationChange } from './socketService.js';
import { offerWaitlistForSlot } from './waitlistService.js';
import { audit, actorName } from './auditService.js';
import { emailUser, notifyUser } from './notificationService.js';
import { BUSINESS_RULES, ACTIVE_RESERVATION_STATUSES } from '../config/constants.js';

/** How long a driver can take back a check-out. */
export const UNDO_CHECKOUT_MS = 2 * 60 * 1000;

export const RESERVATION_STATUSES = ['reserved', 'occupied', 'overstay', 'expired', 'cancelled', 'no_show'];
export const ACTIVE_STATUSES = ACTIVE_RESERVATION_STATUSES;

/**
 * Allowed status transitions. Terminal states (expired, cancelled, no_show) go nowhere.
 * overstay = the booking ended but the car has not checked out; the bay stays occupied.
 */
export const TRANSITIONS = {
  reserved: ['occupied', 'cancelled', 'no_show'],
  occupied: ['expired', 'overstay'],
  overstay: ['expired'],
  expired: [],
  cancelled: [],
  no_show: [],
};

const VERB = {
  occupied: 'checked in',
  overstay: 'flagged as overstaying',
  expired: 'completed',
  cancelled: 'cancelled',
  no_show: 'marked as a no-show',
};

export function canTransition(from, to) {
  return (TRANSITIONS[from] || []).includes(to);
}

/** Slot status that follows a reservation entering `status` (ignoring other bookings). */
export function slotStatusFor(status) {
  return status === 'occupied' || status === 'overstay' ? 'occupied' : 'available';
}

/**
 * Slot status implied by a slot's bookings right now:
 * a car in it (occupied/overstay) → occupied; a booking in progress → reserved;
 * otherwise available. Maintenance is an admin decision and is never changed here.
 */
export function deriveSlotStatus(currentStatus, reservations, now = new Date()) {
  if (currentStatus === 'maintenance') return 'maintenance';
  if (reservations.some((r) => r.status === 'occupied' || r.status === 'overstay')) return 'occupied';
  if (reservations.some((r) => r.status === 'reserved' && r.startTime <= now && r.endTime > now)) return 'reserved';
  return 'available';
}

/**
 * Recomputes a slot's status from its bookings inside `tx` and saves it when it
 * changed. Returns { status, changed, zoneId }.
 */
export async function syncSlotStatus(tx, slotId, now = new Date()) {
  const slot = await tx.slot.findFirst({ where: { id: slotId } });
  if (!slot) return { status: null, changed: false, zoneId: null };
  const live = await tx.reservation.findMany({
    where: { slotId, status: { in: ACTIVE_RESERVATION_STATUSES } },
    select: { status: true, startTime: true, endTime: true },
  });
  const status = deriveSlotStatus(slot.status, live, now);
  if (status !== slot.status) {
    await tx.slot.update({ where: { id: slotId }, data: { status } });
  }
  return { status, changed: status !== slot.status, zoneId: slot.zoneId };
}

const minutes = (n) => n * 60 * 1000;

/**
 * Time rules for a transition. Returns { code, message } or null.
 * Check-in: from (start − grace) to (start + grace). No-show: only after (start + grace).
 */
export function timingError(reservation, to, now = new Date()) {
  const grace = minutes(BUSINESS_RULES.GRACE_PERIOD_MINUTES);
  const start = reservation.startTime.getTime();
  // A driver kept waiting by another car gets the full grace period once the bay clears.
  const graceStart = Math.max(start, reservation.graceFrom?.getTime() ?? 0);
  if (to === 'occupied') {
    if (now.getTime() < start - grace) {
      return { code: 'CHECKIN_TOO_EARLY', message: `Too early to check in. Check-in opens ${BUSINESS_RULES.GRACE_PERIOD_MINUTES} minutes before the start time.` };
    }
    if (now > reservation.endTime) {
      return { code: 'CHECKIN_TOO_LATE', message: 'Cannot check in: the reservation end time has already passed.' };
    }
    if (now.getTime() > graceStart + grace) {
      return { code: 'CHECKIN_TOO_LATE', message: `Check-in closed ${BUSINESS_RULES.GRACE_PERIOD_MINUTES} minutes after the start time. Ask campus staff for help.` };
    }
  }
  if (to === 'no_show' && now.getTime() < graceStart + grace) {
    return { code: 'NO_SHOW_TOO_EARLY', message: 'A booking can only be marked as a no-show after its check-in grace period ends.' };
  }
  return null;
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
 * @param {boolean} [opts.override=false] staff/admin skip of the time rules (reason required)
 * @param {object}  [opts.checkIn]        { method, lat, lng, accuracyM, distanceM } stored on check-in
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
  override = false,
  checkIn = null,
  checkOutMethod = null,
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
  const timing = timingError(reservation, status, now);
  if (timing) {
    const canOverride = override && actor && ['staff', 'admin'].includes(actor.role);
    if (!canOverride) throw new HttpError(400, timing.message, timing.code);
    if (!reason) throw new HttpError(400, 'A reason is required to override the check-in time rules.', 'REASON_REQUIRED');
  }

  const data = { status };
  if (status === 'occupied') {
    data.checkedInAt = now;
    data.checkInMethod = checkIn?.method || (actor && actor.id !== reservation.userId ? 'staff' : 'self');
    if (checkIn) {
      data.checkInLat = checkIn.lat ?? null;
      data.checkInLng = checkIn.lng ?? null;
      data.checkInAccuracyM = checkIn.accuracyM ?? null;
      data.checkInDistanceM = checkIn.distanceM ?? null;
    }
  }
  if (status === 'expired' && (from === 'occupied' || from === 'overstay')) {
    data.checkedOutAt = now;
    data.checkOutMethod = checkOutMethod || (!actor ? 'auto' : actor.id === reservation.userId ? 'self' : 'staff');
    // Drivers can undo for a moment, so the waitlist waits until then.
    if (data.checkOutMethod === 'self') data.waitlistOfferAt = new Date(now.getTime() + UNDO_CHECKOUT_MS);
    // Checking out early frees the slot from now on; keep what was booked.
    if (now < reservation.endTime) {
      data.bookedEndTime = reservation.endTime;
      // Never before the start: a driver can check in early and leave again before it.
      data.endTime = now < reservation.startTime ? reservation.startTime : now;
    }
  }
  if (status === 'cancelled') data.cancelReason = reason || (actor?.id === reservation.userId ? 'Cancelled by driver' : null);

  let slotResult;
  const updated = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM slots WHERE id = ${reservation.slotId} FOR UPDATE`;
    // Two cars can't share a bay: check-in opens before the previous booking has to end.
    if (status === 'occupied') {
      const parked = await tx.reservation.findFirst({
        where: { slotId: reservation.slotId, id: { not: reservation.id }, status: { in: ['occupied', 'overstay'] } },
        select: { id: true },
      });
      if (parked) {
        throw new HttpError(
          409,
          `Another car is still checked in at bay ${reservation.slot.slotNumber}. Wait for it to leave, or ask for another bay.`,
          'BAY_STILL_OCCUPIED'
        );
      }
    }
    // Only apply the change if the booking is still as we read it, so a check-out and
    // the housekeeping job (or a move to another bay) can't overwrite each other.
    const claimed = await tx.reservation.updateMany({
      where: { id: reservation.id, status: from, slotId: reservation.slotId },
      data,
    });
    if (claimed.count === 0) {
      throw new HttpError(409, 'This booking was just updated. Refresh and try again.', 'STALE_RESERVATION');
    }
    const res = await tx.reservation.findUnique({
      where: { id: reservation.id },
      include: { slot: { include: { zone: true } }, vehicle: true },
    });
    // The slot follows *all* its bookings, so cancelling a future booking never
    // frees a bay someone is parked in right now.
    slotResult = await syncSlotStatus(tx, reservation.slotId, now);
    return res;
  });

  const zone = reservation.slot.zone;
  const nextSlotStatus = slotResult.status;
  if (slotResult.changed) emitSlotUpdate(reservation.slotId, nextSlotStatus, zone.id);
  emitReservationChange(status, {
    id: reservation.id,
    status,
    userId: reservation.userId,
    slotId: reservation.slotId,
    zoneId: zone.id,
    reason: reason || undefined,
  });

  // A window was freed, even when the bay's status right now did not change
  // (e.g. tomorrow's booking was cancelled). Clashes are checked per candidate.
  if (['cancelled', 'no_show', 'expired'].includes(status) && nextSlotStatus !== 'maintenance' && !data.waitlistOfferAt) {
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

  const leftBay = status === 'expired' && (from === 'occupied' || from === 'overstay');

  // Tell the owner when someone else (or the system) changed their booking.
  const byOwner = actor && actor.id === reservation.userId;
  if (!byOwner && (leftBay || ['cancelled', 'no_show', 'occupied', 'overstay'].includes(status))) {
    const titles = {
      expired: 'You are checked out',
      overstay: 'Your parking time has ended',
      cancelled: 'Reservation cancelled',
      no_show: 'Reservation marked as no-show',
      occupied: 'You are checked in',
    };
    const messages = {
      expired: `Booking ${label} was closed by ${!actor ? 'the system' : ['staff', 'admin'].includes(actor.role) ? 'campus staff' : 'the next driver'}.${reason ? ` ${reason}.` : ''}`,
      overstay: `Your booking ${label} ended. Check out as soon as you leave so the next driver can park.`,
      cancelled: `Your reservation ${label} was cancelled by ${actor ? 'campus staff' : 'the system'}.${reason ? ` Reason: ${reason}` : ''}`,
      no_show: `You did not check in for reservation ${label} within the grace period, so the slot was released.`,
      occupied: `You were checked in for reservation ${label}. Remember to check out when you leave.`,
    };
    if (status === 'overstay') emailUser(reservation.userId, { title: titles.overstay, message: messages.overstay });
    await notifyUser(reservation.userId, {
      type: `reservation_${status}`,
      title: titles[status],
      message: messages[status],
      data: { reservationId: reservation.id, referenceCode: reservation.referenceCode },
    });
  }

  return updated;
}
