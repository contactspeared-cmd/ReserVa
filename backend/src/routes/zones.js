import { Router } from 'express';
import { zoneController } from '../controllers/zoneController.js';
import { requireAdmin } from '../middleware/roleGuard.js';

const router = Router();

// Browsing zones (available to both users and admins)
router.get('/', zoneController.getZones);

// Zone management (Admin only)
router.post('/', requireAdmin, zoneController.createZone);
router.put('/:id', requireAdmin, zoneController.updateZone);
router.delete('/:id', requireAdmin, zoneController.deleteZone);

export default router;
