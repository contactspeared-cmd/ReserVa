import { Router } from 'express';
import { adminController } from '../controllers/adminController.js';
import { requireAdmin } from '../middleware/roleGuard.js';

const router = Router();

// All admin endpoints require admin role
router.use(requireAdmin);

router.get('/stats', adminController.getStats);
router.get('/reports', adminController.getReports);

export default router;
