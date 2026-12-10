import prisma from '../prisma.js';
import { emitNotification } from './socketService.js';
import { BUSINESS_RULES } from '../config/constants.js';
import { overlapWhere } from '../utils/overlap.js';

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
      status: { in: ['reserved', 'occupied'] },
      ...overlapWhere(startTime, endTime),
    },
  });
  return Boolean(conflict);
}

async function createOffer(preBooking, slot) {
  const expiresAt = new Date(Date.now() + BUSINESS_RULES.WAITLIST_OFFER_MINUTES * 60 * 1000);
  const payload = JSON.stringify({
    preBookingId: preBooking.id,
    slotId: slot.id,
    slotNumber: slot.slotNumber,
    zoneId: slot.zoneId,
    zoneName: slot.zone?.name || null,
    vehicleId: preBooking.vehicleId,
    plateNumber: preBooking.vehicle?.plateNumber || null,
    startTime: preBooking.startTime.toISOString(),
    endTime: preBooking.endTime.toISOString(),
  });

  const [updated, notification] = await prisma.$transaction([
    prisma.preBooking.update({
      where: { id: preBooking.id },
      data: {
        status: 'notified',
        slotId: slot.id,
        notifiedAt: new Date(),
        expiresAt,
      },
    }),
    prisma.notification.create({
      data: {
        userId: preBooking.userId,
        type: 'waitlist_slot_available',
        title: 'A parking slot opened up',
        message: `Slot ${slot.slotNumber}${slot.zone?.name ? ` at ${slot.zone.name}` : ''} is now available for your pre-booked window. Continue to book it before someone else does.`,
        data: payload,
      },
    }),
  ]);

  emitNotification(preBooking.userId, notification);
  return { preBooking: updated, notification };
}

/**
 * Offers a newly released slot to the earliest matching pre-booking.
 * Called whenever a slot becomes available again (cancel, expiry, checkout).
 */
export async function offerWaitlistForSlot(slotId) {
  const slot = await prisma.slot.findFirst({
    where: { id: slotId },
    include: { zone: true },
  });

  if (!slot || slot.status === 'maintenance' || slot.zone.status === 'closed') return null;

  const candidates = await prisma.preBooking.findMany({
    where: {
      status: 'waiting',
      AND: [
        { OR: [{ slotId: slot.id }, { slotId: null }] },
        { OR: [{ zoneId: null }, { zoneId: slot.zoneId }] },
      ],
    },
    include: { vehicle: true },
    orderBy: { createdAt: 'asc' },
  });

  for (const candidate of candidates) {
    if (!isVehicleCompatibleWithSlot(candidate.vehicle, slot)) continue;
    if (await hasConflictingReservation(slot.id, candidate.startTime, candidate.endTime)) continue;
    return createOffer(candidate, slot);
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
    include: { vehicle: true },
  });

  if (!preBooking || preBooking.status !== 'waiting') return null;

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
    if (await hasConflictingReservation(slot.id, preBooking.startTime, preBooking.endTime)) continue;
    return createOffer(preBooking, slot);
  }

  return null;
}
