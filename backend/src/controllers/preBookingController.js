import { z } from 'zod';
import prisma from '../prisma.js';
import { BUSINESS_RULES, ACTIVE_RESERVATION_STATUSES } from '../config/constants.js';
import { parsePositiveIntId } from '../middleware/validate.js';
import { validateReservationTimeWindow } from './reservationController.js';
import { offerWaitlistForPreBooking, offerWaitlistForSlot } from '../services/waitlistService.js';

export const createPreBookingSchema = z.object({
  vehicleId: z.number().int().positive('Vehicle selection is required'),
  zoneId: z.number().int().positive().nullable().optional(),
  startTime: z.string().datetime({ message: 'Valid ISO startTime is required' }),
  endTime: z.string().datetime({ message: 'Valid ISO endTime is required' }),
});

export async function createPreBooking(req, res, next) {
  try {
    const userId = req.user.id;
    const { vehicleId, zoneId = null, startTime: startStr, endTime: endStr } = req.body;

    const startTime = new Date(startStr);
    const endTime = new Date(endStr);
    const now = new Date();

    if (startTime.getTime() < now.getTime() - 5000) {
      res.status(400).json({ success: false, message: 'Pre-booking start time cannot be in the past.' });
      return;
    }

    if (endTime <= startTime) {
      res.status(400).json({ success: false, message: 'Pre-booking end time must be after start time.' });
      return;
    }

    const durationMinutes = (endTime.getTime() - startTime.getTime()) / (1000 * 60);
    if (durationMinutes < BUSINESS_RULES.MIN_DURATION_MINUTES) {
      res.status(400).json({
        success: false,
        message: `Pre-booking duration must be at least ${BUSINESS_RULES.MIN_DURATION_MINUTES} minutes.`,
      });
      return;
    }
    if (durationMinutes > BUSINESS_RULES.MAX_DURATION_HOURS * 60) {
      res.status(400).json({
        success: false,
        message: `Pre-booking duration cannot exceed ${BUSINESS_RULES.MAX_DURATION_HOURS} hours.`,
      });
      return;
    }

    const maxAdvanceDate = new Date(now.getTime() + BUSINESS_RULES.MAX_DAYS_AHEAD * 24 * 60 * 60 * 1000);
    if (startTime > maxAdvanceDate) {
      res.status(400).json({
        success: false,
        message: `Pre-bookings can only be made up to ${BUSINESS_RULES.MAX_DAYS_AHEAD} days in advance.`,
      });
      return;
    }

    const vehicle = await prisma.vehicle.findFirst({ where: { id: vehicleId, userId } });
    if (!vehicle) {
      res.status(404).json({ success: false, message: 'Selected vehicle not found or does not belong to you.' });
      return;
    }
    if (vehicle.verificationStatus !== 'verified') {
      res.status(403).json({
        success: false,
        message: `Vehicle ${vehicle.plateNumber} is not verified. Only administrator-verified vehicles may pre-book parking slots.`,
      });
      return;
    }

    let zone = null;
    if (zoneId) {
      zone = await prisma.zone.findFirst({ where: { id: zoneId } });
      if (!zone) {
        res.status(404).json({ success: false, message: 'Preferred parking zone not found.' });
        return;
      }
      if (zone.status === 'closed') {
        res.status(400).json({ success: false, message: `${zone.name} is currently closed.` });
        return;
      }
    }

    const timeWindowCheck = validateReservationTimeWindow(zone?.operatingHours, startTime, endTime, req.user);
    if (!timeWindowCheck.valid) {
      res.status(400).json({ success: false, message: timeWindowCheck.message });
      return;
    }

    const activeReservation = await prisma.reservation.findFirst({
      where: { userId, status: { in: ACTIVE_RESERVATION_STATUSES } },
    });
    if (activeReservation) {
      res.status(409).json({
        success: false,
        message:
          'You already have an active reservation. Complete or cancel it before pre-booking another slot.',
      });
      return;
    }

    const duplicate = await prisma.preBooking.findFirst({
      where: {
        userId,
        status: { in: ['waiting', 'notified'] },
        AND: [{ startTime: { lt: endTime } }, { endTime: { gt: startTime } }],
      },
    });
    if (duplicate) {
      res.status(409).json({
        success: false,
        message: 'You already have an active pre-booking for this time window. Cancel it before creating another.',
      });
      return;
    }

    const preBooking = await prisma.preBooking.create({
      data: { userId, vehicleId, zoneId, startTime, endTime },
      include: { vehicle: true, zone: true, slot: true },
    });

    const offer = await offerWaitlistForPreBooking(preBooking.id).catch((err) => {
      console.error('[PreBooking] Failed to check for available slot:', err.message);
      return null;
    });

    res.status(201).json({
      success: true,
      message: offer
        ? 'A slot is already available for your window! Check your notifications to book it.'
        : 'Pre-booking created. We will notify you as soon as a slot opens up.',
      preBooking,
      offer: offer?.notification || null,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyPreBookings(req, res, next) {
  try {
    const preBookings = await prisma.preBooking.findMany({
      where: { userId: req.user.id },
      include: {
        vehicle: { select: { id: true, plateNumber: true, type: true, model: true } },
        zone: { select: { id: true, name: true } },
        slot: { select: { id: true, slotNumber: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    res.json({ success: true, count: preBookings.length, preBookings });
  } catch (err) {
    next(err);
  }
}

export async function cancelPreBooking(req, res, next) {
  try {
    const preBookingId = parsePositiveIntId(req.params.id);
    if (!preBookingId) {
      res.status(400).json({ success: false, message: 'Invalid pre-booking ID.' });
      return;
    }

    const preBooking = await prisma.preBooking.findFirst({
      where: { id: preBookingId, userId: req.user.id },
    });

    if (!preBooking) {
      res.status(404).json({ success: false, message: 'Pre-booking not found or unauthorized.' });
      return;
    }

    if (!['waiting', 'notified'].includes(preBooking.status)) {
      res.status(400).json({
        success: false,
        message: `Cannot cancel a pre-booking that is already ${preBooking.status}.`,
      });
      return;
    }

    await prisma.preBooking.update({
      where: { id: preBookingId },
      data: { status: 'cancelled' },
    });

    // If this pre-booking was holding an offer, pass it to the next person in line.
    if (preBooking.slotId) {
      await offerWaitlistForSlot(preBooking.slotId).catch((err) => {
        console.error('[PreBooking] Failed to re-offer slot:', err.message);
      });
    }

    res.json({ success: true, message: 'Pre-booking cancelled.' });
  } catch (err) {
    next(err);
  }
}

/**
 * Declines a waitlist offer (usually an alternative zone): the driver keeps
 * their place in line and the bay is passed to the next person.
 */
export async function releasePreBooking(req, res, next) {
  try {
    const preBookingId = parsePositiveIntId(req.params.id);
    if (!preBookingId) {
      res.status(400).json({ success: false, message: 'Invalid pre-booking ID.' });
      return;
    }

    const entry = await prisma.preBooking.findFirst({ where: { id: preBookingId, userId: req.user.id } });
    if (!entry) {
      res.status(404).json({ success: false, message: 'Pre-booking not found or unauthorized.' });
      return;
    }
    if (entry.status !== 'notified') {
      res.status(400).json({ success: false, message: `This offer is already ${entry.status}.` });
      return;
    }

    const offeredSlotId = entry.slotId;
    await prisma.preBooking.update({
      where: { id: preBookingId },
      data: {
        status: 'waiting',
        slotId: null,
        notifiedAt: null,
        expiresAt: null,
        offerAlternative: false,
      },
    });

    if (offeredSlotId) {
      await offerWaitlistForSlot(offeredSlotId, { excludePreBookingId: preBookingId }).catch((err) => {
        console.error('[PreBooking] Failed to re-offer slot:', err.message);
      });
    }

    res.json({ success: true, message: 'Offer declined. You keep your place in the waitlist.' });
  } catch (err) {
    next(err);
  }
}
