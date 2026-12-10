import prisma from '../prisma.js';
import { parsePositiveIntId } from '../middleware/validate.js';

export async function getMyNotifications(req, res, next) {
  try {
    const userId = req.user.id;

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    res.json({ success: true, unreadCount, count: notifications.length, notifications });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    const notificationId = parsePositiveIntId(req.params.id);
    if (!notificationId) {
      res.status(400).json({ success: false, message: 'Invalid notification ID.' });
      return;
    }

    const result = await prisma.notification.updateMany({
      where: { id: notificationId, userId: req.user.id },
      data: { isRead: true },
    });

    if (result.count === 0) {
      res.status(404).json({ success: false, message: 'Notification not found.' });
      return;
    }

    res.json({ success: true, message: 'Notification marked as read.' });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsRead(req, res, next) {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user.id, isRead: false },
      data: { isRead: true },
    });

    res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
}
