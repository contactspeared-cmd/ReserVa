import { Router } from 'express';
import { disputeController } from '../controllers/disputeController.js';
import { requireAdmin } from '../middleware/roleGuard.js';

const router = Router();

// User endpoints
router.post('/', disputeController.createDispute);
router.get('/mine', disputeController.getMyDisputes);

// Admin endpoints
router.get('/admin', requireAdmin, disputeController.getAllDisputes);
router.patch('/admin/:id', requireAdmin, disputeController.updateDispute);

export default router;
