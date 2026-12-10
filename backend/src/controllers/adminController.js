import { z } from 'zod';
import prisma from '../prisma.js';
import { parsePositiveIntId } from '../middleware/validate.js';

export const updateUserStatusSchema = z.object({
  status: z.enum(['active', 'suspended']),
});

export const updateUserRoleSchema = z.object({
  role: z.enum(['user', 'staff', 'admin']),
  zoneId: z.number().int().positive().nullable().optional(),
});

export async function getDashboard(_req, res, next) {
  try {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [totalSlots, availableSlots, occupiedSlots, reservedSlots, maintenanceSlots] = await Promise.all([
      prisma.slot.count(),
      prisma.slot.count({ where: { status: 'available' } }),
      prisma.slot.count({ where: { status: 'occupied' } }),
      prisma.slot.count({ where: { status: 'reserved' } }),
      prisma.slot.count({ where: { status: 'maintenance' } }),
    ]);

    const pendingVehiclesCount = await prisma.vehicle.count({
      where: { verificationStatus: 'pending' },
    });

    const expiredTodayCount = await prisma.reservation.count({
      where: {
        status: 'expired',
        updatedAt: { gte: todayStart },
      },
    });

    const [dailyParkings, weeklyParkings, monthlyParkings] = await Promise.all([
      prisma.reservation.count({ where: { startTime: { gte: todayStart } } }),
      prisma.reservation.count({ where: { startTime: { gte: weekStart } } }),
      prisma.reservation.count({ where: { startTime: { gte: monthStart } } }),
    ]);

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

    const [staffUsers, totalUsers, waitingPreBookings] = await Promise.all([
      prisma.user.findMany({
        where: { role: 'staff' },
        select: {
          id: true,
          fullName: true,
          email: true,
          status: true,
          assignedZone: { select: { id: true, name: true } },
        },
        orderBy: { fullName: 'asc' },
      }),
      prisma.user.count(),
      prisma.preBooking.count({ where: { status: 'waiting' } }),
    ]);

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
        staffCount: staffUsers.length,
        totalUsers,
        waitingPreBookings,
      },
      reports: {
        dailyParkings,
        weeklyParkings,
        monthlyParkings,
      },
      zones: zoneStats,
      staff: staffUsers,
      recentActivity: {
        reservations: recentReservations,
        auditLogs: recentAuditLogs,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getUsersAdmin(req, res, next) {
  try {
    const { role, memberType, status, search } = req.query;

    const where = {};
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
        firstName: true,
        lastName: true,
        middleInitial: true,
        suffix: true,
        email: true,
        role: true,
        memberType: true,
        idNumber: true,
        college: true,
        phone: true,
        status: true,
        createdAt: true,
        assignedZone: { select: { id: true, name: true } },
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

export async function updateUserStatusAdmin(req, res, next) {
  try {
    const targetUserId = parsePositiveIntId(req.params.id);
    if (!targetUserId) {
      res.status(400).json({ success: false, message: 'Invalid user ID.' });
      return;
    }
    const { status } = req.body;
    const adminId = req.user.id;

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
        details: `Administrator ${req.user.fullName} marked user ${user.fullName} (${user.email}) as ${status}.`,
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

export async function updateUserRoleAdmin(req, res, next) {
  try {
    const targetUserId = parsePositiveIntId(req.params.id);
    if (!targetUserId) {
      res.status(400).json({ success: false, message: 'Invalid user ID.' });
      return;
    }

    if (targetUserId === req.user.id) {
      res.status(400).json({ success: false, message: 'You cannot change your own role.' });
      return;
    }

    const { role, zoneId } = req.body;

    const user = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    let assignedZoneId = null;
    if (role === 'staff' || (role === 'admin' && zoneId)) {
      if (role === 'staff' && !zoneId) {
        res.status(400).json({
          success: false,
          message: 'Staff accounts must be assigned to a parking zone.',
        });
        return;
      }
      const zone = await prisma.zone.findUnique({ where: { id: zoneId } });
      if (!zone) {
        res.status(404).json({ success: false, message: 'Selected parking zone not found.' });
        return;
      }
      assignedZoneId = zone.id;
    }

    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: { role, memberType: role, assignedZoneId },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        memberType: true,
        assignedZone: { select: { id: true, name: true } },
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'USER_ROLE_UPDATED',
        details: `Administrator ${req.user.fullName} changed ${user.fullName} (${user.email}) role from ${user.role} to ${role}${
          updated.assignedZone ? ` (zone: ${updated.assignedZone.name})` : ''
        }.`,
        performedBy: req.user.id,
      },
    });

    res.json({
      success: true,
      message: `${user.fullName} is now ${
        role === 'staff' && updated.assignedZone
          ? `staff for ${updated.assignedZone.name}`
          : role === 'admin'
          ? 'an administrator'
          : 'a regular user'
      }.`,
      user: updated,
    });
  } catch (err) {
    next(err);
  }
}
