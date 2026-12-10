import { Router } from 'express';
import {
  getDashboard,
  getUsersAdmin,
  updateUserStatusAdmin,
  updateUserStatusSchema,
  updateUserRoleAdmin,
  updateUserRoleSchema,
  usersQuerySchema,
} from '../controllers/adminController.js';
import {
  getVehiclesAdmin,
  verifyVehicle,
  verifyVehicleSchema,
  bulkVerifyVehicles,
  bulkVerifySchema,
  adminVehiclesQuerySchema,
} from '../controllers/vehicleController.js';
import {
  getReservationsAdmin,
  exportReservationsCsv,
  updateReservationStatusAdmin,
  updateReservationStatusSchema,
  adminReservationsQuerySchema,
} from '../controllers/reservationController.js';
import { requireAuth, requireAdmin } from '../middleware/authGuard.js';
import { validateBody, validateQuery } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/dashboard', getDashboard);

router.get('/vehicles', validateQuery(adminVehiclesQuerySchema), getVehiclesAdmin);
router.post('/vehicles/bulk-verify', validateBody(bulkVerifySchema), bulkVerifyVehicles);
router.patch('/vehicles/:id/verify', validateBody(verifyVehicleSchema), verifyVehicle);

router.get('/reservations', validateQuery(adminReservationsQuerySchema), getReservationsAdmin);
router.get('/reservations/export', validateQuery(adminReservationsQuerySchema), exportReservationsCsv);
router.patch('/reservations/:id/status', validateBody(updateReservationStatusSchema), updateReservationStatusAdmin);

router.get('/users', validateQuery(usersQuerySchema), getUsersAdmin);
router.patch('/users/:id/status', validateBody(updateUserStatusSchema), updateUserStatusAdmin);
router.patch('/users/:id/role', validateBody(updateUserRoleSchema), updateUserRoleAdmin);

export default router;
