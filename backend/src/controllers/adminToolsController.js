import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../prisma.js';
import { zonesData } from '../utils/staffZones.js';
import { ACTIVE_RESERVATION_STATUSES } from '../config/constants.js';
import { parsePositiveIntId } from '../middleware/validate.js';
import { audit, actorName } from '../services/auditService.js';
import { notifyMany } from '../services/notificationService.js';
import { offerWaitlistForSlot } from '../services/waitlistService.js';
import { sendMail } from '../services/mailService.js';
import { currentSettings, saveSettings, updateSettingsSchema } from '../services/settingsService.js';
import { manilaDayRange, isIsoDate, manilaTodayStr } from '../utils/time.js';
import { composeFullName } from './authController.js';

export { updateSettingsSchema };

const pageFields = {
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(200).default(25),
};
const paginate = (page, pageSize, total) => ({ page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) });
const isoDate = z.string().refine((v) => v === '' || isIsoDate(v), 'Use YYYY-MM-DD').default('');

// ---------------------------------------------------------------------------
// Audit log
// ---------------------------------------------------------------------------
export const auditQuerySchema = z.object({
  search: z.string().trim().max(100).default(''),
  entityType: z.enum(['all', 'reservation', 'slot', 'zone', 'vehicle', 'user', 'settings', 'announcement']).default('all'),
  actorId: z.coerce.number().int().positive().optional(),
  from: isoDate,
  to: isoDate,
  ...pageFields,
});

export async function getAuditLogs(req, res, next) {
  try {
    const { search, entityType, actorId, from, to, page, pageSize } = req.query;
    const where = {};
    if (entityType !== 'all') where.entityType = entityType;
    if (actorId) where.performedBy = actorId;
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = manilaDayRange(from).start;
      if (to) where.createdAt.lt = manilaDayRange(to).end;
    }
    if (search) {
      where.OR = [
        { details: { contains: search, mode: 'insensitive' } },
        { action: { contains: search.replace(/\s+/g, '_'), mode: 'insensitive' } },
      ];
    }
    const [logs, total, actors] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: { user: { select: { id: true, fullName: true, role: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.auditLog.count({ where }),
      prisma.user.findMany({ where: { role: { in: ['admin', 'staff'] } }, select: { id: true, fullName: true, role: true }, orderBy: { fullName: 'asc' } }),
    ]);
    res.json({ success: true, logs, actors, pagination: paginate(page, pageSize, total) });
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
export function getSettings(_req, res) {
  res.json({ success: true, settings: currentSettings() });
}

export async function updateSettings(req, res, next) {
  try {
    const before = Object.fromEntries(currentSettings().map((s) => [s.key, s.value]));
    const settings = await saveSettings(req.body, req.user.id);
    const changes = Object.entries(req.body)
      .filter(([k, v]) => before[k] !== v)
      .map(([k, v]) => `${k} ${before[k]} → ${v}`);
    if (changes.length) {
      await audit(req.user, 'SETTINGS_UPDATED', `${actorName(req.user)} changed booking rules: ${changes.join(', ')}.`, { entityType: 'settings' });
    }
    res.json({ success: true, message: 'Settings saved. They apply to new bookings straight away.', settings });
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------
export const reportsQuerySchema = z.object({
  range: z.enum(['today', 'week', 'month', 'year', 'all', 'custom']).default('month'),
  from: isoDate,
  to: isoDate,
  zoneId: z.coerce.number().int().positive().optional(),
});

const shiftManilaDays = (dateStr, days) =>
  manilaTodayStr(new Date(manilaDayRange(dateStr).start.getTime() + days * 86400000 + 12 * 3600000));

/**
 * Turns a range preset into Manila calendar dates.
 * `all` returns from: null - the controller fills it with the first booking.
 */
export function resolveReportRange({ range = 'month', from = '', to = '', now = new Date() }) {
  const today = manilaTodayStr(now);
  if (range === 'today') return { from: today, to: today };
  if (range === 'week') return { from: shiftManilaDays(today, -6), to: today };
  if (range === 'month') return { from: `${today.slice(0, 7)}-01`, to: today };
  if (range === 'year') return { from: `${today.slice(0, 4)}-01-01`, to: today };
  if (range === 'all') return { from: null, to: today };
  if (range === 'custom') {
    return {
      from: isIsoDate(from) ? from : shiftManilaDays(today, -29),
      to: isIsoDate(to) ? to : today,
    };
  }
  return { from: shiftManilaDays(today, -29), to: today };
}

export async function getReports(req, res, next) {
  try {
    const range = req.query.range || 'month';
    const resolved = resolveReportRange({ range, from: req.query.from, to: req.query.to });
    const to = resolved.to;
    let from = resolved.from;

    if (!from) {
      const earliest = await prisma.reservation.aggregate({ _min: { startTime: true } });
      from = earliest._min.startTime ? manilaTodayStr(earliest._min.startTime) : to;
    }

    const start = manilaDayRange(from).start;
    const end = manilaDayRange(to).end;
    if (end <= start) {
      res.status(400).json({ success: false, message: 'The start date must be on or before the end date.' });
      return;
    }
    if (range !== 'all' && end - start > 366 * 86400000) {
      res.status(400).json({ success: false, message: 'Choose a range of one year or less.' });
      return;
    }
    const zoneId = req.query.zoneId || null;

    const zoneSql = zoneId ? 'AND s."zoneId" = $3' : '';
    const params = zoneId ? [start, end, zoneId] : [start, end];

    const [daily, byZone, byHour, durations] = await Promise.all([
      prisma.$queryRawUnsafe(
        `SELECT to_char(r."startTime" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD') AS day, r.status, COUNT(*)::int AS n
         FROM reservations r JOIN slots s ON s.id = r."slotId"
         WHERE r."startTime" AT TIME ZONE 'UTC' >= $1 AND r."startTime" AT TIME ZONE 'UTC' < $2 ${zoneSql}
         GROUP BY 1, 2 ORDER BY 1`,
        ...params
      ),
      prisma.$queryRawUnsafe(
        `SELECT z.id, z.name, r.status, COUNT(*)::int AS n
         FROM reservations r JOIN slots s ON s.id = r."slotId" JOIN zones z ON z.id = s."zoneId"
         WHERE r."startTime" AT TIME ZONE 'UTC' >= $1 AND r."startTime" AT TIME ZONE 'UTC' < $2 ${zoneSql}
         GROUP BY 1, 2, 3 ORDER BY 2`,
        ...params
      ),
      prisma.$queryRawUnsafe(
        `SELECT EXTRACT(HOUR FROM r."startTime" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Manila')::int AS hour, COUNT(*)::int AS n
         FROM reservations r JOIN slots s ON s.id = r."slotId"
         WHERE r."startTime" AT TIME ZONE 'UTC' >= $1 AND r."startTime" AT TIME ZONE 'UTC' < $2 AND r.status <> 'cancelled' ${zoneSql}
         GROUP BY 1 ORDER BY 1`,
        ...params
      ),
      prisma.$queryRawUnsafe(
        `SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (COALESCE(r."checkedOutAt", r."endTime") - COALESCE(r."checkedInAt", r."startTime"))) / 60), 0)::float AS avg_minutes
         FROM reservations r JOIN slots s ON s.id = r."slotId"
         WHERE r."startTime" AT TIME ZONE 'UTC' >= $1 AND r."startTime" AT TIME ZONE 'UTC' < $2 AND r.status = 'expired' AND r."checkOutMethod" IS DISTINCT FROM 'auto' ${zoneSql}`,
        ...params
      ),
    ]);

    const [uniqueDrivers, byVehicleType, parkedMinutes] = await Promise.all([
      prisma.$queryRawUnsafe(
        `SELECT COUNT(DISTINCT r."userId")::int AS n
         FROM reservations r JOIN slots s ON s.id = r."slotId"
         WHERE r."startTime" AT TIME ZONE 'UTC' >= $1 AND r."startTime" AT TIME ZONE 'UTC' < $2 ${zoneSql}`,
        ...params
      ),
      prisma.$queryRawUnsafe(
        `SELECT v.type, COUNT(*)::int AS n
         FROM reservations r JOIN slots s ON s.id = r."slotId" JOIN vehicles v ON v.id = r."vehicleId"
         WHERE r."startTime" AT TIME ZONE 'UTC' >= $1 AND r."startTime" AT TIME ZONE 'UTC' < $2 ${zoneSql}
         GROUP BY 1 ORDER BY 2 DESC`,
        ...params
      ),
      prisma.$queryRawUnsafe(
        `SELECT COALESCE(SUM(EXTRACT(EPOCH FROM (COALESCE(r."checkedOutAt", r."endTime") - COALESCE(r."checkedInAt", r."startTime"))) / 60), 0)::float AS total_minutes
         FROM reservations r JOIN slots s ON s.id = r."slotId"
         WHERE r."startTime" AT TIME ZONE 'UTC' >= $1 AND r."startTime" AT TIME ZONE 'UTC' < $2 AND r.status IN ('expired', 'overstay') ${zoneSql}`,
        ...params
      ),
    ]);

    // Fill every day in the range so charts have no gaps.
    const days = [];
    for (let t = start.getTime(); t < end.getTime(); t += 86400000) {
      days.push(manilaTodayStr(new Date(t + 12 * 3600000)));
    }
    const dayMap = Object.fromEntries(days.map((d) => [d, { day: d, total: 0, expired: 0, cancelled: 0, no_show: 0, reserved: 0, occupied: 0, overstay: 0 }]));
    const totals = { total: 0, expired: 0, cancelled: 0, no_show: 0, reserved: 0, occupied: 0, overstay: 0 };
    for (const row of daily) {
      const d = dayMap[row.day];
      if (!d) continue;
      d[row.status] = (d[row.status] || 0) + row.n;
      d.total += row.n;
      totals[row.status] = (totals[row.status] || 0) + row.n;
      totals.total += row.n;
    }

    const zones = {};
    for (const row of byZone) {
      zones[row.id] ||= { id: row.id, name: row.name, total: 0, expired: 0, cancelled: 0, no_show: 0 };
      zones[row.id][row.status] = (zones[row.id][row.status] || 0) + row.n;
      zones[row.id].total += row.n;
    }

    const hours = Array.from({ length: 24 }, (_, h) => ({ hour: h, n: 0 }));
    for (const row of byHour) hours[row.hour].n = row.n;

    const dailyRows = days.map((d) => dayMap[d]);
    const peakDay = dailyRows.reduce((best, d) => (d.total > (best?.total ?? -1) ? d : best), null);
    const busiestHour = hours.reduce((best, h) => (h.n > (best?.n ?? -1) ? h : best), null);

    const decided = totals.expired + totals.no_show;
    res.json({
      success: true,
      range: { from, to, preset: range },
      totals,
      statusBreakdown: Object.entries(totals)
        .filter(([key, n]) => key !== 'total' && n > 0)
        .map(([status, n]) => ({ status, n })),
      noShowRate: decided ? totals.no_show / decided : 0,
      cancellationRate: totals.total ? totals.cancelled / totals.total : 0,
      averageMinutes: Math.round(durations[0]?.avg_minutes || 0),
      totalParkedMinutes: Math.round(parkedMinutes[0]?.total_minutes || 0),
      uniqueDrivers: uniqueDrivers[0]?.n || 0,
      peakDay: peakDay && peakDay.total > 0 ? { day: peakDay.day, total: peakDay.total } : null,
      busiestHour: busiestHour && busiestHour.n > 0 ? busiestHour : null,
      daily: dailyRows,
      zones: Object.values(zones),
      hours,
      vehicleTypes: byVehicleType,
    });
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// Announcements
// ---------------------------------------------------------------------------
export const announcementSchema = z.object({
  title: z.string().trim().min(3, 'Give the announcement a short title').max(80),
  message: z.string().trim().min(5, 'Write the message').max(600),
  audience: z.enum(['all', 'drivers', 'staff', 'zone', 'active']),
  zoneId: z.number().int().positive().optional(),
});

async function audienceUserIds({ audience, zoneId }) {
  if (audience === 'staff') {
    return (await prisma.user.findMany({ where: { role: { in: ['staff', 'admin'] }, status: 'active' }, select: { id: true } })).map((u) => u.id);
  }
  if (audience === 'drivers') {
    return (await prisma.user.findMany({ where: { role: 'user', status: 'active' }, select: { id: true } })).map((u) => u.id);
  }
  if (audience === 'zone' || audience === 'active') {
    const rows = await prisma.reservation.findMany({
      where: { status: { in: ACTIVE_RESERVATION_STATUSES }, ...(audience === 'zone' ? { slot: { zoneId } } : {}) },
      select: { userId: true },
      distinct: ['userId'],
    });
    return rows.map((r) => r.userId);
  }
  return (await prisma.user.findMany({ where: { status: 'active' }, select: { id: true } })).map((u) => u.id);
}

export async function sendAnnouncement(req, res, next) {
  try {
    const { title, message, audience, zoneId } = req.body;
    let zone = null;
    if (audience === 'zone') {
      zone = zoneId ? await prisma.zone.findFirst({ where: { id: zoneId } }) : null;
      if (!zone) {
        res.status(400).json({ success: false, message: 'Choose the zone to notify.' });
        return;
      }
    }
    const ids = await audienceUserIds({ audience, zoneId });
    const count = await notifyMany(ids, { type: 'announcement', title, message, data: zone ? { zoneId: zone.id } : null });
    const record = await prisma.announcement.create({
      data: { title, message, audience, zoneId: zone?.id ?? null, sentBy: req.user.id, recipientCount: count },
    });
    await audit(req.user, 'ANNOUNCEMENT_SENT', `${actorName(req.user)} sent "${title}" to ${count} people (${audience}${zone ? `: ${zone.name}` : ''}).`, {
      entityType: 'announcement',
      entityId: record.id,
    });
    res.status(201).json({ success: true, message: `Sent to ${count} ${count === 1 ? 'person' : 'people'}.`, announcement: record });
  } catch (err) {
    next(err);
  }
}

export async function getAnnouncements(_req, res, next) {
  try {
    const announcements = await prisma.announcement.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
    const senders = await prisma.user.findMany({
      where: { id: { in: [...new Set(announcements.map((a) => a.sentBy).filter(Boolean))] } },
      select: { id: true, fullName: true },
    });
    const names = Object.fromEntries(senders.map((s) => [s.id, s.fullName]));
    res.json({ success: true, announcements: announcements.map((a) => ({ ...a, sentByName: names[a.sentBy] || null })) });
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// Waitlist
// ---------------------------------------------------------------------------
export const waitlistQuerySchema = z.object({
  status: z.enum(['active', 'all', 'waiting', 'notified', 'fulfilled', 'expired', 'cancelled']).default('active'),
  zoneId: z.coerce.number().int().positive().optional(),
  ...pageFields,
});

export async function getWaitlist(req, res, next) {
  try {
    const { status, zoneId, page, pageSize } = req.query;
    const where = {};
    if (status === 'active') where.status = { in: ['waiting', 'notified'] };
    else if (status !== 'all') where.status = status;
    if (zoneId) where.zoneId = zoneId;
    const [items, total] = await Promise.all([
      prisma.preBooking.findMany({
        where,
        include: {
          user: { select: { id: true, fullName: true, email: true } },
          vehicle: { select: { plateNumber: true, type: true } },
          zone: { select: { id: true, name: true } },
          slot: { select: { id: true, slotNumber: true } },
        },
        orderBy: [{ startTime: 'asc' }, { createdAt: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.preBooking.count({ where }),
    ]);
    res.json({ success: true, items, pagination: paginate(page, pageSize, total) });
  } catch (err) {
    next(err);
  }
}

export async function cancelWaitlistEntry(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id);
    const entry = id ? await prisma.preBooking.findUnique({ where: { id }, include: { user: true } }) : null;
    if (!entry) {
      res.status(404).json({ success: false, message: 'Waitlist entry not found.' });
      return;
    }
    if (!['waiting', 'notified'].includes(entry.status)) {
      res.status(400).json({ success: false, message: `This entry is already ${entry.status}.` });
      return;
    }
    await prisma.preBooking.update({ where: { id }, data: { status: 'cancelled' } });
    if (entry.slotId) await offerWaitlistForSlot(entry.slotId).catch(() => {});
    await audit(req.user, 'WAITLIST_CANCELLED', `${actorName(req.user)} removed ${entry.user.fullName} from the waitlist (#${id}).`, {
      entityType: 'reservation',
      entityId: id,
    });
    res.json({ success: true, message: 'Removed from the waitlist.' });
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------
export const createUserSchema = z
  .object({
    firstName: z.string().trim().min(1, 'First name is required'),
    lastName: z.string().trim().min(1, 'Last name is required'),
    email: z
      .string()
      .trim()
      .email('Enter a valid email')
      .refine((v) => v.toLowerCase().endsWith('@wmsu.edu.ph'), 'Use an @wmsu.edu.ph address'),
    role: z.enum(['user', 'staff', 'admin']),
    zoneIds: z.array(z.number().int().positive()).max(50).default([]),
    idNumber: z.string().trim().max(20).optional(),
    college: z.string().trim().max(120).optional(),
    phone: z.string().trim().regex(/^(\d{10,11})?$/, 'Phone must be 10 or 11 digits').optional(),
  })
  .refine((v) => v.role !== 'staff' || v.zoneIds.length, { message: 'Staff accounts need at least one zone', path: ['zoneIds'] });

const SETUP_TTL_HOURS = 72;

/** Creates an account and emails a one-time link to set the password. */
export async function createUserAdmin(req, res, next) {
  try {
    const { firstName, lastName, role, idNumber, college, phone } = req.body;
    const zoneIds = role === 'staff' ? [...new Set(req.body.zoneIds)] : [];
    const email = req.body.email.toLowerCase();
    if (await prisma.user.findUnique({ where: { email } })) {
      res.status(409).json({ success: false, message: 'An account with this email already exists.' });
      return;
    }
    if (zoneIds.length && (await prisma.zone.count({ where: { id: { in: zoneIds }, archivedAt: null } })) !== zoneIds.length) {
      res.status(404).json({ success: false, message: 'Selected zone not found.' });
      return;
    }

    // Unusable random password until the person sets their own.
    const passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
    const user = await prisma.user.create({
      data: {
        firstName,
        lastName,
        fullName: composeFullName({ firstName, lastName }),
        email,
        passwordHash,
        role,
        memberType: role === 'user' ? 'user' : role,
        ...zonesData(zoneIds, 'connect'),
        idNumber: idNumber || null,
        college: college || null,
        phone: phone || null,
        status: 'active',
      },
      select: { id: true, fullName: true, email: true, role: true },
    });

    const token = crypto.randomBytes(32).toString('base64url');
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: crypto.createHash('sha256').update(token).digest('hex'),
        expiresAt: new Date(Date.now() + SETUP_TTL_HOURS * 3600 * 1000),
      },
    });
    const origin = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',')[0].trim();
    const link = `${origin}/reset-password?token=${encodeURIComponent(token)}`;
    const mail = await sendMail({
      to: email,
      subject: 'Your ReserVa account is ready',
      text: `Hi ${firstName},\n\nAn account was created for you on WMSU ReserVa. Choose your password with this link (valid for ${SETUP_TTL_HOURS} hours):\n${link}\n\nWMSU ReserVa`,
    });

    await audit(req.user, 'USER_CREATED', `${actorName(req.user)} created ${role} account ${user.fullName} (${email}).`, { entityType: 'user', entityId: user.id });

    res.status(201).json({
      success: true,
      message: mail.delivered
        ? `Account created. ${firstName} will get an email to set a password.`
        : `Account created. Email isn’t configured, so share this set-password link with ${firstName} directly.`,
      user,
      ...(mail.delivered ? {} : { setupLink: link }),
    });
  } catch (err) {
    next(err);
  }
}
