import prisma from '../prisma.js';
import { parsePositiveIntId } from '../middleware/validate.js';

export async function getMyNotifications(req, res, next) {
  try {
    const userId = req.user.id;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(req.query.pageSize, 10) || 30));
    const unreadOnly = req.query.unread === 'true';
    const where = { userId, ...(unreadOnly ? { isRead: false } : {}) };

    const [notifications, unreadCount, total] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.notification.count({ where: { userId, isRead: false } }),
      prisma.notification.count({ where }),
    ]);

    res.json({
      success: true,
      unreadCount,
      count: notifications.length,
      notifications,
      pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    });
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

export async function deleteNotification(req, res, next) {
  try {
    const notificationId = parsePositiveIntId(req.params.id);
    if (!notificationId) {
      res.status(400).json({ success: false, message: 'Invalid notification ID.' });
      return;
    }
    const result = await prisma.notification.deleteMany({ where: { id: notificationId, userId: req.user.id } });
    if (result.count === 0) {
      res.status(404).json({ success: false, message: 'Notification not found.' });
      return;
    }
    res.json({ success: true, message: 'Notification removed.' });
  } catch (err) {
    next(err);
  }
}

export async function clearReadNotifications(req, res, next) {
  try {
    const result = await prisma.notification.deleteMany({ where: { userId: req.user.id, isRead: true } });
    res.json({ success: true, removed: result.count, message: `Removed ${result.count} read notification${result.count === 1 ? '' : 's'}.` });
  } catch (err) {
    next(err);
  }
}
