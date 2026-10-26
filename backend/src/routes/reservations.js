import { Router } from 'express';
import { reservationController } from '../controllers/reservationController.js';

const router = Router();

router.get('/', reservationController.listReservations);
router.get('/mine', reservationController.listReservations);
router.post('/', reservationController.createReservation);
router.patch('/:id/cancel', reservationController.cancelReservation);
router.patch('/:id/status', reservationController.updateReservationStatus);
router.delete('/:id', reservationController.deleteReservation);

export default router;
