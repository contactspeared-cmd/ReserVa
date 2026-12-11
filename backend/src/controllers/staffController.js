import { z } from 'zod';
import prisma from '../prisma.js';
import { parsePositiveIntId } from '../middleware/validate.js';
import { emitSlotUpdate, emitReservationChange } from '../services/socketService.js';
import { notifyUser } from '../services/notificationService.js';
import { assertPermit } from '../utils/permit.js';
import { HttpError } from '../utils/httpError.js';
import { changeReservationStatus, syncSlotStatus } from '../services/reservationStatusService.js';
import { audit, actorName } from '../services/auditService.js';
import { buildReservationFilter, validateReservationTimeWindow } from './reservationController.js';
import { manilaDayRange, isIsoDate } from '../utils/time.js';
import { staffOfZone } from '../utils/staffZones.js';
import { countSlots } from '../utils/slotStats.js';
import { operatingHoursSchema } from '../utils/operatingHours.js';
import { ACTIVE_RESERVATION_STATUSES } from '../config/constants.js';
import { blockingWhere } from '../utils/overlap.js';
import { withReferenceCode } from '../utils/referenceCode.js';
import { relocateForZoneChange, relocateFromSlots, relocationNote } from '../services/relocationService.js';

export const updateStaffZoneSchema = z
  .object({
    operatingHours: operatingHoursSchema.optional(),
    status: z.enum(['open', 'closed']).optional(),
  });

/** The zone a booking is in, when this staff member or admin looks after it. */
export async function zoneOfReservation(req, res) {
  const id = parsePositiveIntId(req.params.id);
  const r = id ? await prisma.reservation.findFirst({ where: { id }, select: { slot: { select: { zone: true } } } }) : null;
  if (!r || (req.user.role === 'staff' && !req.user.zoneIds.includes(r.slot.zone.id))) {
    res.status(404).json({ success: false, message: 'Reservation not found in your assigned zones.' });
    return null;
  }
  return r.slot.zone;
}

export const updateStaffSlotSchema = z.object({
  status: z.enum(['available', 'maintenance']),
});

export const updateStaffReservationStatusSchema = z.object({
  status: z.enum(['occupied', 'expired', 'cancelled', 'no_show']),
  reason: z.string().trim().max(300).optional(),
  override: z.boolean().optional(),
});

export const staffSlotsQuerySchema = z.object({
  zoneId: z.coerce.number().int().positive().optional(),
  status: z.enum(['all', 'available', 'reserved', 'occupied', 'maintenance']).default('all'),
  vehicleType: z.enum(['all', 'car', 'motorcycle', 'pwd']).default('all'),
  search: z.string().trim().max(50).default(''),
});

export const staffReservationsQuerySchema = z.object({
  zoneId: z.coerce.number().int().positive().optional(),
  status: z.enum(['all', 'active', 'reserved', 'occupied', 'overstay', 'expired', 'cancelled', 'no_show']).default('all'),
  search: z.string().trim().max(100).default(''),
  date: z.string().refine((v) => v === '' || isIsoDate(v), 'date must be YYYY-MM-DD').default(''),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(200).default(25),
  sort: z.enum(['createdAt', 'startTime']).default('startTime'),
  dir: z.enum(['asc', 'desc']).default('desc'),
});

export const staffLookupQuerySchema = z.object({
  zoneId: z.coerce.number().int().positive().optional(),
  q: z.string().trim().min(2, 'Enter at least 2 characters').max(100),
});

/**
 * Staff are locked to their assigned zone. Admins may pick any zone with ?zoneId=,
 * fall back to their own assignment, and finally to the first zone so the staff
 * portal always works for them.
 */
export async function resolveScopeZone(req, res) {
  if (req.user.role === 'staff') {
    if (!req.user.zoneIds.length) {
      res.status(400).json({
        success: false,
        code: 'NO_ZONE_ASSIGNED',
        message: 'No parking zone is assigned to your staff account. Contact an administrator.',
      });
      return null;
    }
    const wanted = parsePositiveIntId(req.query.zoneId ?? req.body?.zoneId);
    if (wanted && !req.user.zoneIds.includes(wanted)) {
      res.status(403).json({ success: false, message: 'That parking zone isn’t assigned to you.' });
      return null;
    }
    const zone = await prisma.zone.findFirst({ where: { id: wanted || req.user.zoneIds[0] } });
    if (!zone) {
      res.status(404).json({ success: false, message: 'Assigned parking zone not found.' });
      return null;
    }
    return zone;
  }

  const requested = parsePositiveIntId(req.query.zoneId ?? req.body?.zoneId);
  const zoneId = requested || req.user.assignedZoneId;
  const zone = zoneId
    ? await prisma.zone.findFirst({ where: { id: zoneId } })
    : await prisma.zone.findFirst({ orderBy: { id: 'asc' } });

  if (!zone) {
    res.status(404).json({ success: false, message: 'Parking zone not found.' });
    return null;
  }
  return zone;
}

function zoneSummary(zone) {
  return {
    id: zone.id,
    name: zone.name,
    location: zone.location,
    operatingHours: zone.operatingHours,
    status: zone.status,
    capacity: zone.capacity,
  };
}

export async function getStaffDashboard(req, res, next) {
  try {
    const zone = await resolveScopeZone(req, res);
    if (!zone) return;

    const { start: todayStart, end: todayEnd } = manilaDayRange();
    const inZone = { slot: { zoneId: zone.id } };

    const [slots, todayReservations, activeCount, pendingArrivals, noShowsToday, recentReservations, staffMembers] =
      await Promise.all([
        prisma.slot.findMany({ where: { zoneId: zone.id }, select: { status: true, vehicleType: true } }),
        prisma.reservation.count({ where: { ...inZone, startTime: { gte: todayStart, lt: todayEnd } } }),
        prisma.reservation.count({ where: { ...inZone, status: { in: ACTIVE_RESERVATION_STATUSES } } }),
        prisma.reservation.count({
          where: { ...inZone, status: 'reserved', startTime: { gte: todayStart, lt: todayEnd } },
        }),
        prisma.reservation.count({
          where: { ...inZone, status: 'no_show', startTime: { gte: todayStart, lt: todayEnd } },
        }),
        prisma.reservation.findMany({
          where: inZone,
          take: 6,
          orderBy: { createdAt: 'desc' },
          include: {
            user: { select: { fullName: true } },
            vehicle: { select: { plateNumber: true } },
            slot: { select: { slotNumber: true } },
          },
        }),
        prisma.user.findMany({
          where: staffOfZone(zone.id),
          select: { id: true, fullName: true, email: true, status: true },
          orderBy: { fullName: 'asc' },
        }),
      ]);

    res.json({
      success: true,
      zone: zoneSummary(zone),
      slotStats: countSlots(slots),
      kpis: { todayReservations, activeCount, pendingArrivals, noShowsToday },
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

    const zone = await prisma.zone.findFirst({
      where: { id: scope.id },
      include: {
        slots: { where: { archivedAt: null }, orderBy: { slotNumber: 'asc' } },
        staffMembers: {
          select: { id: true, fullName: true, email: true, status: true },
          orderBy: { fullName: 'asc' },
        },
      },
    });

    const stats = countSlots(zone.slots);
    res.json({
      success: true,
      zone: {
        ...zone,
        totalSlots: stats.total,
        availableSlots: stats.available,
        reservedSlots: stats.reserved,
        occupiedSlots: stats.occupied,
        maintenanceSlots: stats.maintenance,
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

    const { operatingHours, status } = req.body;
    const data = {
      ...(operatingHours !== undefined && { operatingHours }),
      ...(status !== undefined && { status }),
    };
    if (Object.keys(data).length === 0) {
      res.status(400).json({ success: false, message: 'Nothing to update.' });
      return;
    }

    const updated = await prisma.zone.update({ where: { id: zone.id }, data });

    const changes = Object.entries(data).map(([k, v]) => `${k} → ${v}`).join(', ');
    await audit(req.user, 'ZONE_UPDATED', `${actorName(req.user)} updated zone ${updated.name}: ${changes}.`, {
      entityType: 'zone',
      entityId: updated.id,
    });
    if (zone.status !== updated.status) emitSlotUpdate(null, `zone_${updated.status}`, updated.id);
    const relocation = await relocateForZoneChange(zone, updated, req.user);

    res.json({ success: true, message: `Zone settings updated successfully.${relocationNote(relocation)}`, zone: updated, relocation });
  } catch (err) {
    next(err);
  }
}

export async function getStaffSlots(req, res, next) {
  try {
    const zone = await resolveScopeZone(req, res);
    if (!zone) return;

    const { status, vehicleType, search } = req.query;
    const where = { zoneId: zone.id };
    if (status !== 'all') where.status = status;
    if (vehicleType !== 'all') where.vehicleType = vehicleType;
    if (search) where.slotNumber = { contains: search, mode: 'insensitive' };

    const slots = await prisma.slot.findMany({ where, orderBy: { slotNumber: 'asc' } });

    res.json({ success: true, count: slots.length, slots, zone: zoneSummary(zone) });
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
      // A car is in the bay: it can't be closed under them. Upcoming bookings are moved instead.
      const parked = await prisma.reservation.findFirst({
        where: { slotId, status: { in: ['occupied', 'overstay'] } },
      });
      if (parked) {
        res.status(409).json({
          success: false,
          message: 'A car is parked in this slot. Put it under maintenance after the driver checks out.',
        });
        return;
      }
    }

    let updated;
    if (status === 'maintenance') {
      updated = await prisma.slot.update({ where: { id: slotId }, data: { status } });
    } else {
      // Leaving maintenance: the slot follows its bookings again.
      await prisma.slot.update({ where: { id: slotId }, data: { status: 'available' } });
      await prisma.$transaction((tx) => syncSlotStatus(tx, slotId));
      updated = await prisma.slot.findFirst({ where: { id: slotId } });
    }

    emitSlotUpdate(slotId, updated.status, zone.id);
    const relocation = status === 'maintenance' ? await relocateFromSlots([slot], req.user) : null;

    await audit(
      req.user,
      'SLOT_UPDATED',
      `${actorName(req.user)} set slot ${slot.slotNumber} in ${zone.name} to ${status}.`,
      { entityType: 'slot', entityId: slotId }
    );

    res.json({ success: true, message: `Slot ${updated.slotNumber} is now ${updated.status}.${relocationNote(relocation || {})}`, slot: updated, relocation });
  } catch (err) {
    next(err);
  }
}

export const staffReservationInclude = {
  user: { select: { id: true, fullName: true, email: true, phone: true, memberType: true, isFaculty: true, idNumber: true, college: true } },
  vehicle: { select: { id: true, plateNumber: true, model: true, color: true, type: true } },
  slot: { select: { id: true, slotNumber: true, vehicleType: true, zone: { select: { id: true, name: true } } } },
};

export async function getStaffReservations(req, res, next) {
  try {
    const zone = await resolveScopeZone(req, res);
    if (!zone) return;

    const { page, pageSize } = req.query;
    const where = { ...buildReservationFilter(req.query), slot: { zoneId: zone.id } };

    const [reservations, total] = await Promise.all([
      prisma.reservation.findMany({
        where,
        include: staffReservationInclude,
        orderBy: { [req.query.sort]: req.query.dir },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.reservation.count({ where }),
    ]);

    res.json({
      success: true,
      count: reservations.length,
      reservations,
      zone: zoneSummary(zone),
      pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Check-in console lookup: finds reservations in the zone by reference code
 * (what the QR encodes) or plate number. Active ones come first.
 */
export async function lookupStaffReservation(req, res, next) {
  try {
    const zone = await resolveScopeZone(req, res);
    if (!zone) return;

    const term = req.query.q;
    const reservations = await prisma.reservation.findMany({
      where: {
        // A guard running several zones can scan a pass for any of them.
        ...(req.user.role === 'staff' ? { slot: { zoneId: { in: req.user.zoneIds } } } : {}),
        OR: [
          { referenceCode: { equals: term, mode: 'insensitive' } },
          { referenceCode: { contains: term, mode: 'insensitive' } },
          { vehicle: { plateNumber: { contains: term.replace(/\s+/g, ''), mode: 'insensitive' } } },
        ],
      },
      include: staffReservationInclude,
      orderBy: { startTime: 'desc' },
      take: 10,
    });

    const rank = { overstay: 0, occupied: 0, reserved: 1 };
    reservations.sort((a, b) => (rank[a.status] ?? 2) - (rank[b.status] ?? 2));

    // A valid pass for another zone isn't "not found": say where it belongs (nothing personal).
    const other = reservations.length
      ? null
      : await prisma.reservation.findFirst({
          where: { referenceCode: { equals: term, mode: 'insensitive' } },
          select: { slot: { select: { zone: { select: { id: true, name: true } } } } },
        });

    res.json({
      success: true,
      count: reservations.length,
      reservations,
      zone: zoneSummary(zone),
      elsewhere: other ? other.slot.zone : null,
    });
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

    const zone = await zoneOfReservation(req, res);
    if (!zone) return;

    const { status, reason, override } = req.body;
    const reservation = await changeReservationStatus({
      reservationId,
      status,
      actor: req.user,
      zoneId: zone.id,
      reason,
      override: Boolean(override),
    });

    res.json({ success: true, message: `Reservation marked as ${status.replace('_', '-')}.`, reservation });
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// Walk-ins: a registered driver arrives without a booking.
// ---------------------------------------------------------------------------
export const vehicleLookupQuerySchema = z.object({
  zoneId: z.coerce.number().int().positive().optional(),
  plate: z.string().trim().min(2, 'Enter at least 2 characters of the plate').max(20),
});

export const walkInSchema = z.object({
  vehicleId: z.number().int().positive(),
  slotId: z.number().int().positive().optional(),
  durationMinutes: z.number().int().min(15).max(8 * 60),
});

/** Finds registered vehicles by plate, with verification and any active booking. */
export async function lookupVehicleByPlate(req, res, next) {
  try {
    const zone = await resolveScopeZone(req, res);
    if (!zone) return;
    const plate = req.query.plate.replace(/\s+/g, '');
    const vehicles = await prisma.vehicle.findMany({
      where: { plateNumber: { contains: plate, mode: 'insensitive' } },
      select: {
        id: true,
        plateNumber: true,
        type: true,
        make: true,
        model: true,
        color: true,
        verificationStatus: true,
        user: { select: { id: true, fullName: true, email: true, phone: true, status: true } },
        reservations: {
          where: { status: { in: ACTIVE_RESERVATION_STATUSES } },
          select: { id: true, referenceCode: true, status: true, startTime: true, endTime: true, slot: { select: { slotNumber: true, zoneId: true } } },
          take: 1,
        },
      },
      take: 8,
    });
    res.json({ success: true, vehicles, zone: zoneSummary(zone) });
  } catch (err) {
    next(err);
  }
}

/**
 * Books and checks in a verified vehicle on the spot. Picks the first compatible
 * free slot unless one is given. The booking starts now and is immediately occupied.
 */
export async function createWalkIn(req, res, next) {
  try {
    const zone = await resolveScopeZone(req, res);
    if (!zone) return;
    if (zone.status === 'closed') {
      res.status(400).json({ success: false, message: `${zone.name} is closed.` });
      return;
    }

    const { vehicleId, slotId, durationMinutes } = req.body;
    const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId }, include: { user: true } });
    if (!vehicle) {
      res.status(404).json({ success: false, message: 'Vehicle not found.' });
      return;
    }
    if (vehicle.verificationStatus !== 'verified') {
      res.status(403).json({ success: false, message: `${vehicle.plateNumber} is not verified, so it can’t be checked in.` });
      return;
    }
    if (vehicle.user.status === 'suspended') {
      res.status(403).json({ success: false, message: 'The owner’s account is suspended.' });
      return;
    }

    const now = new Date();
    const startTime = new Date(Math.floor(now.getTime() / 60000) * 60000);
    const endTime = new Date(startTime.getTime() + durationMinutes * 60000);
    assertPermit(vehicle.user, endTime);
    const window = validateReservationTimeWindow(zone.operatingHours, startTime, endTime, vehicle.user);
    if (!window.valid) {
      res.status(400).json({ success: false, message: window.message });
      return;
    }

    const compatible = vehicle.type === 'motorcycle' ? ['motorcycle'] : ['car', 'pwd'];

    const reservation = await withReferenceCode('WLK', (referenceCode) => prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${vehicle.userId} FOR UPDATE`;
      const active = await tx.reservation.findFirst({
        where: { OR: [{ userId: vehicle.userId }, { vehicleId }], status: { in: ACTIVE_RESERVATION_STATUSES } },
      });
      if (active) throw new HttpError(409, `This driver already has an active booking (${active.referenceCode}). Check that one in instead.`);

      const candidates = await tx.slot.findMany({
        where: {
          zoneId: zone.id,
          ...(slotId ? { id: slotId } : {}),
          status: { not: 'maintenance' },
          vehicleType: { in: compatible },
        },
        orderBy: { slotNumber: 'asc' },
      });

      for (const slot of candidates) {
        await tx.$queryRaw`SELECT id FROM slots WHERE id = ${slot.id} FOR UPDATE`;
        const locked = await tx.slot.findFirst({ where: { id: slot.id } });
        if (!locked || locked.status === 'maintenance') continue;
        const clash = await tx.reservation.findFirst({
          where: { slotId: slot.id, ...blockingWhere(startTime, endTime, now) },
        });
        if (clash) continue;
        const created = await tx.reservation.create({
          data: {
            userId: vehicle.userId,
            vehicleId,
            slotId: slot.id,
            startTime,
            endTime,
            status: 'occupied',
            referenceCode,
            checkedInAt: now,
            checkInMethod: 'walk_in',
          },
          include: { slot: true, vehicle: true, user: { select: { id: true, fullName: true, email: true } } },
        });
        await syncSlotStatus(tx, slot.id, now);
        return created;
      }
      throw new HttpError(409, slotId ? 'That slot isn’t free for this time.' : `No free ${vehicle.type === 'motorcycle' ? 'motorcycle' : 'car'} slot in ${zone.name} for this time.`);
    }));

    emitSlotUpdate(reservation.slotId, 'occupied', zone.id);
    emitReservationChange('occupied', { id: reservation.id, status: 'occupied', userId: reservation.userId, slotId: reservation.slotId, zoneId: zone.id });
    await audit(req.user, 'RESERVATION_WALK_IN', `${actorName(req.user)} checked in walk-in ${vehicle.plateNumber} at slot ${reservation.slot.slotNumber} (${zone.name}) until ${endTime.toISOString()}.`, {
      entityType: 'reservation',
      entityId: reservation.id,
    });
    await notifyUser(reservation.userId, {
      type: 'reservation_occupied',
      title: 'Checked in at the gate',
      message: `Staff checked ${vehicle.plateNumber} into slot ${reservation.slot.slotNumber} at ${zone.name}. Reference ${reservation.referenceCode}.`,
      data: { reservationId: reservation.id, referenceCode: reservation.referenceCode },
    });

    res.status(201).json({ success: true, message: `${vehicle.plateNumber} checked in at slot ${reservation.slot.slotNumber}.`, reservation });
  } catch (err) {
    next(err);
  }
}
