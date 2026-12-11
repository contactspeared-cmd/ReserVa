import { z } from 'zod';
import prisma from '../prisma.js';
import { BUSINESS_RULES, ACTIVE_RESERVATION_STATUSES } from '../config/constants.js';
import { emitSlotUpdate, emitReservationChange } from '../services/socketService.js';
import { parsePositiveIntId } from '../middleware/validate.js';
import { haversineM, bearingDeg, compassWord } from '../utils/geo.js';
import { audit, actorName } from '../services/auditService.js';
import { relocateReservation } from '../services/relocationService.js';
import { changeReservationStatus, syncSlotStatus } from '../services/reservationStatusService.js';
import { notifyUser, notifyZoneStaff } from '../services/notificationService.js';
import { manilaDayRange, isIsoDate, minutesLabel } from '../utils/time.js';
import { overlapWhere, blockingWhere } from '../utils/overlap.js';
import { withReferenceCode } from '../utils/referenceCode.js';
import { parseOperatingHours } from '../utils/operatingHours.js';
import { assertPermit } from '../utils/permit.js';
import { HttpError } from '../utils/httpError.js';

export const adminReservationsQuerySchema = z.object({
  status: z.enum(['all', 'active', 'reserved', 'occupied', 'overstay', 'expired', 'cancelled', 'no_show']).optional(),
  zoneId: z.coerce.number().int().positive().optional(),
  search: z.string().trim().max(100).optional(),
  date: z.string().refine((v) => v === '' || isIsoDate(v), 'date must be YYYY-MM-DD').optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(200).default(25),
  sort: z.enum(['createdAt', 'startTime']).default('createdAt'),
  dir: z.enum(['asc', 'desc']).default('desc'),
});

/** Builds the Prisma `where` for reservation list filters shared by admin and staff. */
export function buildReservationFilter({ status, search, date }) {
  const where = {};
  if (status === 'active') where.status = { in: ACTIVE_RESERVATION_STATUSES };
  else if (status && status !== 'all') where.status = status;
  if (date) {
    const { start, end } = manilaDayRange(date);
    where.startTime = { gte: start, lt: end };
  }
  const term = search?.trim();
  if (term) {
    where.OR = [
      { referenceCode: { contains: term, mode: 'insensitive' } },
      { slot: { slotNumber: { contains: term, mode: 'insensitive' } } },
      { vehicle: { plateNumber: { contains: term, mode: 'insensitive' } } },
      { user: { fullName: { contains: term, mode: 'insensitive' } } },
      { user: { email: { contains: term, mode: 'insensitive' } } },
    ];
  }
  return where;
}

export const createReservationSchema = z.object({
  vehicleId: z.number().int().positive('Vehicle selection is required'),
  slotId: z.number().int().positive('Slot selection is required'),
  startTime: z.string().datetime({ message: 'Valid ISO startTime is required' }),
  endTime: z.string().datetime({ message: 'Valid ISO endTime is required' }),
});

export const updateReservationStatusSchema = z.object({
  status: z.enum(['occupied', 'expired', 'cancelled', 'no_show']),
  reason: z.string().trim().max(300).optional(),
  // Staff/admin can skip the check-in time rules (e.g. a driver arriving late); needs a reason.
  override: z.boolean().optional(),
});

export const checkInSchema = z.object({
  position: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      accuracy: z.number().nonnegative(),
    })
    .optional(),
});

/** A GPS fix worse than this can't place a driver at a bay. */
const MAX_GPS_ERROR_M = 60;

/**
 * Proof that a driver checking themselves in is at their bay: a GPS fix near it.
 * Returns the facts to store with the check-in, or throws with guidance.
 */
export function verifyPresence(slot, { position } = {}) {
  if (!position) {
    throw new HttpError(400, 'Turn on location so we can confirm you’re at your bay, or ask the guard to check you in.', 'LOCATION_REQUIRED');
  }
  if (position.accuracy > MAX_GPS_ERROR_M) {
    throw new HttpError(400, `Your location is only accurate to ${Math.round(position.accuracy)} m. Step into the open and try again, or ask the guard to check you in.`, 'LOCATION_INACCURATE');
  }
  let distanceM = null;
  if (slot.latitude != null && slot.longitude != null) {
    const bay = { lat: slot.latitude, lng: slot.longitude };
    distanceM = haversineM(position, bay);
    // Allow for GPS error, but never let a phone claiming a huge error through.
    if (distanceM > BUSINESS_RULES.CHECKIN_RADIUS_M + Math.min(position.accuracy, 20)) {
      throw new HttpError(
        400,
        `Bay ${slot.slotNumber} is about ${Math.round(distanceM)} m to the ${compassWord(bearingDeg(position, bay))}. Check in once you’ve parked there.`,
        'TOO_FAR_FROM_BAY'
      );
    }
  }
  return {
    method: 'self_geo',
    lat: position.lat,
    lng: position.lng,
    accuracyM: position.accuracy,
    distanceM,
  };
}

/** A driver arrived and someone else's car is in their bay: move them to another one. */
export async function reportBayBlocked(req, res, next) {
  try {
    const reservationId = parsePositiveIntId(req.params.id);
    const r = reservationId
      ? await prisma.reservation.findFirst({
          where: { id: reservationId, userId: req.user.id },
          include: { slot: { include: { zone: true } } },
        })
      : null;
    if (!r) throw new HttpError(404, 'Reservation not found or unauthorized.');
    if (r.status !== 'reserved') throw new HttpError(400, 'Only a booking you haven’t checked in to can be moved.');
    const grace = BUSINESS_RULES.GRACE_PERIOD_MINUTES * 60000;
    const now = Date.now();
    if (now < r.startTime.getTime() - grace || now > Math.max(r.startTime.getTime(), r.graceFrom?.getTime() ?? 0) + grace) {
      throw new HttpError(400, 'You can report a taken bay once check-in is open.');
    }
    const earlier = await prisma.auditLog.count({
      where: { action: 'BAY_BLOCKED', entityType: 'reservation', entityId: r.id },
    });
    if (earlier >= 2) throw new HttpError(409, 'You’ve already been moved twice. Please ask the guard for help.');

    await audit(req.user, 'BAY_BLOCKED', `${actorName(req.user)} reported a car in slot ${r.slot.slotNumber} (${r.slot.zone.name}) during their booking ${r.referenceCode}.`, {
      entityType: 'reservation',
      entityId: r.id,
    });
    // Most likely the last driver checked out without leaving: tell staff whose car to look for.
    const last = await prisma.reservation.findFirst({
      where: { slotId: r.slotId, id: { not: r.id }, checkedOutAt: { gte: new Date(now - 12 * 3600000) } },
      orderBy: { checkedOutAt: 'desc' },
      include: { vehicle: { select: { plateNumber: true } } },
    });
    await notifyZoneStaff(r.slot.zoneId, {
      type: 'staff_bay_blocked',
      title: 'Wrong car in a bay',
      message:
        `A driver reports someone else is parked in slot ${r.slot.slotNumber} (${r.slot.zone.name}). Booking ${r.referenceCode}.` +
        (last ? ` The last car to check out of it was ${last.vehicle.plateNumber}.` : ''),
      data: { reservationId: r.id, referenceCode: (last || r).referenceCode, zoneId: r.slot.zoneId },
    });

    const { outcome, slot } = await relocateReservation(r.id, {
      reason: `Another car was in bay ${r.slot.slotNumber}.`,
      cancelIfNone: false,
    });
    if (outcome !== 'moved') {
      throw new HttpError(409, 'No other bay is free for your time. The guards have been told; please ask them for help.', 'NO_FREE_BAY');
    }
    res.json({ success: true, message: `Your new bay is ${slot.slotNumber} at ${slot.zone.name}.` });
  } catch (err) {
    next(err);
  }
}

export const extendReservationSchema = z.object({
  extendMinutes: z
    .number()
    .int('Extension must be a whole number of minutes')
    .min(15, 'Extension must be at least 15 minutes')
    .max(120, 'You can extend by up to 2 hours. For longer, ask parking staff.'),
});

const MANILA_TZ = 'Asia/Manila';

export function getManilaDateTimeParts(date) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: MANILA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((p) => [p.type, p.value])
  );
  const hour = Number(parts.hour === '24' ? '0' : parts.hour);
  const minute = Number(parts.minute);
  return {
    dateStr: `${parts.year}-${parts.month}-${parts.day}`,
    totalMinutes: hour * 60 + minute,
  };
}

export function validateReservationTimeWindow(operatingHours, startTime, endTime, { isFaculty = false } = {}) {
  const startParts = getManilaDateTimeParts(startTime);
  const endParts = getManilaDateTimeParts(endTime);

  if (startParts.dateStr !== endParts.dateStr) {
    return {
      valid: false,
      code: 'OVERNIGHT_NOT_ALLOWED',
      message: 'Overnight parking is not allowed. Reservations must start and end on the same day.',
    };
  }

  // Faculty may book until campus closes (evening classes).
  const cutoff = isFaculty ? BUSINESS_RULES.CAMPUS_CLOSE_MINUTES : BUSINESS_RULES.DAILY_CUTOFF_MINUTES;
  if (startParts.totalMinutes >= cutoff || endParts.totalMinutes > cutoff) {
    const hh = Math.floor(cutoff / 60);
    const mm = String(cutoff % 60).padStart(2, '0');
    const label = `${hh % 12 || 12}:${mm} ${hh >= 12 ? 'PM' : 'AM'}`;
    return {
      valid: false,
      code: 'BEYOND_CUTOFF_TIME',
      message: `Reservations cannot start at or extend beyond ${label} (${String(hh).padStart(2, '0')}:${mm}).`,
    };
  }

  if (!operatingHours) return { valid: true };
  // Zone hours are validated when saved; a legacy malformed value places no limit.
  const hours = parseOperatingHours(operatingHours);
  if (!hours) return { valid: true };

  if (startParts.totalMinutes < hours.open || endParts.totalMinutes > hours.close) {
    return {
      valid: false,
      code: 'OUTSIDE_OPERATING_HOURS',
      message: `Booking time falls outside the zone operating hours (${operatingHours}).`,
    };
  }

  return { valid: true };
}

export async function createReservation(req, res, next) {
  try {
    const userId = req.user.id;
    const { vehicleId, slotId, startTime: startStr, endTime: endStr } = req.body;

    const startTime = new Date(startStr);
    const endTime = new Date(endStr);
    const now = new Date();

    if (startTime.getTime() < now.getTime() - 5000) {
      res.status(400).json({ success: false, message: 'Reservation start time cannot be in the past.' });
      return;
    }

    if (endTime <= startTime) {
      res.status(400).json({ success: false, message: 'Reservation end time must be after start time.' });
      return;
    }

    const durationMinutes = (endTime.getTime() - startTime.getTime()) / (1000 * 60);
    if (durationMinutes < BUSINESS_RULES.MIN_DURATION_MINUTES) {
      res.status(400).json({
        success: false,
        message: `Reservation duration must be at least ${BUSINESS_RULES.MIN_DURATION_MINUTES} minutes.`,
      });
      return;
    }

    if (durationMinutes > BUSINESS_RULES.MAX_DURATION_HOURS * 60) {
      res.status(400).json({
        success: false,
        message: `Reservation duration cannot exceed ${BUSINESS_RULES.MAX_DURATION_HOURS} hours.`,
      });
      return;
    }

    const maxAdvanceDate = new Date(now.getTime() + BUSINESS_RULES.MAX_DAYS_AHEAD * 24 * 60 * 60 * 1000);
    if (startTime > maxAdvanceDate) {
      res.status(400).json({
        success: false,
        message: `Reservations can only be made up to ${BUSINESS_RULES.MAX_DAYS_AHEAD} days in advance.`,
      });
      return;
    }

    assertPermit(req.user, endTime);

    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, userId },
    });

    if (!vehicle) {
      res.status(404).json({ success: false, message: 'Selected vehicle not found or does not belong to you.' });
      return;
    }

    if (vehicle.verificationStatus !== 'verified') {
      res.status(403).json({
        success: false,
        message: `Vehicle ${vehicle.plateNumber} is not verified. Only administrator-verified vehicles may reserve parking slots.`,
      });
      return;
    }

    const slot = await prisma.slot.findFirst({
      where: { id: slotId },
      include: { zone: true },
    });

    if (!slot) {
      res.status(404).json({ success: false, message: 'Parking slot not found.' });
      return;
    }

    if (slot.status === 'maintenance') {
      res.status(400).json({ success: false, message: 'This parking slot is currently undergoing maintenance.' });
      return;
    }

    if (slot.zone.status === 'closed') {
      res.status(400).json({ success: false, message: `${slot.zone.name} is currently closed.` });
      return;
    }

    if (slot.vehicleType === 'motorcycle' && vehicle.type !== 'motorcycle') {
      res.status(400).json({ success: false, message: 'Slot is reserved exclusively for motorcycles.' });
      return;
    }
    if (slot.vehicleType === 'car' && vehicle.type === 'motorcycle') {
      res.status(400).json({ success: false, message: 'Motorcycles must be booked in designated motorcycle slots.' });
      return;
    }

    const timeWindowCheck = validateReservationTimeWindow(slot.zone.operatingHours, startTime, endTime, req.user);
    if (!timeWindowCheck.valid) {
      res.status(400).json({
        success: false,
        message: timeWindowCheck.message,
      });
      return;
    }

    let slotSync = null;
    if (BUSINESS_RULES.NO_SHOW_STRIKES > 0) {
      const strikes = await prisma.reservation.findMany({
        where: { userId, status: 'no_show', startTime: { gte: new Date(now.getTime() - 30 * 86400000) } },
        orderBy: { startTime: 'desc' },
        take: BUSINESS_RULES.NO_SHOW_STRIKES,
        select: { startTime: true },
      });
      const until = strikes.length >= BUSINESS_RULES.NO_SHOW_STRIKES
        ? new Date(strikes[0].startTime.getTime() + BUSINESS_RULES.NO_SHOW_COOLDOWN_DAYS * 86400000)
        : null;
      if (until && until > now) {
        const day = until.toLocaleString('en-PH', { timeZone: MANILA_TZ, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
        throw new HttpError(403, `Booking is paused until ${day} because you missed ${strikes.length} bookings in the last 30 days. Cancel bookings you can’t use to avoid this.`, 'NO_SHOW_COOLDOWN');
      }
    }

    const reservation = await withReferenceCode('RES', (referenceCode) => prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM slots WHERE id = ${slotId} FOR UPDATE`;

      // Re-read under the lock: the slot or zone may have changed since validation.
      const lockedSlot = await tx.slot.findFirst({ where: { id: slotId }, include: { zone: true } });
      if (!lockedSlot || lockedSlot.status === 'maintenance' || lockedSlot.zone.status === 'closed') {
        throw new Error('SLOT_UNAVAILABLE');
      }

      const existingActiveRes = await tx.reservation.findFirst({
        where: {
          userId,
          status: { in: ACTIVE_RESERVATION_STATUSES },
        },
      });

      if (existingActiveRes) {
        throw new Error('ACTIVE_RESERVATION_EXISTS');
      }

      const vehicleActiveRes = await tx.reservation.findFirst({
        where: {
          vehicleId,
          status: { in: ACTIVE_RESERVATION_STATUSES },
        },
      });

      if (vehicleActiveRes) {
        throw new Error('VEHICLE_ACTIVE_RESERVATION');
      }

      const conflict = await tx.reservation.findFirst({
        where: { slotId, ...blockingWhere(startTime, endTime, now) },
      });

      if (conflict) {
        throw new Error('DOUBLE_BOOKING_CONFLICT');
      }

      // A slot offered to someone on the waitlist is held for them until the offer expires.
      const hold = await tx.preBooking.findFirst({
        where: {
          slotId,
          status: 'notified',
          expiresAt: { gt: now },
          userId: { not: userId },
          ...overlapWhere(startTime, endTime),
        },
      });
      if (hold) {
        throw new Error('HELD_FOR_WAITLIST');
      }

      const newReservation = await tx.reservation.create({
        data: {
          userId,
          vehicleId,
          slotId,
          startTime,
          endTime,
          status: 'reserved',
          referenceCode,
        },
        include: {
          slot: { include: { zone: true } },
          vehicle: true,
        },
      });

      slotSync = await syncSlotStatus(tx, slotId, now);

      return newReservation;
    }));

    if (slotSync?.changed) {
      emitSlotUpdate(slotId, slotSync.status, slot.zoneId);
    }
    emitReservationChange('created', {
      id: reservation.id,
      status: reservation.status,
      userId,
      slotId,
      zoneId: slot.zoneId,
      slotNumber: slot.slotNumber,
    });

    await notifyUser(userId, {
      type: 'reservation_confirmed',
      title: 'Reservation confirmed',
      message: `Slot ${slot.slotNumber} at ${slot.zone.name} is booked. Reference: ${reservation.referenceCode}. Check in within ${BUSINESS_RULES.GRACE_PERIOD_MINUTES} minutes of your start time.`,
      data: { reservationId: reservation.id, referenceCode: reservation.referenceCode },
    });

    // Any pre-booking offer for this window has now been acted on.
    await prisma.preBooking
      .updateMany({
        where: {
          userId,
          status: 'notified',
          AND: [{ startTime: { lt: endTime } }, { endTime: { gt: startTime } }],
        },
        data: { status: 'fulfilled' },
      })
      .catch((err) => console.error('[Reservation] Failed to update pre-booking:', err.message));

    res.status(201).json({
      success: true,
      message: 'Parking slot reserved successfully!',
      reservation,
    });
  } catch (err) {
    if (err.message === 'ACTIVE_RESERVATION_EXISTS') {
      res.status(409).json({
        success: false,
        message: 'You already have an active reservation. Only one vehicle can be used at a time, and you cannot rebook with the same or a different vehicle until your current reservation is completed or cancelled.',
      });
      return;
    }
    if (err.message === 'VEHICLE_ACTIVE_RESERVATION') {
      res.status(409).json({
        success: false,
        message: 'This vehicle is already used in an active reservation. Complete or cancel it before rebooking.',
      });
      return;
    }
    if (err.message === 'SLOT_UNAVAILABLE') {
      res.status(409).json({ success: false, message: 'This slot was just closed or put under maintenance. Please choose another slot.' });
      return;
    }
    if (err.message === 'HELD_FOR_WAITLIST') {
      res.status(409).json({
        success: false,
        message: 'This slot is being held for a driver on the waitlist for this time. Please choose another slot.',
      });
      return;
    }
    if (err.message === 'DOUBLE_BOOKING_CONFLICT') {
      res.status(409).json({
        success: false,
        message: 'This slot has just been booked by another user for the requested time. Please choose another slot.',
      });
      return;
    }
    next(err);
  }
}

export async function getMyReservations(req, res, next) {
  try {
    const userId = req.user.id;

    const reservations = await prisma.reservation.findMany({
      where: { userId },
      include: {
        slot: {
          include: {
            zone: { select: { id: true, name: true, location: true, operatingHours: true } },
          },
        },
        vehicle: {
          select: { id: true, plateNumber: true, type: true, model: true, color: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, count: reservations.length, reservations });
  } catch (err) {
    next(err);
  }
}

export async function cancelReservation(req, res, next) {
  try {
    const reservationId = parsePositiveIntId(req.params.id);
    if (!reservationId) {
      res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
      return;
    }

    const reservation = await prisma.reservation.findFirst({
      where: { id: reservationId, userId: req.user.id },
    });

    if (!reservation) {
      res.status(404).json({ success: false, message: 'Reservation not found or unauthorized.' });
      return;
    }

    if (reservation.status !== 'reserved') {
      res.status(400).json({
        success: false,
        message: `Cannot cancel a reservation that is already ${reservation.status}.`,
      });
      return;
    }

    if (new Date() >= reservation.startTime) {
      res.status(400).json({
        success: false,
        message: 'Cannot cancel after the reservation start time has elapsed.',
      });
      return;
    }

    const updated = await changeReservationStatus({
      reservationId,
      status: 'cancelled',
      actor: req.user,
      ownerId: req.user.id,
    });

    res.json({
      success: true,
      message: 'Reservation cancelled successfully. The slot has been released.',
      reservation: updated,
    });
  } catch (err) {
    next(err);
  }
}

export async function checkInReservation(req, res, next) {
  try {
    const reservationId = parsePositiveIntId(req.params.id);
    if (!reservationId) {
      res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
      return;
    }

    const isAdmin = req.user.role === 'admin';
    const reservation = await prisma.reservation.findFirst({
      where: isAdmin ? { id: reservationId } : { id: reservationId, userId: req.user.id },
      include: { slot: true },
    });

    if (!reservation) {
      res.status(404).json({ success: false, message: 'Reservation not found or unauthorized.' });
      return;
    }

    if (reservation.status !== 'reserved') {
      res.status(400).json({
        success: false,
        message: `Cannot check in: reservation is currently ${reservation.status}.`,
      });
      return;
    }
    // Time window (start − grace … start + grace) is enforced by changeReservationStatus.

    // Drivers must prove they are at the bay; an admin acting for someone else is trusted.
    const onBehalf = isAdmin && reservation.userId !== req.user.id;
    const checkIn = onBehalf ? null : verifyPresence(reservation.slot, req.body);

    const updated = await changeReservationStatus({
      reservationId,
      status: 'occupied',
      actor: req.user,
      checkIn,
    });

    res.json({ success: true, message: 'Checked in successfully.', reservation: updated });
  } catch (err) {
    next(err);
  }
}

export async function checkOutReservation(req, res, next) {
  try {
    const reservationId = parsePositiveIntId(req.params.id);
    if (!reservationId) {
      res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
      return;
    }

    const isAdmin = req.user.role === 'admin';
    const reservation = await prisma.reservation.findFirst({
      where: isAdmin ? { id: reservationId } : { id: reservationId, userId: req.user.id },
    });

    if (!reservation) {
      res.status(404).json({ success: false, message: 'Reservation not found or unauthorized.' });
      return;
    }

    if (reservation.status !== 'occupied' && reservation.status !== 'overstay') {
      res.status(400).json({
        success: false,
        message: 'Cannot check out: reservation must be checked in (occupied) first.',
      });
      return;
    }

    const updated = await changeReservationStatus({
      reservationId,
      status: 'expired',
      actor: req.user,
      reason: 'Checked out',
    });

    res.json({
      success: true,
      message: 'Checked out. Show your exit pass at the gate if there is a guard.',
      reservation: updated,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * An extension may pass the zone's closing time and the booking cut-off, up to
 * the extension cut-off, so a booking ending at closing time still has leeway.
 * It must end the same day: no overnight parking.
 */
export function extensionError(startTime, newEnd, { isFaculty = false } = {}) {
  const end = getManilaDateTimeParts(newEnd);
  const cutoff = isFaculty ? BUSINESS_RULES.CAMPUS_CLOSE_MINUTES : BUSINESS_RULES.EXTENSION_CUTOFF_MINUTES;
  if (end.dateStr === getManilaDateTimeParts(startTime).dateStr && end.totalMinutes <= cutoff) return null;
  return `Extensions end by ${minutesLabel(cutoff)}. To stay later, ask parking staff.`;
}

export async function extendReservation(req, res, next) {
  try {
    const reservationId = parsePositiveIntId(req.params.id);
    if (!reservationId) {
      res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
      return;
    }

    const { extendMinutes } = req.body;
    const isAdmin = req.user.role === 'admin';

    const owned = await prisma.reservation.findFirst({
      where: isAdmin ? { id: reservationId } : { id: reservationId, userId: req.user.id },
      select: { slotId: true },
    });
    if (!owned) {
      res.status(404).json({ success: false, message: 'Reservation not found or unauthorized.' });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      // Lock the bay first, then read the booking, so the read can't be stale.
      await tx.$queryRaw`SELECT id FROM slots WHERE id = ${owned.slotId} FOR UPDATE`;
      const reservation = await tx.reservation.findFirst({
        where: { id: reservationId },
        include: { slot: { include: { zone: true } }, user: { select: { isFaculty: true } } },
      });

      if (!reservation) {
        throw new Error('RESERVATION_NOT_FOUND');
      }

      if (!ACTIVE_RESERVATION_STATUSES.includes(reservation.status)) {
        throw new Error(`INVALID_STATUS:${reservation.status}`);
      }
      if (reservation.extendedAt) {
        throw new HttpError(409, 'You’ve already extended this booking. To stay longer, ask parking staff.', 'ALREADY_EXTENDED');
      }
      if (reservation.stayDecision === 'leave') {
        throw new HttpError(409, 'Staff have asked you to move your car. Please talk to them directly.', 'ASKED_TO_LEAVE');
      }
      // Someone still parked past their time may stay longer if nobody needs the bay.
      const parked = reservation.status !== 'reserved';
      if (!parked && reservation.endTime <= new Date()) {
        throw new Error('ALREADY_ENDED');
      }
      if (reservation.slot.zone.status === 'closed') {
        throw new Error('ZONE_CLOSED');
      }

      const newEndTime = new Date(reservation.endTime.getTime() + extendMinutes * 60 * 1000);
      if (newEndTime <= new Date()) {
        throw new HttpError(400, 'You’re already past that time. Choose a longer extension.');
      }
      const tooLate = extensionError(reservation.startTime, newEndTime, reservation.user);
      if (tooLate) {
        throw new HttpError(400, tooLate, 'EXTENSION_CUTOFF');
      }

      const conflict = await tx.reservation.findFirst({
        where: {
          slotId: reservation.slotId,
          id: { not: reservationId },
          ...blockingWhere(reservation.endTime, newEndTime),
        },
      });

      if (conflict) {
        throw new Error('EXTEND_CONFLICT');
      }

      return tx.reservation.update({
        where: { id: reservationId },
        // A new end time needs its own reminder (and overstay alert).
        data: {
          endTime: newEndTime,
          extendedAt: new Date(),
          originalEndTime: reservation.originalEndTime || reservation.endTime,
          // Running late: the bay is held for that much longer too.
          ...(!parked && {
            graceFrom: new Date(Math.max(reservation.startTime, reservation.graceFrom || 0) + extendMinutes * 60000),
          }),
          reminderSentAt: null, overstayAlertedAt: null, ...(parked && { status: 'occupied' }),
        },
        include: { slot: { include: { zone: true } }, vehicle: true },
      });
    });

    emitReservationChange('extended', {
      id: updated.id,
      status: updated.status,
      userId: updated.userId,
      slotId: updated.slotId,
      zoneId: updated.slot.zoneId,
    });

    res.json({
      success: true,
      message: `Reservation extended by ${extendMinutes} minutes.`,
      reservation: updated,
    });
  } catch (err) {
    if (err.message === 'RESERVATION_NOT_FOUND') {
      res.status(404).json({ success: false, message: 'Reservation not found or unauthorized.' });
      return;
    }
    if (err.message?.startsWith('INVALID_STATUS:')) {
      const status = err.message.split(':')[1];
      res.status(400).json({ success: false, message: `Cannot extend a reservation with status "${status}".` });
      return;
    }
    if (err.message === 'ALREADY_ENDED') {
      res.status(400).json({ success: false, message: 'This booking has already ended and can no longer be extended.' });
      return;
    }
    if (err.message === 'ZONE_CLOSED') {
      res.status(400).json({ success: false, message: 'This zone is closed, so bookings in it cannot be extended.' });
      return;
    }
    if (err.message === 'EXTEND_CONFLICT') {
      res.status(409).json({
        success: false,
        message: 'Cannot extend reservation: another booking conflicts with the extended time window.',
      });
      return;
    }
    next(err);
  }
}

export async function getReservationsAdmin(req, res, next) {
  try {
    const { zoneId, page, pageSize } = req.query;
    const where = buildReservationFilter(req.query);
    if (zoneId) where.slot = { zoneId };

    const [reservations, total] = await Promise.all([
      prisma.reservation.findMany({
        where,
        include: {
          user: { select: { id: true, fullName: true, email: true, memberType: true, phone: true, idNumber: true, college: true } },
          vehicle: { select: { id: true, plateNumber: true, model: true, color: true, type: true } },
          slot: { include: { zone: { select: { id: true, name: true } } } },
        },
        orderBy: { [req.query.sort || 'createdAt']: req.query.dir || 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.reservation.count({ where }),
    ]);

    res.json({
      success: true,
      count: reservations.length,
      reservations,
      pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    });
  } catch (err) {
    next(err);
  }
}

function csvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  // Neutralise spreadsheet formula injection and escape quotes.
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv(headers, rows) {
  return [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\r\n');
}

/** Streams every reservation matching the filters as CSV (no row cap). */
export async function exportReservationsCsv(req, res, next) {
  try {
    const { zoneId } = req.query;
    const where = buildReservationFilter(req.query);
    if (zoneId) where.slot = { zoneId };

    const reservations = await prisma.reservation.findMany({
      where,
      include: {
        user: { select: { fullName: true, email: true, memberType: true } },
        vehicle: { select: { plateNumber: true, type: true } },
        slot: { select: { slotNumber: true, zone: { select: { name: true } } } },
      },
      orderBy: { startTime: 'desc' },
    });

    const fmt = (d) => new Date(d).toLocaleString('en-PH', { timeZone: 'Asia/Manila' });
    const csv = toCsv(
      ['Reference', 'Status', 'User', 'Email', 'Member Type', 'Plate', 'Vehicle Type', 'Zone', 'Slot', 'Start', 'End', 'Created'],
      reservations.map((r) => [
        r.referenceCode,
        r.status,
        r.user?.fullName,
        r.user?.email,
        r.user?.memberType,
        r.vehicle?.plateNumber,
        r.vehicle?.type,
        r.slot?.zone?.name,
        r.slot?.slotNumber,
        fmt(r.startTime),
        fmt(r.endTime),
        fmt(r.createdAt),
      ])
    );

    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="reserva-reservations-${stamp}.csv"`);
    res.send(`\uFEFF${csv}`);
  } catch (err) {
    next(err);
  }
}

export async function updateReservationStatusAdmin(req, res, next) {
  try {
    const reservationId = parsePositiveIntId(req.params.id);
    if (!reservationId) {
      res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
      return;
    }
    const { status, reason, override } = req.body;

    const reservation = await changeReservationStatus({
      reservationId,
      status,
      actor: req.user,
      reason,
      override: Boolean(override),
    });

    res.json({
      success: true,
      message: `Reservation ${reservation.referenceCode} updated to ${status.replace('_', '-')}.`,
      reservation,
    });
  } catch (err) {
    next(err);
  }
}

/** A single reservation for its owner (or staff/admin), used by the digital pass page. */
export async function getReservationById(req, res, next) {
  try {
    const reservationId = parsePositiveIntId(req.params.id);
    if (!reservationId) {
      res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
      return;
    }
    const privileged = ['admin', 'staff'].includes(req.user.role);
    const reservation = await prisma.reservation.findFirst({
      where: privileged ? { id: reservationId } : { id: reservationId, userId: req.user.id },
      include: {
        slot: { include: { zone: true } },
        vehicle: { select: { id: true, plateNumber: true, type: true, make: true, model: true, color: true } },
        user: { select: { id: true, fullName: true, email: true } },
      },
    });
    if (!reservation || (req.user.role === 'staff' && !req.user.zoneIds.includes(reservation.slot.zoneId))) {
      res.status(404).json({ success: false, message: 'Reservation not found.' });
      return;
    }
    res.json({
      success: true,
      reservation,
      rules: {
        gracePeriodMinutes: BUSINESS_RULES.GRACE_PERIOD_MINUTES,
        maxDurationHours: BUSINESS_RULES.MAX_DURATION_HOURS,
      },
    });
  } catch (err) {
    next(err);
  }
}
