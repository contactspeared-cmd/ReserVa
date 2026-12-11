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
import { staffBayEmpty } from '../controllers/bayHandoverController.js';
import { decideStay, decideStaySchema, getLongStays } from '../controllers/stayController.js';
import { getLeaving, confirmExit } from '../controllers/exitController.js';
import { scanBayQr } from '../controllers/bayController.js';

const router = Router();

router.use(requireAuth, requireStaff);

router.get('/dashboard', getStaffDashboard);

router.post('/bays/scan', scanBayQr);

router.get('/zone', getStaffZone);
router.patch('/zone', validateBody(updateStaffZoneSchema), updateStaffZone);

router.get('/slots', validateQuery(staffSlotsQuerySchema), getStaffSlots);
router.patch('/slots/:id', validateBody(updateStaffSlotSchema), updateStaffSlot);

router.get('/reservations', validateQuery(staffReservationsQuerySchema), getStaffReservations);
router.get('/reservations/lookup', validateQuery(staffLookupQuerySchema), lookupStaffReservation);
router.get('/reservations/long-stays', getLongStays);
router.post('/reservations/:id/stay', validateBody(decideStaySchema), decideStay);
router.get('/reservations/leaving', getLeaving);
router.post('/reservations/:id/exit', confirmExit);
router.post('/reservations/:id/bay-empty', staffBayEmpty);
router.get('/vehicles/lookup', validateQuery(vehicleLookupQuerySchema), lookupVehicleByPlate);
router.post('/walk-ins', validateBody(walkInSchema), createWalkIn);
router.patch(
  '/reservations/:id/status',
  validateBody(updateStaffReservationStatusSchema),
  updateStaffReservationStatus
);

export default router;
