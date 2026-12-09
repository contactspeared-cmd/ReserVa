import { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import prisma from '../prisma.js';
import { BUSINESS_RULES } from '../config/constants.js';
import { uploadsDir } from '../middleware/uploadMiddleware.js';
import { parsePositiveIntId } from '../middleware/validate.js';

function unlinkUploadFile(filename: string | null | undefined): void {
  if (!filename) return;
  const safeName = path.basename(filename);
  const filePath = path.join(uploadsDir, safeName);
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Ignore cleanup errors for missing/locked files
  }
}

export const addVehicleSchema = z.object({
  plateNumber: z.string().min(3, 'Plate number must be at least 3 characters').transform((v) => v.toUpperCase().trim()),
  type: z.enum(['car', 'motorcycle']),
  make: z.string().optional(),
  model: z.string().optional(),
  color: z.string().optional(),
});

export const updateVehicleSchema = z.object({
  make: z.string().optional(),
  model: z.string().optional(),
  color: z.string().optional(),
});

export const verifyVehicleSchema = z.object({
  action: z.enum(['approve', 'reject']),
  rejectionReason: z.string().optional(),
});

export async function getMyVehicles(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const vehicles = await prisma.vehicle.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, count: vehicles.length, vehicles });
  } catch (err) {
    next(err);
  }
}

export async function addVehicle(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const { plateNumber, type, make, model, color } = req.body;

    
    const existingCount = await prisma.vehicle.count({ where: { userId } });
    if (existingCount >= BUSINESS_RULES.MAX_VEHICLES_PER_USER) {
      unlinkUploadFile(req.file?.filename);
      res.status(400).json({
        success: false,
        message: `Vehicle limit reached. You can register at most ${BUSINESS_RULES.MAX_VEHICLES_PER_USER} vehicles.`,
      });
      return;
    }

    
    const existingPlate = await prisma.vehicle.findUnique({
      where: { plateNumber },
    });
    if (existingPlate) {
      unlinkUploadFile(req.file?.filename);
      res.status(409).json({
        success: false,
        message: `A vehicle with plate number "${plateNumber}" is already registered.`,
      });
      return;
    }

    const orCrDocument = req.file ? req.file.filename : null;

    const vehicle = await prisma.vehicle.create({
      data: {
        userId,
        plateNumber,
        type,
        make: make || null,
        model: model || null,
        color: color || null,
        orCrDocument,
        verificationStatus: 'pending',
      },
    });

    res.status(201).json({
      success: true,
      message: 'Vehicle registered successfully and submitted for admin verification.',
      vehicle,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateVehicle(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const vehicleId = parsePositiveIntId(req.params.id);
    if (!vehicleId) {
      unlinkUploadFile(req.file?.filename);
      res.status(400).json({ success: false, message: 'Invalid vehicle ID.' });
      return;
    }
    const { make, model, color } = req.body;

    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, userId },
    });

    if (!vehicle) {
      unlinkUploadFile(req.file?.filename);
      res.status(404).json({ success: false, message: 'Vehicle not found or unauthorized.' });
      return;
    }

    const updated = await prisma.vehicle.update({
      where: { id: vehicleId },
      data: {
        ...(make !== undefined && { make }),
        ...(model !== undefined && { model }),
        ...(color !== undefined && { color }),
        ...(req.file && { orCrDocument: req.file.filename }),
      },
    });

    if (req.file && vehicle.orCrDocument && vehicle.orCrDocument !== req.file.filename) {
      unlinkUploadFile(vehicle.orCrDocument);
    }

    res.json({
      success: true,
      message: 'Vehicle information updated.',
      vehicle: updated,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteVehicle(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const vehicleId = parsePositiveIntId(req.params.id);
    if (!vehicleId) {
      res.status(400).json({ success: false, message: 'Invalid vehicle ID.' });
      return;
    }

    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, userId },
    });

    if (!vehicle) {
      res.status(404).json({ success: false, message: 'Vehicle not found or unauthorized.' });
      return;
    }

    
    const activeRes = await prisma.reservation.findFirst({
      where: {
        vehicleId,
        status: { in: ['reserved', 'occupied'] },
      },
    });

    if (activeRes) {
      res.status(400).json({
        success: false,
        message: 'Cannot delete vehicle while it has an active parking reservation.',
      });
      return;
    }

    await prisma.vehicle.delete({ where: { id: vehicleId } });
    unlinkUploadFile(vehicle.orCrDocument);

    res.json({ success: true, message: 'Vehicle removed from your account.' });
  } catch (err) {
    next(err);
  }
}

export async function getVehicleDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const vehicleId = parsePositiveIntId(req.params.id);
    if (!vehicleId) {
      res.status(400).json({ success: false, message: 'Invalid vehicle ID.' });
      return;
    }

    const vehicle = await prisma.vehicle.findUnique({
      where: { id: vehicleId },
      select: { id: true, userId: true, orCrDocument: true },
    });

    if (!vehicle) {
      res.status(404).json({ success: false, message: 'Vehicle not found.' });
      return;
    }

    if (vehicle.userId !== req.user!.id && req.user!.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Access denied to this vehicle document.' });
      return;
    }

    if (!vehicle.orCrDocument) {
      res.status(404).json({ success: false, message: 'No OR/CR document uploaded for this vehicle.' });
      return;
    }

    const safeName = path.basename(vehicle.orCrDocument);
    const filePath = path.join(uploadsDir, safeName);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ success: false, message: 'Document file not found on server.' });
      return;
    }

    res.sendFile(filePath);
  } catch (err) {
    next(err);
  }
}


export async function getVehiclesAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const status = req.query.status as string | undefined;
    const search = req.query.search as string | undefined;

    const whereClause: any = {};
    if (status && ['pending', 'verified', 'rejected'].includes(status)) {
      whereClause.verificationStatus = status;
    }
    if (search) {
      whereClause.OR = [
        { plateNumber: { contains: search, mode: 'insensitive' } },
        { model: { contains: search, mode: 'insensitive' } },
        { user: { fullName: { contains: search, mode: 'insensitive' } } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const vehicles = await prisma.vehicle.findMany({
      where: whereClause,
      include: {
        user: {
          select: { id: true, fullName: true, email: true, memberType: true, phone: true, college: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, count: vehicles.length, vehicles });
  } catch (err) {
    next(err);
  }
}

export async function verifyVehicle(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const vehicleId = parsePositiveIntId(req.params.id);
    if (!vehicleId) {
      res.status(400).json({ success: false, message: 'Invalid vehicle ID.' });
      return;
    }
    const { action, rejectionReason } = req.body;
    const adminId = req.user!.id;

    const vehicle = await prisma.vehicle.findUnique({
      where: { id: vehicleId },
      include: { user: true },
    });

    if (!vehicle) {
      res.status(404).json({ success: false, message: 'Vehicle not found.' });
      return;
    }

    const newStatus = action === 'approve' ? 'verified' : 'rejected';
    const reason = action === 'reject' ? rejectionReason || 'Document unreadable or invalid' : null;

    const updated = await prisma.vehicle.update({
      where: { id: vehicleId },
      data: {
        verificationStatus: newStatus,
        rejectionReason: reason,
      },
    });

    
    await prisma.auditLog.create({
      data: {
        action: `VEHICLE_${action.toUpperCase()}`,
        details: `Admin ${req.user!.fullName} ${action}d vehicle ${vehicle.plateNumber} for user ${vehicle.user.fullName}.${
          reason ? ` Reason: ${reason}` : ''
        }`,
        performedBy: adminId,
      },
    });

    res.json({
      success: true,
      message: `Vehicle ${vehicle.plateNumber} has been ${newStatus}.`,
      vehicle: updated,
    });
  } catch (err) {
    next(err);
  }
}
