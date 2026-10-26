import { Router } from 'express';
import { vehicleController } from '../controllers/vehicleController.js';
import { requireUser, requireAdmin } from '../middleware/roleGuard.js';

const router = Router();

// User-only routes (Admins strictly blocked from user operations)
router.get('/', requireUser, vehicleController.listMyVehicles);
router.post('/', requireUser, vehicleController.addVehicle);

// Admin-only verification routes
router.get('/all', requireAdmin, vehicleController.listAllVehicles);
router.patch('/:id/verify', requireAdmin, vehicleController.verifyVehicle);
router.patch('/:id/reject', requireAdmin, vehicleController.rejectVehicle);

export default router;
