import { Router } from 'express';
import {
  createReservation,
  getMyReservations,
  cancelReservation,
  checkInReservation,
  checkOutReservation,
  extendReservation,
  getReservationById,
  createReservationSchema,
  extendReservationSchema,
} from '../controllers/reservationController.js';
import { requireAuth } from '../middleware/authGuard.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth);

router.post('/', validateBody(createReservationSchema), createReservation);
router.get('/mine', getMyReservations);
router.get('/:id', getReservationById);
router.patch('/:id/cancel', cancelReservation);
router.post('/:id/check-in', checkInReservation);
router.post('/:id/check-out', checkOutReservation);
router.post('/:id/extend', validateBody(extendReservationSchema), extendReservation);

export default router;
