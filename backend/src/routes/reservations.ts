import { Router } from 'express';
import {
  createReservation,
  getMyReservations,
  cancelReservation,
  createReservationSchema,
} from '../controllers/reservationController.js';
import { requireAuth } from '../middleware/authGuard.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth);

router.post('/', validateBody(createReservationSchema), createReservation);
router.get('/mine', getMyReservations);
router.patch('/:id/cancel', cancelReservation);

export default router;
