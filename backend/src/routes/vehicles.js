import { Router } from 'express';
import { vehicleController } from '../controllers/vehicleController.js';

const router = Router();

router.get('/', vehicleController.listMyVehicles);
router.post('/', vehicleController.addVehicle);

export default router;
