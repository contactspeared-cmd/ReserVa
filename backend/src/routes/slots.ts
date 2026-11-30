import { Router } from 'express';
import {
  getSlots,
  getSlotsAvailability,
  createSlot,
  bulkCreateSlots,
  updateSlot,
  deleteSlot,
  querySlotsSchema,
  createSlotSchema,
  bulkCreateSlotsSchema,
  updateSlotSchema,
} from '../controllers/slotController.js';
import { requireAuth, requireAdmin } from '../middleware/authGuard.js';
import { validateBody, validateQuery } from '../middleware/validate.js';

const router = Router();

// Public / Authenticated read routes
router.get('/', validateQuery(querySlotsSchema), getSlots);
router.get('/availability', getSlotsAvailability);

// Admin-only management routes
router.post('/', requireAuth, requireAdmin, validateBody(createSlotSchema), createSlot);
router.post('/bulk', requireAuth, requireAdmin, validateBody(bulkCreateSlotsSchema), bulkCreateSlots);
router.put('/:id', requireAuth, requireAdmin, validateBody(updateSlotSchema), updateSlot);
router.delete('/:id', requireAuth, requireAdmin, deleteSlot);

export default router;
