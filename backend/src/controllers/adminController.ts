import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import prisma from '../prisma.js';

export const updateUserStatusSchema = z.object({
  status: z.enum(['active', 'suspended']),
});

export async function getDashboard(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    // 1. Slot counts
    const [totalSlots, availableSlots, occupiedSlots, reservedSlots, maintenanceSlots] = await Promise.all([
      prisma.slot.count(),
      prisma.slot.count({ where: { status: 'available' } }),
      prisma.slot.count({ where: { status: 'occupied' } }),
      prisma.slot.count({ where: { status: 'reserved' } }),
      prisma.slot.count({ where: { status: 'maintenance' } }),
    ]);

    // 2. Pending vehicle verification count
    const pendingVehiclesCount = await prisma.vehicle.count({
      where: { verificationStatus: 'pending' },
    });

    // 3. Expired reservations today
    const expiredTodayCount = await prisma.reservation.count({
      where: {
        status: 'expired',
        updatedAt: { gte: todayStart },
      },
    });

    // 4. Total reservations today, this week, this month
    const [dailyParkings, weeklyParkings, monthlyParkings] = await Promise.all([
      prisma.reservation.count({ where: { startTime: { gte: todayStart } } }),
      prisma.reservation.count({ where: { startTime: { gte: weekStart } } }),
      prisma.reservation.count({ where: { startTime: { gte: monthStart } } }),
    ]);

    // 5. Zone breakdown with capacity & occupied counts
    const zones = await prisma.zone.findMany({
      include: {
        slots: {
          select: { status: true },
        },
      },
    });

    const zoneStats = zones.map((z) => ({
      id: z.id,
      name: z.name,
      location: z.location,
      capacity: z.capacity,
      totalSlots: z.slots.length,
      occupiedSlots: z.slots.filter((s) => s.status === 'occupied').length,
      reservedSlots: z.slots.filter((s) => s.status === 'reserved').length,
      availableSlots: z.slots.filter((s) => s.status === 'available').length,
    }));

    // 6. Recent activity (last 10 reservations and audit logs)
    const recentReservations = await prisma.reservation.findMany({
      take: 6,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { fullName: true, memberType: true } },
        vehicle: { select: { plateNumber: true, model: true } },
        slot: { select: { slotNumber: true, zone: { select: { name: true } } } },
      },
    });

    const recentAuditLogs = await prisma.auditLog.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { fullName: true } },
      },
    });

    res.json({
      success: true,
      kpis: {
        totalSlots,
        availableSlots,
        occupiedSlots,
        reservedSlots,
        maintenanceSlots,
        pendingVehiclesCount,
        expiredTodayCount,
      },
      reports: {
        dailyParkings,
        weeklyParkings,
        monthlyParkings,
      },
      zones: zoneStats,
      recentActivity: {
        reservations: recentReservations,
        auditLogs: recentAuditLogs,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getUsersAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { role, memberType, status, search } = req.query as any;

    const where: any = {};
    if (role && role !== 'all') where.role = role;
    if (memberType && memberType !== 'all') where.memberType = memberType;
    if (status && status !== 'all') where.status = status;
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { idNumber: { contains: search, mode: 'insensitive' } },
        { college: { contains: search, mode: 'insensitive' } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        memberType: true,
        idNumber: true,
        college: true,
        phone: true,
        status: true,
        createdAt: true,
        _count: {
          select: {
            vehicles: true,
            reservations: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, count: users.length, users });
  } catch (err) {
    next(err);
  }
}

export async function updateUserStatusAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const targetUserId = parseInt(String(req.params.id), 10);
    const { status } = req.body;
    const adminId = req.user!.id;

    if (targetUserId === adminId) {
      res.status(400).json({ success: false, message: 'You cannot change your own administrator status.' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: { status },
      select: { id: true, fullName: true, email: true, status: true },
    });

    await prisma.auditLog.create({
      data: {
        action: `USER_${status.toUpperCase()}`,
        details: `Administrator ${req.user!.fullName} marked user ${user.fullName} (${user.email}) as ${status}.`,
        performedBy: adminId,
      },
    });

    res.json({
      success: true,
      message: `User ${user.fullName} status updated to ${status}.`,
      user: updated,
    });
  } catch (err) {
    next(err);
  }
}
