import { Router } from 'express';
import { slotController } from '../controllers/slotController.js';

const router = Router();

router.get('/', slotController.getSlots);
router.post('/', slotController.createSlot);
router.put('/:id', slotController.updateSlot);
router.delete('/:id', slotController.deleteSlot);

export default router;
