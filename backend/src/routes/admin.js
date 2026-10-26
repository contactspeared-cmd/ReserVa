import { Router } from 'express';
import { adminController } from '../controllers/adminController.js';

const router = Router();

router.get('/stats', adminController.getStats);

export default router;
