import prisma from '../prisma.js';
import { emitNotification } from './socketService.js';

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
