import { Router } from 'express';
import { reservationController } from '../controllers/reservationController.js';
import { requireUser, requireAdmin } from '../middleware/roleGuard.js';

const router = Router();

// General list (admins see all, users see only their own)
router.get('/', reservationController.listReservations);

// User-only reservation routes (Admins strictly blocked from user booking)
router.get('/mine', requireUser, reservationController.listReservations);
router.post('/', requireUser, reservationController.createReservation);

// Status lifecycle actions (owner or admin)
router.patch('/:id/occupy', reservationController.occupyReservation);
router.patch('/:id/vacate', reservationController.vacateReservation);
router.patch('/:id/cancel', reservationController.cancelReservation);

// Admin-only management routes
router.patch('/:id/status', requireAdmin, reservationController.updateReservationStatus);
router.delete('/:id', requireAdmin, reservationController.deleteReservation);

export default router;
