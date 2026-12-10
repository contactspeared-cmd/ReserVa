import { z } from 'zod';
import prisma from '../prisma.js';
import { parsePositiveIntId } from '../middleware/validate.js';
import { emitSlotUpdate, emitReservationChange } from '../services/socketService.js';
import { offerWaitlistForSlot } from '../services/waitlistService.js';

export const updateStaffZoneSchema = z.object({
  operatingHours: z.string().min(3, 'Operating hours are required').optional(),
  status: z.enum(['open', 'closed']).optional(),
});

export const updateStaffSlotSchema = z.object({
  status: z.enum(['available', 'maintenance']),
});

export const updateStaffReservationStatusSchema = z.object({
  status: z.enum(['occupied', 'expired', 'cancelled']),
});

function getScopedZoneId(req) {
  if (req.user.role === 'staff') return req.user.assignedZoneId || null;
  const requested = req.query.zoneId ?? req.body?.zoneId;
  if (requested) return parsePositiveIntId(requested);
  // Admins with a zone assignment can use the staff portal for that zone too.
  return req.user.assignedZoneId || null;
}

async function resolveScopeZone(req, res) {
  const zoneId = getScopedZoneId(req);

  if (!zoneId) {
    res.status(400).json({
      success: false,
      message:
        req.user.role === 'staff'
          ? 'No parking zone is assigned to your staff account. Contact an administrator.'
          : 'zoneId is required for administrators using staff endpoints.',
    });
    return null;
  }

  const zone = await prisma.zone.findUnique({ where: { id: zoneId } });
  if (!zone) {
    res.status(404).json({ success: false, message: 'Assigned parking zone not found.' });
    return null;
  }

  return zone;
}

export async function getStaffDashboard(req, res, next) {
  try {
    const zone = await resolveScopeZone(req, res);
    if (!zone) return;

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

    const [slots, todayReservations, activeCount, pendingArrivals, recentReservations, staffMembers] =
      await Promise.all([
        prisma.slot.findMany({ where: { zoneId: zone.id }, select: { status: true, vehicleType: true } }),
        prisma.reservation.count({
          where: { slot: { zoneId: zone.id }, startTime: { gte: todayStart, lt: todayEnd } },
        }),
        prisma.reservation.count({
          where: { slot: { zoneId: zone.id }, status: { in: ['reserved', 'occupied'] } },
        }),
        prisma.reservation.count({
          where: {
            slot: { zoneId: zone.id },
            status: 'reserved',
            startTime: { gte: todayStart, lt: todayEnd },
          },
        }),
        prisma.reservation.findMany({
          where: { slot: { zoneId: zone.id } },
          take: 6,
          orderBy: { createdAt: 'desc' },
          include: {
            user: { select: { fullName: true } },
            vehicle: { select: { plateNumber: true } },
            slot: { select: { slotNumber: true } },
          },
        }),
        prisma.user.findMany({
          where: { role: 'staff', assignedZoneId: zone.id },
          select: { id: true, fullName: true, email: true, status: true },
          orderBy: { fullName: 'asc' },
        }),
      ]);

    const slotStats = {
      total: slots.length,
      available: slots.filter((s) => s.status === 'available').length,
      reserved: slots.filter((s) => s.status === 'reserved').length,
      occupied: slots.filter((s) => s.status === 'occupied').length,
      maintenance: slots.filter((s) => s.status === 'maintenance').length,
      car: slots.filter((s) => s.vehicleType !== 'motorcycle').length,
      motorcycle: slots.filter((s) => s.vehicleType === 'motorcycle').length,
    };

    res.json({
      success: true,
      zone: {
        id: zone.id,
        name: zone.name,
        location: zone.location,
        operatingHours: zone.operatingHours,
        status: zone.status,
        capacity: zone.capacity,
      },
      slotStats,
      kpis: { todayReservations, activeCount, pendingArrivals },
      recentReservations,
      staffMembers,
    });
  } catch (err) {
    next(err);
  }
}

export async function getStaffZone(req, res, next) {
  try {
    const scope = await resolveScopeZone(req, res);
    if (!scope) return;

    const zone = await prisma.zone.findUnique({
      where: { id: scope.id },
      include: {
        slots: { orderBy: { slotNumber: 'asc' } },
        staffMembers: {
          select: { id: true, fullName: true, email: true, status: true },
          orderBy: { fullName: 'asc' },
        },
      },
    });

    res.json({
      success: true,
      zone: {
        ...zone,
        totalSlots: zone.slots.length,
        availableSlots: zone.slots.filter((s) => s.status === 'available').length,
        reservedSlots: zone.slots.filter((s) => s.status === 'reserved').length,
        occupiedSlots: zone.slots.filter((s) => s.status === 'occupied').length,
        maintenanceSlots: zone.slots.filter((s) => s.status === 'maintenance').length,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateStaffZone(req, res, next) {
  try {
    const zone = await resolveScopeZone(req, res);
    if (!zone) return;

    const updated = await prisma.zone.update({
      where: { id: zone.id },
      data: req.body,
    });

    await prisma.auditLog.create({
      data: {
        action: 'STAFF_ZONE_UPDATED',
        details: `${req.user.fullName} updated zone ${updated.name}: ${JSON.stringify(req.body)}.`,
        performedBy: req.user.id,
      },
    });

    res.json({ success: true, message: 'Zone settings updated successfully.', zone: updated });
  } catch (err) {
    next(err);
  }
}

export async function getStaffSlots(req, res, next) {
  try {
    const zone = await resolveScopeZone(req, res);
    if (!zone) return;

    const { status = 'all', vehicleType = 'all', search = '' } = req.query;
    const where = { zoneId: zone.id };
    if (status !== 'all') where.status = status;
    if (vehicleType !== 'all') where.vehicleType = vehicleType;
    if (search.trim()) {
      where.slotNumber = { contains: search.trim(), mode: 'insensitive' };
    }

    const slots = await prisma.slot.findMany({
      where,
      orderBy: { slotNumber: 'asc' },
    });

    res.json({ success: true, count: slots.length, slots });
  } catch (err) {
    next(err);
  }
}

export async function updateStaffSlot(req, res, next) {
  try {
    const slotId = parsePositiveIntId(req.params.id);
    if (!slotId) {
      res.status(400).json({ success: false, message: 'Invalid slot ID.' });
      return;
    }

    const zone = await resolveScopeZone(req, res);
    if (!zone) return;

    const slot = await prisma.slot.findFirst({ where: { id: slotId, zoneId: zone.id } });
    if (!slot) {
      res.status(404).json({ success: false, message: 'Slot not found in your assigned zone.' });
      return;
    }

    const { status } = req.body;

    if (status === 'maintenance') {
      const activeReservation = await prisma.reservation.findFirst({
        where: { slotId, status: { in: ['reserved', 'occupied'] } },
      });
      if (activeReservation) {
        res.status(409).json({
          success: false,
          message: 'Cannot set this slot to maintenance while it has an active or upcoming reservation.',
        });
        return;
      }
    }

    const updated = await prisma.slot.update({
      where: { id: slotId },
      data: { status },
    });

    emitSlotUpdate(slotId, status, zone.id);

    await prisma.auditLog.create({
      data: {
        action: 'STAFF_SLOT_UPDATED',
        details: `${req.user.fullName} set slot ${slot.slotNumber} in ${zone.name} to ${status}.`,
        performedBy: req.user.id,
      },
    });

    res.json({ success: true, message: `Slot ${updated.slotNumber} is now ${status}.`, slot: updated });
  } catch (err) {
    next(err);
  }
}

export async function getStaffReservations(req, res, next) {
  try {
    const zone = await resolveScopeZone(req, res);
    if (!zone) return;

    const { status = 'all', search = '', date = '' } = req.query;
    const where = { slot: { zoneId: zone.id } };

    if (status !== 'all') where.status = status;
    if (date) {
      where.startTime = {
        gte: new Date(`${date}T00:00:00`),
        lte: new Date(`${date}T23:59:59`),
      };
    }
    if (search.trim()) {
      const term = search.trim();
      where.OR = [
        { referenceCode: { contains: term, mode: 'insensitive' } },
        { user: { fullName: { contains: term, mode: 'insensitive' } } },
        { user: { email: { contains: term, mode: 'insensitive' } } },
        { vehicle: { plateNumber: { contains: term, mode: 'insensitive' } } },
        { slot: { slotNumber: { contains: term, mode: 'insensitive' } } },
      ];
    }

    const reservations = await prisma.reservation.findMany({
      where,
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        vehicle: { select: { id: true, plateNumber: true, model: true, color: true, type: true } },
        slot: { select: { id: true, slotNumber: true, vehicleType: true } },
      },
      orderBy: { startTime: 'desc' },
      take: 100,
    });

    res.json({ success: true, count: reservations.length, reservations });
  } catch (err) {
    next(err);
  }
}

export async function updateStaffReservationStatus(req, res, next) {
  try {
    const reservationId = parsePositiveIntId(req.params.id);
    if (!reservationId) {
      res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
      return;
    }

    const zone = await resolveScopeZone(req, res);
    if (!zone) return;

    const reservation = await prisma.reservation.findFirst({
      where: { id: reservationId, slot: { zoneId: zone.id } },
      include: { slot: true },
    });

    if (!reservation) {
      res.status(404).json({ success: false, message: 'Reservation not found in your assigned zone.' });
      return;
    }

    const { status } = req.body;
    const current = reservation.status;
    let nextSlotStatus;

    if (status === 'occupied') {
      if (current !== 'reserved') {
        res.status(400).json({
          success: false,
          message: `Cannot check in a reservation that is ${current}.`,
        });
        return;
      }
      nextSlotStatus = 'occupied';
    } else {
      if (!['reserved', 'occupied'].includes(current)) {
        res.status(400).json({
          success: false,
          message: `Cannot ${status === 'cancelled' ? 'cancel' : 'check out'} a reservation that is ${current}.`,
        });
        return;
      }
      if (status === 'cancelled' && current !== 'reserved') {
        res.status(400).json({
          success: false,
          message: 'Only reservations that have not been checked in can be cancelled.',
        });
        return;
      }
      nextSlotStatus = 'available';
    }

    await prisma.$transaction(async (tx) => {
      await tx.reservation.update({ where: { id: reservationId }, data: { status } });
      await tx.slot.update({ where: { id: reservation.slotId }, data: { status: nextSlotStatus } });
    });

    emitSlotUpdate(reservation.slotId, nextSlotStatus, zone.id);
    emitReservationChange(status, { id: reservationId, status });

    if (nextSlotStatus === 'available') {
      await offerWaitlistForSlot(reservation.slotId).catch((err) =>
        console.error('[Waitlist] Failed to offer slot:', err.message)
      );
    }

    await prisma.auditLog.create({
      data: {
        action: `STAFF_RESERVATION_${status.toUpperCase()}`,
        details: `${req.user.fullName} set reservation #${reservationId} (${reservation.referenceCode}) in ${zone.name} to ${status}.`,
        performedBy: req.user.id,
      },
    });

    res.json({ success: true, message: `Reservation marked as ${status}.` });
  } catch (err) {
    next(err);
  }
}
