import prisma from '../prisma.js';
import { staffOfZone } from '../utils/staffZones.js';
import { emitNotification } from './socketService.js';
import { isMailConfigured, sendMail } from './mailService.js';

/**
 * Creates an in-app notification and pushes it over the socket.
 * Never throws: a failed notification must not fail the parent request.
 */
export async function notifyUser(userId, { type, title, message, data = null }) {
  if (!userId) return null;
  try {
    const notification = await prisma.notification.create({
      data: {
        userId,
        type,
        title,
        message,
        data: data ? JSON.stringify(data) : null,
      },
    });
    emitNotification(userId, notification);
    return notification;
  } catch (err) {
    console.error(`[Notify] Failed to notify user ${userId} (${type}):`, err.message);
    return null;
  }
}

/** Alerts everyone looking after a zone: its staff and all administrators. */
export async function notifyZoneStaff(zoneId, payload) {
  const staff = await prisma.user.findMany({
    where: { status: 'active', OR: [{ role: 'admin' }, staffOfZone(zoneId)] },
    select: { id: true },
  });
  for (const u of staff) await notifyUser(u.id, payload);
}

/** Also emails a driver, for things they need to know with the app closed. Never throws. */
export async function emailUser(userId, { title, message }) {
  if (!isMailConfigured()) return;
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, status: true } });
    if (user?.status === 'active') await sendMail({ to: user.email, subject: `ReserVa: ${title}`, text: message });
  } catch (err) {
    console.error(`[Notify] Failed to email user ${userId}:`, err.message);
  }
}

/** Sends the same notification to many users (announcements). Returns count created. */
export async function notifyMany(userIds, { type, title, message, data = null }) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (ids.length === 0) return 0;
  const payload = data ? JSON.stringify(data) : null;
  const result = await prisma.notification.createMany({
    data: ids.map((userId) => ({ userId, type, title, message, data: payload })),
  });
  for (const userId of ids) {
    emitNotification(userId, { type, title, message, data: payload, isRead: false, createdAt: new Date() });
  }
  return result.count;
}
