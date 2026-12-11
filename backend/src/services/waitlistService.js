import prisma from '../prisma.js';
import { emitNotification } from './socketService.js';
import { BUSINESS_RULES, ACTIVE_RESERVATION_STATUSES } from '../config/constants.js';
import { overlapWhere, blockingWhere } from '../utils/overlap.js';

/**
 * A vehicle can park in a slot when the slot's vehicle type matches.
 * - motorcycle vehicles -> motorcycle slots only
 * - car vehicles -> car or PWD slots
 */
export function isVehicleCompatibleWithSlot(vehicle, slot) {
  if (!vehicle || !slot) return false;
  if (slot.vehicleType === 'motorcycle') return vehicle.type === 'motorcycle';
  if (vehicle.type === 'motorcycle') return false;
  return slot.vehicleType === 'car' || slot.vehicleType === 'pwd';
}

async function hasConflictingReservation(slotId, startTime, endTime) {
  const conflict = await prisma.reservation.findFirst({
    where: {
      slotId,
      ...blockingWhere(startTime, endTime),
    },
  });
  return Boolean(conflict);
}

/** A live (unexpired) offer already holds this slot. */
async function liveOfferFor(db, slotId, now = new Date()) {
  return db.preBooking.findFirst({ where: { slotId, status: 'notified', expiresAt: { gt: now } } });
}

/**
 * Whether a waiting driver can still use an offer: enough of their window is left,
 * their account is active and they aren't already holding another booking.
 */
async function isEligibleCandidate(candidate, now = new Date()) {
  if (candidate.endTime - Math.max(now, candidate.startTime) < BUSINESS_RULES.MIN_DURATION_MINUTES * 60000) return false;
  if (candidate.user && candidate.user.status !== 'active') return false;
  const active = await prisma.reservation.findFirst({
    where: { userId: candidate.userId, status: { in: ACTIVE_RESERVATION_STATUSES } },
    select: { id: true },
  });
  return !active;
}

/** When an offered window begins: its start, or now if that has passed. */
const usableFrom = (preBooking) => new Date(Math.max(Date.now(), preBooking.startTime));

async function createOffer(preBooking, slot, { alternative = false } = {}) {
  const expiresAt = new Date(Date.now() + BUSINESS_RULES.WAITLIST_OFFER_MINUTES * 60 * 1000);
  const payload = JSON.stringify({
    preBookingId: preBooking.id,
    slotId: slot.id,
    slotNumber: slot.slotNumber,
    zoneId: slot.zoneId,
    zoneName: slot.zone?.name || null,
    vehicleId: preBooking.vehicleId,
    plateNumber: preBooking.vehicle?.plateNumber || null,
    startTime: usableFrom(preBooking).toISOString(),
    endTime: preBooking.endTime.toISOString(),
    alternative,
    preferredZoneId: preBooking.zoneId,
    preferredZoneName: preBooking.zone?.name || null,
  });

  // Lock the bay so two releases can't offer it twice, and only take a
  // pre-booking that is still waiting.
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM slots WHERE id = ${slot.id} FOR UPDATE`;
    if (await liveOfferFor(tx, slot.id)) return null;
    const claimed = await tx.preBooking.updateMany({
      where: { id: preBooking.id, status: 'waiting' },
      data: {
        status: 'notified',
        slotId: slot.id,
        notifiedAt: new Date(),
        expiresAt,
        offerAlternative: alternative,
      },
    });
    if (claimed.count === 0) return null;
    const updated = await tx.preBooking.findUnique({ where: { id: preBooking.id } });
    const notification = await tx.notification.create({
      data: {
        userId: preBooking.userId,
        type: alternative ? 'waitlist_alternative_available' : 'waitlist_slot_available',
        title: alternative ? 'A slot opened at another zone' : 'A parking slot opened up',
        message: alternative
          ? `Slot ${slot.slotNumber}${slot.zone?.name ? ` at ${slot.zone.name}` : ''} is free for your window${
              preBooking.zone?.name ? `, but you're waiting for ${preBooking.zone.name}` : ''
            }. Book this one instead, or keep waiting.`
          : `Slot ${slot.slotNumber}${slot.zone?.name ? ` at ${slot.zone.name}` : ''} is now available for your pre-booked window. Continue to book it before someone else does.`,
        data: payload,
      },
    });
    return { updated, notification };
  });
  if (!result) return null;

  emitNotification(preBooking.userId, result.notification);
  return { preBooking: result.updated, notification: result.notification };
}

/**
 * Offers a newly released slot to the earliest matching pre-booking.
 * Called whenever a slot becomes available again (cancel, expiry, checkout).
 */
export async function offerWaitlistForSlot(slotId, { excludePreBookingId = null } = {}) {
  const slot = await prisma.slot.findFirst({
    where: { id: slotId },
    include: { zone: true },
  });

  if (!slot || slot.status === 'maintenance' || slot.zone.status === 'closed') return null;
  if (await liveOfferFor(prisma, slot.id)) return null; // one live offer per bay
  const now = new Date();
  const notExcluded = excludePreBookingId ? { id: { not: excludePreBookingId } } : {};

  const candidates = await prisma.preBooking.findMany({
    where: {
      status: 'waiting',
      ...notExcluded,
      AND: [
        { OR: [{ slotId: slot.id }, { slotId: null }] },
        { OR: [{ zoneId: null }, { zoneId: slot.zoneId }] },
      ],
    },
    include: { vehicle: true, user: { select: { status: true } }, zone: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'asc' },
  });

  for (const candidate of candidates) {
    if (!isVehicleCompatibleWithSlot(candidate.vehicle, slot)) continue;
    if (!(await isEligibleCandidate(candidate, now))) continue;
    if (await hasConflictingReservation(slot.id, usableFrom(candidate), candidate.endTime)) continue;
    const offer = await createOffer(candidate, slot);
    if (offer) return offer;
  }

  // Nobody waiting for this zone matched. Offer the bay to the earliest driver
  // waiting elsewhere as an alternative they can accept or decline.
  const alternatives = await prisma.preBooking.findMany({
    where: {
      status: 'waiting',
      zoneId: { not: null },
      NOT: { zoneId: slot.zoneId },
      ...notExcluded,
    },
    include: { vehicle: true, user: { select: { status: true } }, zone: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'asc' },
  });

  for (const candidate of alternatives) {
    if (!isVehicleCompatibleWithSlot(candidate.vehicle, slot)) continue;
    if (!(await isEligibleCandidate(candidate, now))) continue;
    if (await hasConflictingReservation(slot.id, usableFrom(candidate), candidate.endTime)) continue;
    const offer = await createOffer(candidate, slot, { alternative: true });
    if (offer) return offer;
  }

  return null;
}

/**
 * Checks whether a slot is already free for a freshly created pre-booking
 * (covers the race where a slot opens between page load and submission).
 */
export async function offerWaitlistForPreBooking(preBookingId) {
  const preBooking = await prisma.preBooking.findUnique({
    where: { id: preBookingId },
    include: { vehicle: true, user: { select: { status: true } } },
  });

  if (!preBooking || preBooking.status !== 'waiting') return null;
  if (!(await isEligibleCandidate(preBooking))) return null;

  const slots = await prisma.slot.findMany({
    where: {
      status: { not: 'maintenance' },
      zone: { status: 'open', ...(preBooking.zoneId ? { id: preBooking.zoneId } : {}) },
      ...(preBooking.slotId ? { id: preBooking.slotId } : {}),
    },
    include: { zone: true },
    orderBy: { id: 'asc' },
  });

  for (const slot of slots) {
    if (!isVehicleCompatibleWithSlot(preBooking.vehicle, slot)) continue;
    if (await liveOfferFor(prisma, slot.id)) continue;
    if (await hasConflictingReservation(slot.id, usableFrom(preBooking), preBooking.endTime)) continue;
    const offer = await createOffer(preBooking, slot);
    if (offer) return offer;
  }

  return null;
}
