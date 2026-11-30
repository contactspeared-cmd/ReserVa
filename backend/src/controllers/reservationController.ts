import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { BUSINESS_RULES } from '../config/constants.js';
import { emitSlotUpdate, emitReservationChange } from '../services/socketService.js';

export const createReservationSchema = z.object({
  vehicleId: z.number().int().positive('Vehicle selection is required'),
  slotId: z.number().int().positive('Slot selection is required'),
  startTime: z.string().datetime({ message: 'Valid ISO startTime is required' }),
  endTime: z.string().datetime({ message: 'Valid ISO endTime is required' }),
});

export const updateReservationStatusSchema = z.object({
  status: z.enum(['reserved', 'occupied', 'expired', 'cancelled']),
});

export async function createReservation(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const { vehicleId, slotId, startTime: startStr, endTime: endStr } = req.body;

    const startTime = new Date(startStr);
    const endTime = new Date(endStr);
    const now = new Date();

    // 1. Basic time sanity checks
    if (endTime <= startTime) {
      res.status(400).json({ success: false, message: 'Reservation end time must be after start time.' });
      return;
    }

    // 2. Minimum duration (15 mins) and Maximum duration (8 hours)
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

    // 3. Advance booking limit (up to 3 days ahead)
    const maxAdvanceDate = new Date(now.getTime() + BUSINESS_RULES.MAX_DAYS_AHEAD * 24 * 60 * 60 * 1000);
    if (startTime > maxAdvanceDate) {
      res.status(400).json({
        success: false,
        message: `Reservations can only be made up to ${BUSINESS_RULES.MAX_DAYS_AHEAD} days in advance.`,
      });
      return;
    }

    // 4. Vehicle Verification Gate: Vehicle must belong to user and be VERIFIED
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

    // 5. Anti-spam check: Strictly 1 active reservation (reserved or occupied) per user
    const existingActiveRes = await prisma.reservation.findFirst({
      where: {
        userId,
        status: { in: ['reserved', 'occupied'] },
        endTime: { gt: now },
      },
    });

    if (existingActiveRes) {
      res.status(409).json({
        success: false,
        message: 'You already have an active parking reservation. Each user is limited to 1 active reservation at a time.',
      });
      return;
    }

    // 6. Slot check and Zone operating hours verification
    const slot = await prisma.slot.findUnique({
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

    // Vehicle type compatibility:
    // Slot 'motorcycle' only accepts vehicle 'motorcycle'. Slot 'car' accepts 'car'. Slot 'pwd' accepts 'car'.
    if (slot.vehicleType === 'motorcycle' && vehicle.type !== 'motorcycle') {
      res.status(400).json({ success: false, message: 'Slot is reserved exclusively for motorcycles.' });
      return;
    }
    if (slot.vehicleType === 'car' && vehicle.type === 'motorcycle') {
      res.status(400).json({ success: false, message: 'Motorcycles must be booked in designated motorcycle slots.' });
      return;
    }

    // Verify operating hours (e.g. "05:30 - 21:00")
    if (slot.zone.operatingHours) {
      const [openStr, closeStr] = slot.zone.operatingHours.split('-').map((s) => s.trim());
      const [openH, openM] = openStr.split(':').map(Number);
      const [closeH, closeM] = closeStr.split(':').map(Number);

      const startHourMin = startTime.getHours() * 60 + startTime.getMinutes();
      const endHourMin = endTime.getHours() * 60 + endTime.getMinutes();
      const openTotalMin = openH * 60 + openM;
      const closeTotalMin = closeH * 60 + closeM;

      if (startHourMin < openTotalMin || endHourMin > closeTotalMin) {
        res.status(400).json({
          success: false,
          message: `Booking time falls outside the zone operating hours (${slot.zone.operatingHours}).`,
        });
        return;
      }
    }

    // 7. Atomic Concurrency Check inside DB Transaction
    const reservation = await prisma.$transaction(async (tx) => {
      // Check for overlapping reservations for this slot
      // existing.startTime < new.endTime AND existing.endTime > new.startTime
      const conflict = await tx.reservation.findFirst({
        where: {
          slotId,
          status: { in: ['reserved', 'occupied'] },
          AND: [
            { startTime: { lt: endTime } },
            { endTime: { gt: startTime } },
          ],
        },
      });

      if (conflict) {
        throw new Error('DOUBLE_BOOKING_CONFLICT');
      }

      const newReservation = await tx.reservation.create({
        data: {
          userId,
          vehicleId,
          slotId,
          startTime,
          endTime,
          status: 'reserved',
        },
        include: {
          slot: { include: { zone: true } },
          vehicle: true,
        },
      });

      // If reservation starts right now, update slot live status to reserved
      if (startTime <= now && endTime > now) {
        await tx.slot.update({
          where: { id: slotId },
          data: { status: 'reserved' },
        });
      }

      return newReservation;
    });

    emitSlotUpdate(slotId, 'reserved', slot.zoneId);
    emitReservationChange('created', reservation);

    res.status(201).json({
      success: true,
      message: 'Parking slot reserved successfully!',
      reservation,
    });
  } catch (err: any) {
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

export async function getMyReservations(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;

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

export async function cancelReservation(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const reservationId = parseInt(String(req.params.id), 10);
    const now = new Date();

    const reservation = await prisma.reservation.findFirst({
      where: { id: reservationId, userId },
      include: { slot: true },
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

    // Free cancellation any time before start time
    if (now >= reservation.startTime) {
      res.status(400).json({
        success: false,
        message: 'Cannot cancel after the reservation start time has elapsed.',
      });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.reservation.update({
        where: { id: reservationId },
        data: { status: 'cancelled' },
      });

      // Release slot back to available
      await tx.slot.update({
        where: { id: reservation.slotId },
        data: { status: 'available' },
      });
    });

    emitSlotUpdate(reservation.slotId, 'available', reservation.slot.zoneId);
    emitReservationChange('cancelled', { id: reservationId });

    res.json({
      success: true,
      message: 'Reservation cancelled successfully. The slot has been released.',
    });
  } catch (err) {
    next(err);
  }
}

// ADMIN RESERVATION CONTROLLERS
export async function getReservationsAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { status, zoneId, search, date } = req.query as any;

    const where: any = {};
    if (status && status !== 'all') where.status = status;
    if (zoneId) where.slot = { zoneId: parseInt(zoneId, 10) };
    if (date) {
      const dayStart = new Date(`${date}T00:00:00`);
      const dayEnd = new Date(`${date}T23:59:59`);
      where.startTime = { gte: dayStart, lte: dayEnd };
    }
    if (search) {
      where.OR = [
        { slot: { slotNumber: { contains: search, mode: 'insensitive' } } },
        { vehicle: { plateNumber: { contains: search, mode: 'insensitive' } } },
        { user: { fullName: { contains: search, mode: 'insensitive' } } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const reservations = await prisma.reservation.findMany({
      where,
      include: {
        user: { select: { id: true, fullName: true, email: true, memberType: true, phone: true } },
        vehicle: { select: { id: true, plateNumber: true, model: true, color: true } },
        slot: { include: { zone: { select: { name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json({ success: true, count: reservations.length, reservations });
  } catch (err) {
    next(err);
  }
}

export async function updateReservationStatusAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const reservationId = parseInt(String(req.params.id), 10);
    const { status } = req.body;

    const resRecord = await prisma.reservation.findUnique({
      where: { id: reservationId },
      include: { slot: true },
    });

    if (!resRecord) {
      res.status(404).json({ success: false, message: 'Reservation not found.' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.reservation.update({
        where: { id: reservationId },
        data: { status },
      });

      // Synchronize slot status
      if (status === 'occupied') {
        await tx.slot.update({
          where: { id: resRecord.slotId },
          data: { status: 'occupied' },
        });
      } else if (status === 'expired' || status === 'cancelled') {
        await tx.slot.update({
          where: { id: resRecord.slotId },
          data: { status: 'available' },
        });
      }
    });

    const newSlotStatus = status === 'occupied' ? 'occupied' : 'available';
    emitSlotUpdate(resRecord.slotId, newSlotStatus, resRecord.slot.zoneId);
    emitReservationChange(status as any, { id: reservationId, status });

    res.json({
      success: true,
      message: `Reservation status updated to ${status}.`,
    });
  } catch (err) {
    next(err);
  }
}
