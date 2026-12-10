import { Router } from 'express';
import { getDashboard, getUsersAdmin, updateUserStatusAdmin, updateUserStatusSchema, updateUserRoleAdmin, updateUserRoleSchema } from '../controllers/adminController.js';
import { getVehiclesAdmin, verifyVehicle, verifyVehicleSchema } from '../controllers/vehicleController.js';
import {
  getReservationsAdmin,
  updateReservationStatusAdmin,
  updateReservationStatusSchema,
} from '../controllers/reservationController.js';
import { requireAuth, requireAdmin } from '../middleware/authGuard.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/dashboard', getDashboard);

router.get('/vehicles', getVehiclesAdmin);
router.patch('/vehicles/:id/verify', validateBody(verifyVehicleSchema), verifyVehicle);

router.get('/reservations', getReservationsAdmin);
router.patch('/reservations/:id/status', validateBody(updateReservationStatusSchema), updateReservationStatusAdmin);

router.get('/users', getUsersAdmin);
router.patch('/users/:id/status', validateBody(updateUserStatusSchema), updateUserStatusAdmin);
router.patch('/users/:id/role', validateBody(updateUserRoleSchema), updateUserRoleAdmin);

export default router;
