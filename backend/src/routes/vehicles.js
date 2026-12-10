import { Router } from 'express';
import {
  getMyVehicles,
  addVehicle,
  updateVehicle,
  deleteVehicle,
  getVehicleDocument,
  addVehicleSchema,
  updateVehicleSchema,
} from '../controllers/vehicleController.js';
import { requireAuth } from '../middleware/authGuard.js';
import { uploadOrCr, verifyUploadSignature } from '../middleware/uploadMiddleware.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth);

router.get('/', getMyVehicles);
router.post('/', uploadOrCr.single('orCrDocument'), verifyUploadSignature, validateBody(addVehicleSchema), addVehicle);
router.put('/:id', uploadOrCr.single('orCrDocument'), verifyUploadSignature, validateBody(updateVehicleSchema), updateVehicle);
router.delete('/:id', deleteVehicle);
router.get('/:id/document', getVehicleDocument);

export default router;
