import { z } from 'zod';
import prisma from '../prisma.js';
import { ACTIVE_RESERVATION_STATUSES } from '../config/constants.js';
import { relocateFromSlots, relocationNote } from '../services/relocationService.js';
import { syncSlotStatus } from '../services/reservationStatusService.js';
import { resyncBayPositionsSoon } from '../services/bayLayoutService.js';
import { emitSlotUpdate } from '../services/socketService.js';
import { parsePositiveIntId } from '../middleware/validate.js';
import { audit, actorName } from '../services/auditService.js';
import { countSlots } from '../utils/slotStats.js';
import { MANILA_OFFSET } from '../utils/time.js';

export const querySlotsSchema = z.object({
  q: z.string().optional(),
  zoneId: z.coerce.number().optional(),
  vehicleType: z.enum(['car', 'motorcycle', 'pwd', 'all']).optional(),
  status: z.enum(['available', 'reserved', 'occupied', 'maintenance', 'all']).optional(),
  date: z.string().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(500).default(30),
});

export const createSlotSchema = z.object({
  zoneId: z.number().int().positive(),
  slotNumber: z.string().min(1, 'Slot number is required'),
  vehicleType: z.enum(['car', 'motorcycle', 'pwd']).default('car'),
  status: z.enum(['available', 'maintenance']).default('available'),
  layoutRow: z.number().int().optional(),
  layoutCol: z.number().int().optional(),
});

export const bulkCreateSlotsSchema = z.object({
  zoneId: z.number().int().positive(),
  prefix: z.string().min(1, 'Prefix is required (e.g. A1, B2)'),
  startNumber: z.number().int().positive(),
  endNumber: z.number().int().positive(),
  vehicleType: z.enum(['car', 'motorcycle', 'pwd']).default('car'),
});

export const bulkSlotStatusSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1).max(500),
  status: z.enum(['available', 'maintenance']),
});

export const updateSlotSchema = z.object({
  slotNumber: z.string().trim().min(1, 'Slot number is required').max(20).optional(),
  vehicleType: z.enum(['car', 'motorcycle', 'pwd']).optional(),
  // reserved/occupied are driven by reservations; admins only toggle maintenance.
  status: z.enum(['available', 'maintenance']).optional(),
  layoutRow: z.number().int().optional(),
  layoutCol: z.number().int().optional(),
});

export async function getSlots(req, res, next) {
  try {
    const { q, zoneId, vehicleType, status, date, startTime, endTime, page, limit } = req.query;

    const where = {};

    if (zoneId) where.zoneId = zoneId;
    if (vehicleType && vehicleType !== 'all') where.vehicleType = vehicleType;
    if (status && status !== 'all') where.status = status;
    if (q) {
      where.slotNumber = { contains: q, mode: 'insensitive' };
    }

    let unavailableSlotIds = [];
    if (date && startTime && endTime) {
      const windowStart = new Date(`${date}T${startTime}:00${MANILA_OFFSET}`);
      const windowEnd = new Date(`${date}T${endTime}:00${MANILA_OFFSET}`);

      const conflictingReservations = await prisma.reservation.findMany({
        where: {
          status: { in: ACTIVE_RESERVATION_STATUSES },
          AND: [
            { startTime: { lt: windowEnd } },
            { endTime: { gt: windowStart } },
          ],
        },
        select: { slotId: true },
      });

      unavailableSlotIds = conflictingReservations.map((r) => r.slotId);

      if (status === 'available') {
        where.id = { notIn: unavailableSlotIds };
      }
    }

    const skip = (page - 1) * limit;

    const [slots, total] = await Promise.all([
      prisma.slot.findMany({
        where,
        include: {
          zone: { select: { id: true, name: true, location: true } },
        },
        orderBy: [{ zoneId: 'asc' }, { slotNumber: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.slot.count({ where }),
    ]);

    const annotatedSlots = slots.map((s) => ({
      ...s,
      isAvailableInWindow: !unavailableSlotIds.includes(s.id) && s.status !== 'maintenance',
    }));

    res.json({
      success: true,
      data: annotatedSlots,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getSlotsAvailability(_req, res, next) {
  try {
    const [total, available, occupied, reserved, maintenance] = await Promise.all([
      prisma.slot.count(),
      prisma.slot.count({ where: { status: 'available' } }),
      prisma.slot.count({ where: { status: 'occupied' } }),
      prisma.slot.count({ where: { status: 'reserved' } }),
      prisma.slot.count({ where: { status: 'maintenance' } }),
    ]);

    const zones = await prisma.zone.findMany({
      select: {
        id: true,
        name: true,
        capacity: true,
        slots: {
          where: { archivedAt: null },
          select: { status: true },
        },
      },
    });

    const zoneBreakdown = zones.map((z) => {
      const stats = countSlots(z.slots);
      return {
        zoneId: z.id,
        name: z.name,
        total: stats.total,
        available: stats.available,
        occupied: stats.occupied,
        reserved: stats.reserved,
        maintenance: stats.maintenance,
      };
    });

    res.json({
      success: true,
      counts: {
        total,
        available,
        occupied,
        reserved,
        maintenance,
      },
      zones: zoneBreakdown,
    });
  } catch (err) {
    next(err);
  }
}

export async function createSlot(req, res, next) {
  try {
    const { zoneId, slotNumber, vehicleType, status, layoutRow, layoutCol } = req.body;

    const existing = await prisma.slot.findUnique({
      where: { zoneId_slotNumber: { zoneId, slotNumber } },
    });
    if (existing && !existing.archivedAt) {
      res.status(409).json({ success: false, message: `Slot ${slotNumber} already exists in this zone.` });
      return;
    }
    if (existing) {
      // Re-adding a removed slot restores it (and its history) instead of failing.
      const restored = await prisma.slot.update({
        where: { id: existing.id },
        data: { archivedAt: null, status: status || 'available', vehicleType, ...(layoutRow && { layoutRow }), ...(layoutCol && { layoutCol }) },
      });
      emitSlotUpdate(restored.id, restored.status, restored.zoneId);
      resyncBayPositionsSoon(zoneId);
      await audit(req.user, 'SLOT_RESTORED', `${actorName(req.user)} restored slot ${restored.slotNumber} (zone #${zoneId}).`, { entityType: 'slot', entityId: restored.id });
      res.status(201).json({ success: true, message: `Slot ${restored.slotNumber} restored.`, slot: restored });
      return;
    }

    const slot = await prisma.slot.create({
      data: {
        zoneId,
        slotNumber,
        vehicleType,
        status,
        layoutRow: layoutRow || 1,
        layoutCol: layoutCol || 1,
      },
    });

    emitSlotUpdate(slot.id, slot.status, slot.zoneId);
    resyncBayPositionsSoon(zoneId);
    await audit(req.user, 'SLOT_CREATED', `${actorName(req.user)} created slot ${slot.slotNumber} (${slot.vehicleType}) in zone #${zoneId}.`, {
      entityType: 'slot',
      entityId: slot.id,
    });

    resyncBayPositionsSoon(slot.zoneId);
    res.status(201).json({ success: true, message: 'Slot created successfully.', slot });
  } catch (err) {
    next(err);
  }
}

export async function bulkCreateSlots(req, res, next) {
  try {
    const { zoneId, prefix, startNumber, endNumber, vehicleType } = req.body;

    if (startNumber > endNumber) {
      res.status(400).json({ success: false, message: 'startNumber cannot be greater than endNumber.' });
      return;
    }

    const slotsToInsert = [];
    for (let i = startNumber; i <= endNumber; i++) {
      const numStr = String(i).padStart(2, '0');
      slotsToInsert.push({
        zoneId,
        slotNumber: `${prefix}-${numStr}`,
        vehicleType,
        status: 'available',
      });
    }

    const zone = await prisma.zone.findFirst({ where: { id: zoneId } });
    if (!zone) {
      res.status(404).json({ success: false, message: 'Zone not found.' });
      return;
    }

    const result = await prisma.slot.createMany({
      data: slotsToInsert,
      skipDuplicates: true,
    });

    // Bring back any archived slots in this range.
    const restored = await prisma.slot.updateMany({
      where: { zoneId, slotNumber: { in: slotsToInsert.map((s) => s.slotNumber) }, archivedAt: { not: null } },
      data: { archivedAt: null, status: 'available', vehicleType },
    });
    result.count += restored.count;
    const skipped = slotsToInsert.length - result.count;
    await audit(
      req.user,
      'SLOTS_BULK_CREATED',
      `${actorName(req.user)} bulk-created ${result.count} ${vehicleType} slots (${prefix}-${startNumber}…${endNumber}) in ${zone.name}.`,
      { entityType: 'zone', entityId: zoneId }
    );
    emitSlotUpdate(null, 'bulk_created', zoneId);
    resyncBayPositionsSoon(zoneId);

    res.status(201).json({
      success: true,
      created: result.count,
      skipped,
      message: `Created ${result.count} slots in ${zone.name}${skipped ? ` (${skipped} already existed and were skipped)` : ''}.`,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateSlot(req, res, next) {
  try {
    const slotId = parsePositiveIntId(req.params.id);
    if (!slotId) {
      res.status(400).json({ success: false, message: 'Invalid slot ID.' });
      return;
    }
    const { slotNumber, vehicleType, status, layoutRow, layoutCol } = req.body;

    const slot = await prisma.slot.findFirst({ where: { id: slotId } });
    if (!slot) {
      res.status(404).json({ success: false, message: 'Slot not found.' });
      return;
    }

    if (slotNumber && slotNumber !== slot.slotNumber) {
      const clash = await prisma.slot.findUnique({
        where: { zoneId_slotNumber: { zoneId: slot.zoneId, slotNumber } },
      });
      if (clash) {
        res.status(409).json({ success: false, message: `Slot ${slotNumber} already exists in this zone.` });
        return;
      }
    }

    const hasActiveReservation = await prisma.reservation.findFirst({
      where: { slotId, status: { in: ACTIVE_RESERVATION_STATUSES } },
      select: { id: true },
    });

    if (status === 'maintenance') {
      // Only a parked car blocks maintenance; upcoming bookings are moved to other bays below.
      const parked = await prisma.reservation.findFirst({
        where: { slotId, status: { in: ['occupied', 'overstay'] } },
        select: { id: true },
      });
      if (parked) {
        res.status(409).json({
          success: false,
          message: 'A car is parked in this slot. Put it under maintenance after the driver checks out.',
        });
        return;
      }
    }
    if (vehicleType && vehicleType !== slot.vehicleType && hasActiveReservation) {
      res.status(409).json({
        success: false,
        message: 'Cannot change the vehicle type of a slot that has an active or upcoming reservation.',
      });
      return;
    }
    // Only release a slot that is in maintenance; reserved/occupied follow reservations.
    const nextStatus =
      status === 'available' && !['maintenance', 'available'].includes(slot.status) ? undefined : status;

    let updated = await prisma.slot.update({
      where: { id: slotId },
      data: {
        ...(slotNumber && { slotNumber }),
        ...(vehicleType && { vehicleType }),
        ...(nextStatus && { status: nextStatus }),
        ...(layoutRow !== undefined && { layoutRow }),
        ...(layoutCol !== undefined && { layoutCol }),
      },
    });
    if (nextStatus === 'available' && slot.status === 'maintenance') {
      await prisma.$transaction((tx) => syncSlotStatus(tx, slotId));
      updated = await prisma.slot.findFirst({ where: { id: slotId } });
    }

    emitSlotUpdate(updated.id, updated.status, updated.zoneId);
    if (layoutRow !== undefined || layoutCol !== undefined || vehicleType) resyncBayPositionsSoon(updated.zoneId);
    const relocation =
      nextStatus === 'maintenance' && slot.status !== 'maintenance' ? await relocateFromSlots([updated], req.user) : null;

    if (layoutRow !== undefined || layoutCol !== undefined || (vehicleType && vehicleType !== slot.vehicleType)) {
      resyncBayPositionsSoon(slot.zoneId);
    }

    const changes = [];
    if (slotNumber && slotNumber !== slot.slotNumber) changes.push(`renamed ${slot.slotNumber} → ${slotNumber}`);
    if (vehicleType && vehicleType !== slot.vehicleType) changes.push(`type ${slot.vehicleType} → ${vehicleType}`);
    if (nextStatus && nextStatus !== slot.status) changes.push(`status ${slot.status} → ${nextStatus}`);
    if (changes.length) {
      await audit(req.user, 'SLOT_UPDATED', `${actorName(req.user)} updated slot ${updated.slotNumber}: ${changes.join(', ')}.`, {
        entityType: 'slot',
        entityId: slotId,
      });
    }

    res.json({
      success: true,
      message: `Slot ${updated.slotNumber} updated successfully.${relocationNote(relocation || {})}`,
      slot: updated,
      relocation,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteSlot(req, res, next) {
  try {
    const slotId = parsePositiveIntId(req.params.id);
    if (!slotId) {
      res.status(400).json({ success: false, message: 'Invalid slot ID.' });
      return;
    }

    const activeRes = await prisma.reservation.findFirst({
      where: {
        slotId,
        status: { in: ACTIVE_RESERVATION_STATUSES },
      },
    });

    if (activeRes) {
      res.status(409).json({
        success: false,
        message: 'Cannot delete slot: it has active or upcoming reservations.',
      });
      return;
    }

    const slot = await prisma.slot.findFirst({ where: { id: slotId }, include: { zone: { select: { name: true } } } });
    if (!slot) {
      res.status(404).json({ success: false, message: 'Slot not found.' });
      return;
    }

    // Slots with booking history are archived so past bookings keep their slot.
    const hasHistory = await prisma.reservation.count({ where: { slotId } });
    if (hasHistory) {
      await prisma.slot.update({ where: { id: slotId }, data: { archivedAt: new Date(), status: 'maintenance' } });
    } else {
      await prisma.slot.delete({ where: { id: slotId } });
    }
    emitSlotUpdate(slotId, 'deleted', slot.zoneId);
    resyncBayPositionsSoon(slot.zoneId);
    await audit(
      req.user,
      hasHistory ? 'SLOT_ARCHIVED' : 'SLOT_DELETED',
      `${actorName(req.user)} ${hasHistory ? 'archived' : 'deleted'} slot ${slot.slotNumber} from ${slot.zone.name}.`,
      { entityType: 'slot', entityId: slotId }
    );

    res.json({ success: true, archived: Boolean(hasHistory), message: `Slot ${slot.slotNumber} removed.${hasHistory ? ' Its past bookings are kept.' : ''}` });
  } catch (err) {
    next(err);
  }
}

/**
 * Toggle maintenance for many slots. Slots with a car parked in them are skipped
 * and reported back; upcoming bookings on the others are moved to other bays.
 */
export async function bulkUpdateSlotStatus(req, res, next) {
  try {
    const { ids, status } = req.body;
    const slots = await prisma.slot.findMany({ where: { id: { in: ids } }, select: { id: true, slotNumber: true, zoneId: true, status: true } });

    const busy = await prisma.reservation.findMany({
      where: { slotId: { in: ids }, status: { in: status === 'maintenance' ? ['occupied', 'overstay'] : ACTIVE_RESERVATION_STATUSES } },
      select: { slotId: true },
    });
    const busyIds = new Set(busy.map((r) => r.slotId));

    // Only toggle maintenance on/off; reserved/occupied otherwise follow the bookings.
    // A bay whose driver hasn't arrived yet ("reserved") can still be closed: that booking is moved.
    const toggleable = status === 'maintenance' ? ['available', 'reserved', 'maintenance'] : ['maintenance'];
    const eligible = slots.filter((s) => !busyIds.has(s.id) && toggleable.includes(s.status));
    const skipped = slots.filter((s) => !eligible.includes(s)).map((s) => s.slotNumber);

    if (eligible.length) {
      await prisma.slot.updateMany({ where: { id: { in: eligible.map((s) => s.id) } }, data: { status } });
      for (const s of eligible) {
        // Leaving maintenance: the bay picks up any booking already in progress.
        const finalStatus = status === 'available' ? (await prisma.$transaction((tx) => syncSlotStatus(tx, s.id))).status : status;
        emitSlotUpdate(s.id, finalStatus, s.zoneId);
      }
      await audit(
        req.user,
        'SLOTS_BULK_UPDATED',
        `${actorName(req.user)} set ${eligible.length} slot(s) to ${status}: ${eligible.map((s) => s.slotNumber).join(', ')}.`,
        { entityType: 'slot' }
      );
    }
    const relocation =
      status === 'maintenance' ? await relocateFromSlots(eligible.filter((s) => s.status !== 'maintenance'), req.user) : null;

    res.json({
      success: true,
      updated: eligible.length,
      skipped,
      relocation,
      message:
        `${eligible.length} slot${eligible.length === 1 ? '' : 's'} set to ${status}.` +
        (skipped.length ? ` Skipped ${skipped.length} in use: ${skipped.slice(0, 8).join(', ')}${skipped.length > 8 ? '…' : ''}.` : '') +
        relocationNote(relocation || {}),
    });
  } catch (err) {
    next(err);
  }
}
