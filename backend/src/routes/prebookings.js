import { Router } from 'express';
import {
  createPreBooking,
  getMyPreBookings,
  cancelPreBooking,
  createPreBookingSchema,
} from '../controllers/preBookingController.js';
import { requireAuth } from '../middleware/authGuard.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth);

router.post('/', validateBody(createPreBookingSchema), createPreBooking);
router.get('/mine', getMyPreBookings);
router.patch('/:id/cancel', cancelPreBooking);

export default router;
