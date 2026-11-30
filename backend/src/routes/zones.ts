import { Router } from 'express';
import {
  getZones,
  getZoneById,
  createZone,
  updateZone,
  deleteZone,
  createZoneSchema,
  updateZoneSchema,
} from '../controllers/zoneController.js';
import { requireAuth, requireAdmin } from '../middleware/authGuard.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

// Public / Authenticated read routes
router.get('/', getZones);
router.get('/:id', getZoneById);

// Admin-only mutation routes
router.post('/', requireAuth, requireAdmin, validateBody(createZoneSchema), createZone);
router.put('/:id', requireAuth, requireAdmin, validateBody(updateZoneSchema), updateZone);
router.delete('/:id', requireAuth, requireAdmin, deleteZone);

export default router;
