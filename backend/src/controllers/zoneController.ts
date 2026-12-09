import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { parsePositiveIntId } from '../middleware/validate.js';

export const createZoneSchema = z.object({
  name: z.string().min(2, 'Zone name is required'),
  location: z.string().min(2, 'Location is required'),
  capacity: z.number().int().positive('Capacity must be positive'),
  allowedVehicleType: z.enum(['car', 'motorcycle', 'mixed']).default('mixed'),
  operatingHours: z.string().default('05:30 - 21:00'),
  status: z.enum(['open', 'closed']).default('open'),
});

export const updateZoneSchema = z.object({
  name: z.string().min(2).optional(),
  location: z.string().min(2).optional(),
  capacity: z.number().int().positive().optional(),
  allowedVehicleType: z.enum(['car', 'motorcycle', 'mixed']).optional(),
  operatingHours: z.string().optional(),
  status: z.enum(['open', 'closed']).optional(),
});

export async function getZones(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const zones = await prisma.zone.findMany({
      include: {
        _count: {
          select: { slots: true },
        },
      },
      orderBy: { id: 'asc' },
    });

    
    const zonesWithStats = await Promise.all(
      zones.map(async (zone) => {
        const availableSlots = await prisma.slot.count({
          where: { zoneId: zone.id, status: 'available' },
        });
        const occupiedSlots = await prisma.slot.count({
          where: { zoneId: zone.id, status: 'occupied' },
        });
        const reservedSlots = await prisma.slot.count({
          where: { zoneId: zone.id, status: 'reserved' },
        });
        const maintenanceSlots = await prisma.slot.count({
          where: { zoneId: zone.id, status: 'maintenance' },
        });

        return {
          ...zone,
          totalSlots: zone._count.slots,
          availableSlots,
          occupiedSlots,
          reservedSlots,
          maintenanceSlots,
        };
      })
    );

    res.json({ success: true, zones: zonesWithStats });
  } catch (err) {
    next(err);
  }
}

export async function getZoneById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const zoneId = parsePositiveIntId(req.params.id);
    if (!zoneId) {
      res.status(400).json({ success: false, message: 'Invalid zone ID.' });
      return;
    }

    const zone = await prisma.zone.findUnique({
      where: { id: zoneId },
      include: {
        slots: {
          orderBy: { slotNumber: 'asc' },
        },
      },
    });

    if (!zone) {
      res.status(404).json({ success: false, message: 'Parking zone not found.' });
      return;
    }

    const availableSlots = zone.slots.filter((s) => s.status === 'available').length;
    const occupiedSlots = zone.slots.filter((s) => s.status === 'occupied').length;
    const reservedSlots = zone.slots.filter((s) => s.status === 'reserved').length;

    res.json({
      success: true,
      zone: {
        ...zone,
        totalSlots: zone.slots.length,
        availableSlots,
        occupiedSlots,
        reservedSlots,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createZone(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, location, capacity, allowedVehicleType, operatingHours, status } = req.body;

    const zone = await prisma.zone.create({
      data: {
        name,
        location,
        capacity,
        allowedVehicleType,
        operatingHours,
        status,
      },
    });

    res.status(201).json({ success: true, message: 'Zone created successfully.', zone });
  } catch (err) {
    next(err);
  }
}

export async function updateZone(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const zoneId = parsePositiveIntId(req.params.id);
    if (!zoneId) {
      res.status(400).json({ success: false, message: 'Invalid zone ID.' });
      return;
    }
    const data = req.body;

    const existing = await prisma.zone.findUnique({ where: { id: zoneId } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Zone not found.' });
      return;
    }

    const updated = await prisma.zone.update({
      where: { id: zoneId },
      data,
    });

    res.json({ success: true, message: 'Zone updated successfully.', zone: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteZone(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const zoneId = parsePositiveIntId(req.params.id);
    if (!zoneId) {
      res.status(400).json({ success: false, message: 'Invalid zone ID.' });
      return;
    }

    
    const activeRes = await prisma.reservation.findFirst({
      where: {
        slot: { zoneId },
        status: { in: ['reserved', 'occupied'] },
      },
    });

    if (activeRes) {
      res.status(400).json({
        success: false,
        message: 'Cannot delete parking zone: there are currently active or upcoming reservations in this zone.',
      });
      return;
    }

    await prisma.zone.delete({ where: { id: zoneId } });

    res.json({ success: true, message: 'Parking zone and its slots deleted successfully.' });
  } catch (err) {
    next(err);
  }
}
