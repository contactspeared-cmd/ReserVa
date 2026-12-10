import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import prisma from '../prisma.js';
import { BUSINESS_RULES, ACTIVE_RESERVATION_STATUSES } from '../config/constants.js';
import { cancelUpcoming } from '../services/relocationService.js';
import { uploadsDir } from '../middleware/uploadMiddleware.js';
import { parsePositiveIntId } from '../middleware/validate.js';
import { audit, actorName } from '../services/auditService.js';
import { notifyUser } from '../services/notificationService.js';
import { emitToAdmins } from '../services/socketService.js';

function unlinkUploadFile(filename) {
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
  make: z.string().trim().max(50).optional(),
  model: z.string().trim().max(50).optional(),
  color: z.string().trim().max(30).optional(),
});

export const verifyVehicleSchema = z.object({
  action: z.enum(['approve', 'reject']),
  rejectionReason: z.string().trim().max(300).optional(),
});

export const bulkVerifySchema = z.object({
  ids: z.array(z.number().int().positive()).min(1).max(100),
  action: z.enum(['approve', 'reject']),
  rejectionReason: z.string().trim().max(300).optional(),
});

export const adminVehiclesQuerySchema = z.object({
  status: z.enum(['all', 'pending', 'verified', 'rejected']).default('all'),
  type: z.enum(['all', 'car', 'motorcycle']).default('all'),
  search: z.string().trim().max(100).default(''),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(200).default(25),
});

export async function getMyVehicles(req, res, next) {
  try {
    const userId = req.user.id;
    const vehicles = await prisma.vehicle.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, count: vehicles.length, vehicles });
  } catch (err) {
    next(err);
  }
}

export async function addVehicle(req, res, next) {
  try {
    const userId = req.user.id;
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

    emitToAdmins('vehicle:submitted', { id: vehicle.id, plateNumber: vehicle.plateNumber });

    res.status(201).json({
      success: true,
      message: 'Vehicle registered successfully and submitted for admin verification.',
      vehicle,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateVehicle(req, res, next) {
  try {
    const userId = req.user.id;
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

    // A rejected vehicle can only be fixed by uploading a new document; any new
    // document sends the vehicle back to the verification queue.
    if (vehicle.verificationStatus === 'rejected' && !req.file) {
      res.status(400).json({
        success: false,
        message: 'Upload a new OR/CR document to resubmit this vehicle for verification.',
      });
      return;
    }

    const resubmitted = Boolean(req.file);
    const updated = await prisma.vehicle.update({
      where: { id: vehicleId },
      data: {
        ...(make !== undefined && { make: make || null }),
        ...(model !== undefined && { model: model || null }),
        ...(color !== undefined && { color: color || null }),
        ...(resubmitted && {
          orCrDocument: req.file.filename,
          verificationStatus: 'pending',
          rejectionReason: null,
        }),
      },
    });

    if (req.file && vehicle.orCrDocument && vehicle.orCrDocument !== req.file.filename) {
      unlinkUploadFile(vehicle.orCrDocument);
    }

    if (resubmitted) {
      emitToAdmins('vehicle:submitted', { id: updated.id, plateNumber: updated.plateNumber });
    }

    res.json({
      success: true,
      message: resubmitted
        ? 'New document uploaded. Your vehicle is back in the verification queue.'
        : 'Vehicle information updated.',
      vehicle: updated,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteVehicle(req, res, next) {
  try {
    const userId = req.user.id;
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
        status: { in: ACTIVE_RESERVATION_STATUSES },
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

export async function getVehicleDocument(req, res, next) {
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

    if (vehicle.userId !== req.user.id && req.user.role !== 'admin') {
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

export async function getVehiclesAdmin(req, res, next) {
  try {
    const { status, type, search, page, pageSize } = req.query;

    const base = {};
    if (type !== 'all') base.type = type;
    if (search) {
      base.OR = [
        { plateNumber: { contains: search, mode: 'insensitive' } },
        { make: { contains: search, mode: 'insensitive' } },
        { model: { contains: search, mode: 'insensitive' } },
        { user: { fullName: { contains: search, mode: 'insensitive' } } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
      ];
    }
    const where = status === 'all' ? base : { ...base, verificationStatus: status };

    const [vehicles, total, grouped] = await Promise.all([
      prisma.vehicle.findMany({
        where,
        include: {
          user: {
            select: { id: true, fullName: true, email: true, memberType: true, phone: true, college: true },
          },
        },
        // Oldest pending first so the queue is worked in order; newest first otherwise.
        orderBy: { createdAt: status === 'pending' ? 'asc' : 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.vehicle.count({ where }),
      prisma.vehicle.groupBy({ by: ['verificationStatus'], where: base, _count: { _all: true } }),
    ]);

    const counts = { all: 0, pending: 0, verified: 0, rejected: 0 };
    for (const g of grouped) {
      counts[g.verificationStatus] = g._count._all;
      counts.all += g._count._all;
    }

    res.json({
      success: true,
      count: vehicles.length,
      vehicles,
      counts,
      pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyVehicle(req, res, next) {
  try {
    const vehicleId = parsePositiveIntId(req.params.id);
    if (!vehicleId) {
      res.status(400).json({ success: false, message: 'Invalid vehicle ID.' });
      return;
    }
    const { action, rejectionReason } = req.body;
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

    // A rejected vehicle may not park: its upcoming bookings are cancelled with the reason.
    const cancelled =
      newStatus === 'rejected' && vehicle.verificationStatus !== 'rejected'
        ? await cancelUpcoming({ vehicleId }, { actor: req.user, reason: `Vehicle ${vehicle.plateNumber} was not approved: ${reason}` })
        : 0;

    await audit(
      req.user,
      `VEHICLE_${action.toUpperCase()}`,
      `${actorName(req.user)} ${action === 'approve' ? 'approved' : 'rejected'} vehicle ${vehicle.plateNumber} for ${vehicle.user.fullName}.${
        reason ? ` Reason: ${reason}` : ''
      }`,
      { entityType: 'vehicle', entityId: vehicleId }
    );

    await notifyUser(vehicle.userId, {
      type: action === 'approve' ? 'vehicle_verified' : 'vehicle_rejected',
      title: action === 'approve' ? 'Vehicle verified' : 'Vehicle needs attention',
      message:
        action === 'approve'
          ? `${vehicle.plateNumber} is verified. You can now reserve parking with it.`
          : `${vehicle.plateNumber} was not approved: ${reason}. Upload a clearer OR/CR document to resubmit.`,
      data: { vehicleId },
    });

    res.json({
      success: true,
      message: `Vehicle ${vehicle.plateNumber} has been ${newStatus}.${cancelled ? ` ${cancelled} upcoming booking${cancelled === 1 ? ' was' : 's were'} cancelled.` : ''}`,
      vehicle: updated,
    });
  } catch (err) {
    next(err);
  }
}

/** Approve or reject several vehicles at once (each is audited and its owner notified). */
export async function bulkVerifyVehicles(req, res, next) {
  try {
    const { ids, action, rejectionReason } = req.body;
    if (action === 'reject' && !rejectionReason) {
      res.status(400).json({ success: false, message: 'Give a reason when rejecting vehicles.' });
      return;
    }
    const newStatus = action === 'approve' ? 'verified' : 'rejected';
    const vehicles = await prisma.vehicle.findMany({ where: { id: { in: ids } }, include: { user: true } });

    for (const vehicle of vehicles) {
      await prisma.vehicle.update({
        where: { id: vehicle.id },
        data: { verificationStatus: newStatus, rejectionReason: action === 'reject' ? rejectionReason : null },
      });
      if (newStatus === 'rejected' && vehicle.verificationStatus !== 'rejected') {
        await cancelUpcoming({ vehicleId: vehicle.id }, { actor: req.user, reason: `Vehicle ${vehicle.plateNumber} was not approved: ${rejectionReason}` });
      }
      await audit(
        req.user,
        `VEHICLE_${action.toUpperCase()}`,
        `${actorName(req.user)} ${action === 'approve' ? 'approved' : 'rejected'} vehicle ${vehicle.plateNumber} for ${vehicle.user.fullName} (bulk).${
          action === 'reject' ? ` Reason: ${rejectionReason}` : ''
        }`,
        { entityType: 'vehicle', entityId: vehicle.id }
      );
      await notifyUser(vehicle.userId, {
        type: action === 'approve' ? 'vehicle_verified' : 'vehicle_rejected',
        title: action === 'approve' ? 'Vehicle verified' : 'Vehicle needs attention',
        message:
          action === 'approve'
            ? `${vehicle.plateNumber} is verified. You can now reserve parking with it.`
            : `${vehicle.plateNumber} was not approved: ${rejectionReason}. Upload a clearer OR/CR document to resubmit.`,
        data: { vehicleId: vehicle.id },
      });
    }

    res.json({
      success: true,
      updated: vehicles.length,
      message: `${vehicles.length} vehicle${vehicles.length === 1 ? '' : 's'} ${action === 'approve' ? 'approved' : 'rejected'}.`,
    });
  } catch (err) {
    next(err);
  }
}
