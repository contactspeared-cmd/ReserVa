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


router.get('/', getZones);
router.get('/:id', getZoneById);


router.post('/', requireAuth, requireAdmin, validateBody(createZoneSchema), createZone);
router.put('/:id', requireAuth, requireAdmin, validateBody(updateZoneSchema), updateZone);
router.delete('/:id', requireAuth, requireAdmin, deleteZone);

export default router;
