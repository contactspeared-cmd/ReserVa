import { Router } from 'express';
import { slotController } from '../controllers/slotController.js';
import { requireAdmin } from '../middleware/roleGuard.js';

const router = Router();

// Browsing slots (available to both users and admins)
router.get('/', slotController.getSlots);

// Slot management (Admin only)
router.post('/', requireAdmin, slotController.createSlot);
router.put('/:id', requireAdmin, slotController.updateSlot);
router.delete('/:id', requireAdmin, slotController.deleteSlot);

export default router;
