import { Router } from 'express';
import {
  getMyVehicles,
  addVehicle,
  updateVehicle,
  deleteVehicle,
  addVehicleSchema,
  updateVehicleSchema,
} from '../controllers/vehicleController.js';
import { requireAuth } from '../middleware/authGuard.js';
import { uploadOrCr } from '../middleware/uploadMiddleware.js';

const router = Router();

router.use(requireAuth);

router.get('/', getMyVehicles);
router.post('/', uploadOrCr.single('orCrDocument'), addVehicle);
router.put('/:id', updateVehicle);
router.delete('/:id', deleteVehicle);

export default router;
