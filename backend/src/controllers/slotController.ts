import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';
import { emitSlotUpdate } from '../services/socketService.js';
import { parsePositiveIntId } from '../middleware/validate.js';

export const querySlotsSchema = z.object({
  q: z.string().optional(),
  zoneId: z.coerce.number().optional(),
  vehicleType: z.enum(['car', 'motorcycle', 'pwd', 'all']).optional(),
  status: z.enum(['available', 'reserved', 'occupied', 'maintenance', 'all']).optional(),
  date: z.string().optional(), 
  startTime: z.string().optional(), 
  endTime: z.string().optional(), 
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().default(30),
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

export const updateSlotSchema = z.object({
  vehicleType: z.enum(['car', 'motorcycle', 'pwd']).optional(),
  status: z.enum(['available', 'reserved', 'occupied', 'maintenance']).optional(),
  layoutRow: z.number().int().optional(),
  layoutCol: z.number().int().optional(),
});

export async function getSlots(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { q, zoneId, vehicleType, status, date, startTime, endTime, page, limit } = req.query as any;

    const where: any = {};

    if (zoneId) where.zoneId = zoneId;
    if (vehicleType && vehicleType !== 'all') where.vehicleType = vehicleType;
    if (status && status !== 'all') where.status = status;
    if (q) {
      where.slotNumber = { contains: q, mode: 'insensitive' };
    }

    
    let unavailableSlotIds: number[] = [];
    if (date && startTime && endTime) {
      const windowStart = new Date(`${date}T${startTime}:00`);
      const windowEnd = new Date(`${date}T${endTime}:00`);

      const conflictingReservations = await prisma.reservation.findMany({
        where: {
          status: { in: ['reserved', 'occupied'] },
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

export async function getSlotsAvailability(_req: Request, res: Response, next: NextFunction): Promise<void> {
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
          select: { status: true },
        },
      },
    });

    const zoneBreakdown = zones.map((z) => {
      const zTotal = z.slots.length;
      const zAvailable = z.slots.filter((s) => s.status === 'available').length;
      const zOccupied = z.slots.filter((s) => s.status === 'occupied').length;
      const zReserved = z.slots.filter((s) => s.status === 'reserved').length;
      return {
        zoneId: z.id,
        name: z.name,
        total: zTotal,
        available: zAvailable,
        occupied: zOccupied,
        reserved: zReserved,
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

export async function createSlot(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { zoneId, slotNumber, vehicleType, status, layoutRow, layoutCol } = req.body;

    const existing = await prisma.slot.findUnique({
      where: { zoneId_slotNumber: { zoneId, slotNumber } },
    });
    if (existing) {
      res.status(409).json({ success: false, message: `Slot ${slotNumber} already exists in this zone.` });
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

    res.status(201).json({ success: true, message: 'Slot created successfully.', slot });
  } catch (err) {
    next(err);
  }
}

export async function bulkCreateSlots(req: Request, res: Response, next: NextFunction): Promise<void> {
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

    const result = await prisma.slot.createMany({
      data: slotsToInsert,
      skipDuplicates: true,
    });

    res.status(201).json({
      success: true,
      message: `Bulk created ${result.count} slots for zone ${zoneId}.`,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateSlot(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const slotId = parsePositiveIntId(req.params.id);
    if (!slotId) {
      res.status(400).json({ success: false, message: 'Invalid slot ID.' });
      return;
    }
    const { vehicleType, status, layoutRow, layoutCol } = req.body;

    const slot = await prisma.slot.findUnique({ where: { id: slotId } });
    if (!slot) {
      res.status(404).json({ success: false, message: 'Slot not found.' });
      return;
    }

    const updated = await prisma.slot.update({
      where: { id: slotId },
      data: {
        ...(vehicleType && { vehicleType }),
        ...(status && { status }),
        ...(layoutRow !== undefined && { layoutRow }),
        ...(layoutCol !== undefined && { layoutCol }),
      },
    });

    if (status) {
      emitSlotUpdate(updated.id, updated.status, updated.zoneId);
    }

    res.json({ success: true, message: 'Slot updated successfully.', slot: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteSlot(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const slotId = parsePositiveIntId(req.params.id);
    if (!slotId) {
      res.status(400).json({ success: false, message: 'Invalid slot ID.' });
      return;
    }

    
    const activeRes = await prisma.reservation.findFirst({
      where: {
        slotId,
        status: { in: ['reserved', 'occupied'] },
      },
    });

    if (activeRes) {
      res.status(400).json({
        success: false,
        message: 'Cannot delete slot: it has active or upcoming reservations.',
      });
      return;
    }

    await prisma.slot.delete({ where: { id: slotId } });

    res.json({ success: true, message: 'Slot deleted successfully.' });
  } catch (err) {
    next(err);
  }
}
