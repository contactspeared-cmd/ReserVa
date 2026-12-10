import { z } from 'zod';
import prisma from '../prisma.js';
import { ACTIVE_RESERVATION_STATUSES } from '../config/constants.js';
import { parsePositiveIntId } from '../middleware/validate.js';
import { audit, actorName } from '../services/auditService.js';
import { emitSlotUpdate } from '../services/socketService.js';
import { countSlots } from '../utils/slotStats.js';
import { relocateForZoneChange, relocationNote } from '../services/relocationService.js';
import { resyncBayPositionsSoon } from '../services/bayLayoutService.js';
import { operatingHoursSchema } from '../utils/operatingHours.js';

const zoneFields = {
  name: z.string().trim().min(2, 'Zone name is required').max(80),
  location: z.string().trim().min(2, 'Location is required').max(200),
  capacity: z.number().int().positive('Capacity must be positive'),
  allowedVehicleType: z.enum(['car', 'motorcycle', 'mixed']),
  operatingHours: operatingHoursSchema,
  status: z.enum(['open', 'closed']),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  gridRows: z.number().int().min(1).max(100),
  gridCols: z.number().int().min(1).max(100),
};

export const createZoneSchema = z.object({
  name: zoneFields.name,
  location: zoneFields.location,
  capacity: zoneFields.capacity,
  allowedVehicleType: zoneFields.allowedVehicleType.default('mixed'),
  operatingHours: zoneFields.operatingHours.default('05:30 - 21:00'),
  status: zoneFields.status.default('open'),
  latitude: zoneFields.latitude.optional(),
  longitude: zoneFields.longitude.optional(),
  gridRows: zoneFields.gridRows.optional(),
  gridCols: zoneFields.gridCols.optional(),
});

export const updateZoneSchema = z.object(
  Object.fromEntries(Object.entries(zoneFields).map(([k, v]) => [k, v.optional()]))
);

function withStats(zone) {
  const { slots = [], ...rest } = zone;
  const stats = countSlots(slots);
  return {
    ...rest,
    totalSlots: stats.total,
    availableSlots: stats.available,
    occupiedSlots: stats.occupied,
    reservedSlots: stats.reserved,
    maintenanceSlots: stats.maintenance,
  };
}

export async function getZones(_req, res, next) {
  try {
    const zones = await prisma.zone.findMany({
      include: { slots: { where: { archivedAt: null }, select: { status: true, vehicleType: true } } },
      orderBy: { id: 'asc' },
    });

    res.json({ success: true, zones: zones.map(withStats) });
  } catch (err) {
    next(err);
  }
}

export async function getZoneById(req, res, next) {
  try {
    const zoneId = parsePositiveIntId(req.params.id);
    if (!zoneId) {
      res.status(400).json({ success: false, message: 'Invalid zone ID.' });
      return;
    }

    const zone = await prisma.zone.findFirst({
      where: { id: zoneId },
      include: { slots: { where: { archivedAt: null }, orderBy: { slotNumber: 'asc' } } },
    });

    if (!zone) {
      res.status(404).json({ success: false, message: 'Parking zone not found.' });
      return;
    }

    res.json({ success: true, zone: { ...withStats({ ...zone }), slots: zone.slots } });
  } catch (err) {
    next(err);
  }
}

export async function createZone(req, res, next) {
  try {
    const zone = await prisma.zone.create({ data: req.body });

    await audit(req.user, 'ZONE_CREATED', `${actorName(req.user)} created zone ${zone.name} (${zone.location}).`, {
      entityType: 'zone',
      entityId: zone.id,
    });

    res.status(201).json({ success: true, message: 'Zone created successfully.', zone });
  } catch (err) {
    next(err);
  }
}

export async function updateZone(req, res, next) {
  try {
    const zoneId = parsePositiveIntId(req.params.id);
    if (!zoneId) {
      res.status(400).json({ success: false, message: 'Invalid zone ID.' });
      return;
    }

    const existing = await prisma.zone.findFirst({ where: { id: zoneId } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Zone not found.' });
      return;
    }

    const updated = await prisma.zone.update({ where: { id: zoneId }, data: req.body });

    const changes = Object.keys(req.body)
      .filter((k) => String(existing[k]) !== String(updated[k]))
      .map((k) => `${k}: ${existing[k]} → ${updated[k]}`);
    if (changes.length) {
      await audit(req.user, 'ZONE_UPDATED', `${actorName(req.user)} updated zone ${updated.name} (${changes.join('; ')}).`, {
        entityType: 'zone',
        entityId: zoneId,
      });
    }
    if (existing.status !== updated.status) emitSlotUpdate(null, `zone_${updated.status}`, zoneId);

    // Bookings the change made impossible are moved to another bay (or cancelled with notice).
    const relocation = await relocateForZoneChange(existing, updated, req.user);
    if (existing.name !== updated.name || existing.latitude !== updated.latitude || existing.longitude !== updated.longitude) {
      resyncBayPositionsSoon(zoneId);
    }

    res.json({ success: true, message: `Zone updated successfully.${relocationNote(relocation)}`, zone: updated, relocation });
  } catch (err) {
    next(err);
  }
}

export async function deleteZone(req, res, next) {
  try {
    const zoneId = parsePositiveIntId(req.params.id);
    if (!zoneId) {
      res.status(400).json({ success: false, message: 'Invalid zone ID.' });
      return;
    }

    const zone = await prisma.zone.findFirst({ where: { id: zoneId } });
    if (!zone) {
      res.status(404).json({ success: false, message: 'Zone not found.' });
      return;
    }

    const activeRes = await prisma.reservation.findFirst({
      where: {
        slot: { zoneId },
        status: { in: ACTIVE_RESERVATION_STATUSES },
      },
    });

    if (activeRes) {
      res.status(409).json({
        success: false,
        message: 'Cannot delete parking zone: there are currently active or upcoming reservations in this zone.',
      });
      return;
    }

    // Keep booking history: zones that were ever booked are archived, not erased.
    const hasHistory = await prisma.reservation.count({ where: { slot: { zoneId } } });
    if (hasHistory) {
      const now = new Date();
      await prisma.$transaction([
        prisma.slot.updateMany({ where: { zoneId }, data: { archivedAt: now } }),
        prisma.zone.update({ where: { id: zoneId }, data: { archivedAt: now, status: 'closed' } }),
        prisma.user.updateMany({ where: { assignedZoneId: zoneId }, data: { assignedZoneId: null } }),
        prisma.zone.update({ where: { id: zoneId }, data: { zoneStaff: { set: [] } } }),
        prisma.preBooking.updateMany({ where: { zoneId, status: { in: ['waiting', 'notified'] } }, data: { status: 'cancelled' } }),
      ]);
    } else {
      await prisma.zone.delete({ where: { id: zoneId } });
    }
    emitSlotUpdate(null, 'zone_deleted', zoneId);

    await audit(
      req.user,
      hasHistory ? 'ZONE_ARCHIVED' : 'ZONE_DELETED',
      `${actorName(req.user)} ${hasHistory ? 'archived' : 'deleted'} zone ${zone.name} and its slots.`,
      { entityType: 'zone', entityId: zoneId }
    );

    res.json({
      success: true,
      archived: Boolean(hasHistory),
      message: hasHistory
        ? `${zone.name} was removed. Its ${hasHistory} past booking${hasHistory === 1 ? '' : 's'} stay in reports and history.`
        : `${zone.name} and its slots were deleted.`,
    });
  } catch (err) {
    next(err);
  }
}
