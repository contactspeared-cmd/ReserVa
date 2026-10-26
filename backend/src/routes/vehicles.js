import { Router } from 'express';
import { vehicleController } from '../controllers/vehicleController.js';

const router = Router();

router.get('/', vehicleController.listMyVehicles);
router.get('/all', vehicleController.listAllVehicles);
router.post('/', vehicleController.addVehicle);
router.patch('/:id/verify', vehicleController.verifyVehicle);
router.patch('/:id/reject', vehicleController.rejectVehicle);

export default router;
