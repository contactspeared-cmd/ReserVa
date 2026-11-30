import { Router } from 'express';
import { getDashboard, getUsersAdmin, updateUserStatusAdmin, updateUserStatusSchema } from '../controllers/adminController.js';
import { getVehiclesAdmin, verifyVehicle, verifyVehicleSchema } from '../controllers/vehicleController.js';
import {
  getReservationsAdmin,
  updateReservationStatusAdmin,
  updateReservationStatusSchema,
} from '../controllers/reservationController.js';
import { requireAuth, requireAdmin } from '../middleware/authGuard.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

// All routes require Administrator role
router.use(requireAuth, requireAdmin);

// Dashboard
router.get('/dashboard', getDashboard);

// Vehicles Verification Queue
router.get('/vehicles', getVehiclesAdmin);
router.patch('/vehicles/:id/verify', validateBody(verifyVehicleSchema), verifyVehicle);

// Reservations Management
router.get('/reservations', getReservationsAdmin);
router.patch('/reservations/:id/status', validateBody(updateReservationStatusSchema), updateReservationStatusAdmin);

// Users Management
router.get('/users', getUsersAdmin);
router.patch('/users/:id/status', validateBody(updateUserStatusSchema), updateUserStatusAdmin);

export default router;
