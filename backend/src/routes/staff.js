import { Router } from 'express';
import {
  getStaffDashboard,
  getStaffZone,
  updateStaffZone,
  getStaffSlots,
  updateStaffSlot,
  getStaffReservations,
  lookupStaffReservation,
  updateStaffReservationStatus,
  updateStaffZoneSchema,
  updateStaffSlotSchema,
  updateStaffReservationStatusSchema,
  staffSlotsQuerySchema,
  staffReservationsQuerySchema,
  staffLookupQuerySchema,
  lookupVehicleByPlate,
  createWalkIn,
  vehicleLookupQuerySchema,
  walkInSchema,
} from '../controllers/staffController.js';
import { requireAuth, requireStaff } from '../middleware/authGuard.js';
import { validateBody, validateQuery } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth, requireStaff);

router.get('/dashboard', getStaffDashboard);

router.get('/zone', getStaffZone);
router.patch('/zone', validateBody(updateStaffZoneSchema), updateStaffZone);

router.get('/slots', validateQuery(staffSlotsQuerySchema), getStaffSlots);
router.patch('/slots/:id', validateBody(updateStaffSlotSchema), updateStaffSlot);

router.get('/reservations', validateQuery(staffReservationsQuerySchema), getStaffReservations);
router.get('/reservations/lookup', validateQuery(staffLookupQuerySchema), lookupStaffReservation);
router.get('/vehicles/lookup', validateQuery(vehicleLookupQuerySchema), lookupVehicleByPlate);
router.post('/walk-ins', validateBody(walkInSchema), createWalkIn);
router.patch(
  '/reservations/:id/status',
  validateBody(updateStaffReservationStatusSchema),
  updateStaffReservationStatus
);

export default router;
