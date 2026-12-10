import { Router } from 'express';
import {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  clearReadNotifications,
} from '../controllers/notificationController.js';
import { requireAuth } from '../middleware/authGuard.js';

const router = Router();

router.use(requireAuth);

router.get('/', getMyNotifications);
router.patch('/read-all', markAllNotificationsRead);
router.patch('/:id/read', markNotificationRead);
router.delete('/read', clearReadNotifications);
router.delete('/:id', deleteNotification);

export default router;
