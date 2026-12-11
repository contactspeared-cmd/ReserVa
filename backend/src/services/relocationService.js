import prisma from '../prisma.js';
import { blockingWhere, overlapWhere } from '../utils/overlap.js';
import { isVehicleCompatibleWithSlot } from './waitlistService.js';
import { validateReservationTimeWindow } from '../controllers/reservationController.js';
import { emitSlotUpdate, emitReservationChange } from './socketService.js';
import { notifyUser } from './notificationService.js';
import { audit, actorName } from './auditService.js';
import { changeReservationStatus, syncSlotStatus } from './reservationStatusService.js';

const METERS_PER_DEG = 111320;

/** Rough distance between two bays: metres when both have map positions, else grid steps. */
export function bayDistance(a, b) {
  if ([a.latitude, a.longitude, b.latitude, b.longitude].every((v) => typeof v === 'number')) {
    const dy = (a.latitude - b.latitude) * METERS_PER_DEG;
    const dx = (a.longitude - b.longitude) * METERS_PER_DEG * Math.cos((a.latitude * Math.PI) / 180);
    return Math.hypot(dx, dy);
  }
  return Math.abs((a.layoutRow || 0) - (b.layoutRow || 0)) * 8 + Math.abs((a.layoutCol || 0) - (b.layoutCol || 0)) * 2.5;
}

/**
 * Picks the closest free bay for a booking: same zone first, then other open
 * zones; it must suit the vehicle, the zone's hours and have no clash or hold.
 * Runs inside `tx` and locks the bay it returns.
 */
export async function findAlternativeSlot(tx, reservation, { excludeSlotIds = [], now = new Date() } = {}) {
  const from = reservation.slot;
  const candidates = await tx.slot.findMany({
    where: {
      id: { notIn: [from.id, ...excludeSlotIds] },
      status: { not: 'maintenance' },
      zone: { status: 'open' },
    },
    include: { zone: true },
  });

  const ranked = candidates
    .filter((s) => isVehicleCompatibleWithSlot(reservation.vehicle, s))
    // The new bay's zone must be open for the whole booking. Scoring then prefers
    // the same zone, the same kind of bay (PWD stays PWD) and the closest bay.
    .filter((s) => validateReservationTimeWindow(s.zone.operatingHours, reservation.startTime, reservation.endTime, reservation.user).valid)
    .map((s) => ({
      slot: s,
      score:
        (s.zoneId === from.zoneId ? 0 : 100000) +
        (s.vehicleType === from.vehicleType ? 0 : 1000) +
        bayDistance(from, s),
    }))
    .sort((a, b) => a.score - b.score);

  for (const { slot } of ranked) {
    await tx.$queryRaw`SELECT id FROM slots WHERE id = ${slot.id} FOR UPDATE`;
    const clash = await tx.reservation.findFirst({
      where: { slotId: slot.id, id: { not: reservation.id }, ...blockingWhere(reservation.startTime, reservation.endTime, now) },
    });
    if (clash) continue;
    const hold = await tx.preBooking.findFirst({
      where: {
        slotId: slot.id,
        status: 'notified',
        expiresAt: { gt: now },
        userId: { not: reservation.userId },
        ...overlapWhere(reservation.startTime, reservation.endTime),
      },
    });
    if (hold) continue;
    return slot;
  }
  return null;
}

/**
 * Moves one upcoming booking to another bay because its bay or zone can't be
 * used. Cancels (with an explanation) when nothing suitable is free.
 * Returns { outcome: 'moved' | 'cancelled' | 'skipped', slot? }.
 */
export async function relocateReservation(reservationId, { reason, actor = null, excludeSlotIds = [], cancelIfNone = true } = {}) {
  const now = new Date();
  const r = await prisma.reservation.findFirst({
    where: { id: reservationId },
    include: { slot: { include: { zone: true } }, vehicle: true, user: { select: { isFaculty: true } } },
  });
  if (!r || r.status !== 'reserved' || r.endTime <= now) return { outcome: 'skipped' };

  const result = await prisma.$transaction(async (tx) => {
    const target = await findAlternativeSlot(tx, r, { excludeSlotIds, now });
    if (!target) return null;
    // The driver may have checked in or cancelled meanwhile: only move what we read.
    const moved = await tx.reservation.updateMany({
      where: { id: r.id, status: 'reserved', slotId: r.slotId },
      data: { slotId: target.id, ...(r.startTime <= now && !(r.graceFrom > now) && { graceFrom: now }) },
    });
    if (moved.count === 0) return { stale: true };
    const oldSync = await syncSlotStatus(tx, r.slotId, now);
    const newSync = await syncSlotStatus(tx, target.id, now);
    return { target, oldSync, newSync };
  }, { timeout: 20000 });

  if (result?.stale) return { outcome: 'skipped' };
  if (!result && !cancelIfNone) return { outcome: 'none' };
  if (!result) {
    await changeReservationStatus({
      reservationId: r.id,
      status: 'cancelled',
      actor,
      reason: `${reason} No other bay was free for your time, so the booking was cancelled.`,
    });
    return { outcome: 'cancelled' };
  }

  const { target, oldSync, newSync } = result;
  if (oldSync.changed) emitSlotUpdate(r.slotId, oldSync.status, r.slot.zoneId);
  if (newSync.changed) emitSlotUpdate(target.id, newSync.status, target.zoneId);
  emitReservationChange('relocated', { id: r.id, status: r.status, userId: r.userId, slotId: target.id, zoneId: target.zoneId });

  const fromLabel = `${r.slot.slotNumber} (${r.slot.zone.name})`;
  const toLabel = `${target.slotNumber} (${target.zone.name})`;
  await notifyUser(r.userId, {
    type: 'reservation_relocated',
    title: 'Your parking bay changed',
    message: `${reason} Booking ${r.referenceCode} moved from ${fromLabel} to ${toLabel}. Your times are unchanged.`,
    data: { reservationId: r.id, referenceCode: r.referenceCode, fromSlotId: r.slotId, toSlotId: target.id },
  });
  await audit(actor, 'RESERVATION_RELOCATED', `${actorName(actor)} moved reservation ${r.referenceCode} from ${fromLabel} to ${toLabel}. Reason: ${reason}`, {
    entityType: 'reservation',
    entityId: r.id,
  });
  return { outcome: 'moved', slot: target };
}

/** Relocates every upcoming booking matching `where`, one by one. */
export async function relocateMatching(where, opts) {
  const now = new Date();
  const affected = await prisma.reservation.findMany({
    where: { status: 'reserved', endTime: { gt: now }, ...where },
    select: { id: true, startTime: true, endTime: true, user: { select: { isFaculty: true } }, slot: { select: { zone: { select: { operatingHours: true } } } } },
    orderBy: { startTime: 'asc' },
  });
  const list = opts.filter ? affected.filter(opts.filter) : affected;
  const summary = { moved: 0, cancelled: 0 };
  for (const r of list) {
    try {
      const { outcome } = await relocateReservation(r.id, opts);
      if (outcome in summary) summary[outcome] += 1;
    } catch (err) {
      console.error(`[Relocation] Failed for reservation #${r.id}:`, err.message);
    }
  }
  return summary;
}

/**
 * Moves bookings that a zone change made impossible: closing the zone moves all
 * of its upcoming bookings; new opening hours move those now outside them.
 */
export async function relocateForZoneChange(before, after, actor) {
  if (before.status !== 'closed' && after.status === 'closed') {
    return relocateMatching({ slot: { zoneId: after.id } }, { actor, reason: `${after.name} was closed.` });
  }
  if (after.status === 'open' && before.operatingHours !== after.operatingHours) {
    return relocateMatching(
      { slot: { zoneId: after.id } },
      {
        actor,
        reason: `${after.name}'s opening hours changed to ${after.operatingHours}.`,
        filter: (r) => !validateReservationTimeWindow(after.operatingHours, r.startTime, r.endTime, r.user).valid,
      }
    );
  }
  return { moved: 0, cancelled: 0 };
}

/** Moves the upcoming bookings off bays that were just put under maintenance. */
export async function relocateFromSlots(slots, actor) {
  const ids = slots.map((s) => s.id);
  if (!ids.length) return { moved: 0, cancelled: 0 };
  const names = slots.map((s) => s.slotNumber).join(', ');
  return relocateMatching(
    { slotId: { in: ids } },
    { actor, excludeSlotIds: ids, reason: `Bay ${names} was closed for maintenance.` }
  );
}

/** Cancels a driver's (or vehicle's) upcoming bookings with a reason, e.g. on suspension. */
export async function cancelUpcoming(where, { reason, actor = null }) {
  const upcoming = await prisma.reservation.findMany({
    where: { status: 'reserved', ...where },
    select: { id: true },
  });
  let cancelled = 0;
  for (const r of upcoming) {
    try {
      await changeReservationStatus({ reservationId: r.id, status: 'cancelled', actor, reason });
      cancelled += 1;
    } catch (err) {
      console.error(`[Relocation] Could not cancel reservation #${r.id}:`, err.message);
    }
  }
  return cancelled;
}

/** Human summary for API messages, e.g. " 2 bookings moved, 1 cancelled." */
export function relocationNote({ moved = 0, cancelled = 0 } = {}) {
  const parts = [];
  if (moved) parts.push(`${moved} booking${moved === 1 ? '' : 's'} moved to other bays`);
  if (cancelled) parts.push(`${cancelled} cancelled (no free bay)`);
  return parts.length ? ` ${parts.join(', ')}.` : '';
}
