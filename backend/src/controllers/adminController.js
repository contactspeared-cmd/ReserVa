import { z } from 'zod';
import prisma from '../prisma.js';
import { ACTIVE_RESERVATION_STATUSES, BUSINESS_RULES } from '../config/constants.js';
import { withZones, zonesData, zonesOf, zonesSelect } from '../utils/staffZones.js';
import { HttpError } from '../utils/httpError.js';
import { permitDay, permitEnd } from '../utils/permit.js';
import { minutesLabel } from '../utils/time.js';
import { refreshUserSockets } from '../services/socketService.js';
import { cancelUpcoming } from '../services/relocationService.js';
import { parsePositiveIntId } from '../middleware/validate.js';
import { audit, actorName } from '../services/auditService.js';
import { notifyUser } from '../services/notificationService.js';
import { countSlots } from '../utils/slotStats.js';
import { manilaDayRange, manilaMonthStart } from '../utils/time.js';

export const usersQuerySchema = z.object({
  role: z.enum(['all', 'user', 'staff', 'admin']).optional(),
  memberType: z.string().trim().max(30).optional(),
  status: z.enum(['all', 'active', 'suspended']).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(200).default(25),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(['active', 'suspended']),
  reason: z.string().trim().max(200).optional(),
});

export const updateUserRoleSchema = z.object({
  role: z.enum(['user', 'staff', 'admin']),
  zoneIds: z.array(z.number().int().positive()).max(50).default([]),
});

export async function getDashboard(_req, res, next) {
  try {
    const now = new Date();
    const { start: todayStart } = manilaDayRange();
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = manilaMonthStart(now);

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

    const [expiredTodayCount, noShowsToday, activeReservations] = await Promise.all([
      prisma.reservation.count({ where: { status: 'expired', updatedAt: { gte: todayStart } } }),
      prisma.reservation.count({ where: { status: 'no_show', updatedAt: { gte: todayStart } } }),
      prisma.reservation.count({ where: { status: { in: ACTIVE_RESERVATION_STATUSES } } }),
    ]);

    const [dailyParkings, weeklyParkings, monthlyParkings] = await Promise.all([
      prisma.reservation.count({ where: { startTime: { gte: todayStart } } }),
      prisma.reservation.count({ where: { startTime: { gte: weekStart } } }),
      prisma.reservation.count({ where: { startTime: { gte: monthStart } } }),
    ]);

    const zones = await prisma.zone.findMany({
      include: {
        slots: {
          where: { archivedAt: null },
          select: { status: true },
        },
      },
    });

    const zoneStats = zones.map((z) => {
      const stats = countSlots(z.slots);
      return {
        id: z.id,
        name: z.name,
        location: z.location,
        capacity: z.capacity,
        status: z.status,
        totalSlots: stats.total,
        occupiedSlots: stats.occupied,
        reservedSlots: stats.reserved,
        availableSlots: stats.available,
        maintenanceSlots: stats.maintenance,
      };
    });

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
          ...zonesSelect,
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
        noShowsToday,
        activeReservations,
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
      staff: staffUsers.map(withZones),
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

    const { page, pageSize } = req.query;
    const [users, total, roleCounts] = await Promise.all([prisma.user.findMany({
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
        isFaculty: true,
        permitUntil: true,
        createdAt: true,
        ...zonesSelect,
        _count: {
          select: {
            vehicles: true,
            reservations: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.user.count({ where }),
    prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
    ]);

    const counts = { all: 0, user: 0, staff: 0, admin: 0 };
    for (const g of roleCounts) {
      counts[g.role] = g._count._all;
      counts.all += g._count._all;
    }

    res.json({
      success: true,
      count: users.length,
      users: users.map(withZones),
      counts,
      pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    });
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
    const { status, reason } = req.body;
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

    if (status === 'suspended' && user.role === 'admin') {
      const otherActiveAdmins = await prisma.user.count({
        where: { role: 'admin', status: 'active', id: { not: targetUserId } },
      });
      if (otherActiveAdmins === 0) {
        res.status(409).json({
          success: false,
          message: 'This is the last active administrator and cannot be suspended.',
        });
        return;
      }
    }

    const suspendedReason = status === 'suspended' ? reason?.trim() || 'Suspended by the campus parking office.' : null;

    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: { status, suspendedReason },
      select: { id: true, fullName: true, email: true, status: true, suspendedReason: true },
    });
    refreshUserSockets(targetUserId);

    let cancelled = 0;
    if (status === 'suspended' && user.status !== 'suspended') {
      // A suspended driver can't sign in to check in, so their upcoming bookings would
      // silently turn into no-shows: cancel them now and free the bays.
      cancelled = await cancelUpcoming({ userId: targetUserId }, { actor: req.user, reason: `Account suspended: ${suspendedReason}` });
    }

    if (status === 'suspended') {
      await notifyUser(targetUserId, {
        type: 'account_suspended',
        title: 'Your account was suspended',
        message: suspendedReason,
      }).catch((err) => console.error('[Admin] Failed to notify suspended user:', err.message));
    }

    await audit(
      req.user,
      `USER_${status.toUpperCase()}`,
      `${actorName(req.user)} marked ${user.fullName} (${user.email}) as ${status}${suspendedReason ? `: ${suspendedReason}` : ''}.`,
      { entityType: 'user', entityId: targetUserId }
    );

    res.json({
      success: true,
      message: `User ${user.fullName} status updated to ${status}.${cancelled ? ` ${cancelled} upcoming booking${cancelled === 1 ? ' was' : 's were'} cancelled.` : ''}`,
      user: updated,
    });
  } catch (err) {
    next(err);
  }
}

export const facultySchema = z.object({
  ids: z.array(z.number().int().positive()).min(1, 'Choose at least one account').max(200),
  isFaculty: z.boolean(),
});

/** Grants or removes the faculty privilege for the chosen accounts. */
export async function setFacultyAdmin(req, res, next) {
  try {
    const { ids, isFaculty } = req.body;
    const users = await prisma.user.findMany({
      where: { id: { in: ids }, isFaculty: !isFaculty, ...(isFaculty ? { status: 'active' } : {}) },
      select: { id: true, fullName: true, email: true },
    });
    await prisma.user.updateMany({ where: { id: { in: users.map((u) => u.id) } }, data: { isFaculty } });
    for (const u of users) {
      await audit(
        req.user,
        isFaculty ? 'FACULTY_GRANTED' : 'FACULTY_REMOVED',
        `${actorName(req.user)} ${isFaculty ? 'gave' : 'removed'} faculty parking ${isFaculty ? 'to' : 'from'} ${u.fullName} (${u.email}).`,
        { entityType: 'user', entityId: u.id }
      );
      await notifyUser(u.id, {
        type: 'account_faculty',
        title: isFaculty ? 'You now have faculty parking' : 'Faculty parking removed',
        message: isFaculty
          ? `You can book and stay parked until ${minutesLabel(BUSINESS_RULES.CAMPUS_CLOSE_MINUTES)} without asking staff.`
          : 'The usual parking times apply to your account again.',
      });
      refreshUserSockets(u.id);
    }
    const n = users.length;
    res.json({
      success: true,
      updated: n,
      message: n
        ? `${n} account${n === 1 ? '' : 's'} ${isFaculty ? 'now ha' + (n === 1 ? 's' : 've') : 'no longer ha' + (n === 1 ? 's' : 've')} faculty parking.`
        : 'Nothing to change.',
    });
  } catch (err) {
    next(err);
  }
}

export const permitSchema = z.object({ permitUntil: z.string().nullable() });

/** Sets (or with null, removes) the date an account's permission to park ends. */
export async function setPermitAdmin(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id);
    const user = id ? await prisma.user.findUnique({ where: { id } }) : null;
    if (!user) throw new HttpError(404, 'User not found.');
    const permitUntil = req.body.permitUntil ? permitEnd(req.body.permitUntil) : null;
    await prisma.user.update({ where: { id }, data: { permitUntil, permitWarnedAt: null } });
    const cancelled = permitUntil
      ? await cancelUpcoming(
          { userId: id, endTime: { gt: permitUntil } },
          { actor: req.user, reason: `Permission to park now ends on ${permitDay(permitUntil)}.` }
        )
      : 0;
    const until = permitUntil ? `until ${permitDay(permitUntil)}` : 'with no end date';
    await audit(req.user, 'PERMIT_UPDATED', `${actorName(req.user)} let ${user.fullName} (${user.email}) park ${until}.`, {
      entityType: 'user',
      entityId: id,
    });
    await notifyUser(id, { type: 'account_permit', title: 'Parking permission updated', message: `You can park on campus ${until}.` });
    refreshUserSockets(id);
    res.json({
      success: true,
      permitUntil,
      message: `${user.fullName} can park ${until}.${cancelled ? ` ${cancelled} later booking${cancelled === 1 ? ' was' : 's were'} cancelled.` : ''}`,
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

    const { role } = req.body;
    const zoneIds = role === 'staff' ? [...new Set(req.body.zoneIds)] : [];

    const user = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    if (role === 'staff' && !zoneIds.length) {
      res.status(400).json({ success: false, message: 'Staff accounts must be assigned to at least one parking zone.' });
      return;
    }
    if (zoneIds.length && (await prisma.zone.count({ where: { id: { in: zoneIds }, archivedAt: null } })) !== zoneIds.length) {
      res.status(404).json({ success: false, message: 'Selected parking zone not found.' });
      return;
    }

    if (user.role === 'admin' && user.status === 'active' && role !== 'admin') {
      const otherActiveAdmins = await prisma.user.count({
        where: { role: 'admin', status: 'active', id: { not: targetUserId } },
      });
      if (otherActiveAdmins === 0) {
        res.status(409).json({
          success: false,
          message: 'This is the last active administrator. Promote another account to admin first.',
        });
        return;
      }
    }

    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: { role, ...zonesData(zoneIds) },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        memberType: true,
        ...zonesSelect,
      },
    });
    refreshUserSockets(targetUserId);

    const zoneNames = zonesOf(updated).map((z) => z.name).join(', ');
    await audit(
      req.user,
      'USER_ROLE_UPDATED',
      `${actorName(req.user)} changed ${user.fullName} (${user.email}) role from ${user.role} to ${role}${
        zoneNames ? ` (zones: ${zoneNames})` : ''
      }.`,
      { entityType: 'user', entityId: targetUserId }
    );

    res.json({
      success: true,
      message: `${user.fullName} is now ${
        role === 'staff'
          ? `staff for ${zoneNames}`
          : role === 'admin'
          ? 'an administrator'
          : 'a regular user'
      }.`,
      user: withZones(updated),
    });
  } catch (err) {
    next(err);
  }
}
