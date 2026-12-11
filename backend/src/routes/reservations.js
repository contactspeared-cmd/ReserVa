import { Router } from 'express';
import {
  createReservation,
  getMyReservations,
  cancelReservation,
  checkInReservation,
  checkInSchema,
  reportBayBlocked,
  checkOutReservation,
  extendReservation,
  getReservationById,
  createReservationSchema,
  extendReservationSchema,
} from '../controllers/reservationController.js';
import { driverBayEmpty, undoCheckOut } from '../controllers/bayHandoverController.js';
import { requestStay, requestStaySchema } from '../controllers/stayController.js';
import { requireAuth } from '../middleware/authGuard.js';
import { bookingRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth);

router.use((req, res, next) => (req.method === 'GET' ? next() : bookingRateLimiter(req, res, next)));

router.post('/', validateBody(createReservationSchema), createReservation);
router.get('/mine', getMyReservations);
router.get('/:id', getReservationById);
router.patch('/:id/cancel', cancelReservation);
router.post('/:id/bay-blocked', reportBayBlocked);
router.post('/:id/bay-empty', validateBody(checkInSchema), driverBayEmpty);
router.post('/:id/request-stay', validateBody(requestStaySchema), requestStay);
router.post('/:id/undo-check-out', undoCheckOut);
router.post('/:id/check-in', validateBody(checkInSchema), checkInReservation);
router.post('/:id/check-out', checkOutReservation);
router.post('/:id/extend', validateBody(extendReservationSchema), extendReservation);

export default router;
