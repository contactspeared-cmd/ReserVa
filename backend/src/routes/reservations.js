import { Router } from 'express';
import { reservationController } from '../controllers/reservationController.js';

const router = Router();

router.get('/', reservationController.listReservations);
router.get('/mine', reservationController.listReservations);
router.post('/', reservationController.createReservation);
router.patch('/:id/cancel', reservationController.cancelReservation);

export default router;
