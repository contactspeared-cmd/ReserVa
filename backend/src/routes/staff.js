import { Router } from 'express';
import {
  getStaffDashboard,
  getStaffZone,
  updateStaffZone,
  getStaffSlots,
  updateStaffSlot,
  getStaffReservations,
  updateStaffReservationStatus,
  updateStaffZoneSchema,
  updateStaffSlotSchema,
  updateStaffReservationStatusSchema,
} from '../controllers/staffController.js';
import { requireAuth, requireStaff } from '../middleware/authGuard.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth, requireStaff);

router.get('/dashboard', getStaffDashboard);

router.get('/zone', getStaffZone);
router.patch('/zone', validateBody(updateStaffZoneSchema), updateStaffZone);

router.get('/slots', getStaffSlots);
router.patch('/slots/:id', validateBody(updateStaffSlotSchema), updateStaffSlot);

router.get('/reservations', getStaffReservations);
router.patch(
  '/reservations/:id/status',
  validateBody(updateStaffReservationStatusSchema),
  updateStaffReservationStatus
);

export default router;
