import { Router } from 'express';
import {
  getDashboard,
  getUsersAdmin,
  updateUserStatusAdmin,
  updateUserStatusSchema,
  setFacultyAdmin,
  setPermitAdmin,
  permitSchema,
  facultySchema,
  updateUserRoleAdmin,
  updateUserRoleSchema,
  usersQuerySchema,
} from '../controllers/adminController.js';
import {
  getVehiclesAdmin,
  verifyVehicle,
  verifyVehicleSchema,
  bulkVerifyVehicles,
  bulkVerifySchema,
  adminVehiclesQuerySchema,
} from '../controllers/vehicleController.js';
import {
  getReservationsAdmin,
  exportReservationsCsv,
  updateReservationStatusAdmin,
  updateReservationStatusSchema,
  adminReservationsQuerySchema,
} from '../controllers/reservationController.js';
import {
  getAuditLogs,
  auditQuerySchema,
  getSettings,
  updateSettings,
  updateSettingsSchema,
  getReports,
  reportsQuerySchema,
  getAnnouncements,
  sendAnnouncement,
  announcementSchema,
  getWaitlist,
  cancelWaitlistEntry,
  waitlistQuerySchema,
  createUserAdmin,
  createUserSchema,
} from '../controllers/adminToolsController.js';
import {
  accessRequestsQuerySchema,
  approveAccess,
  approveAccessSchema,
  declineAccess,
  declineAccessSchema,
  listAccessRequests,
  resendSetupLink,
} from '../controllers/accessRequestController.js';
import { requireAuth, requireAdmin } from '../middleware/authGuard.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { getZoneBayTokens, resyncZoneBays } from '../controllers/bayController.js';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/dashboard', getDashboard);

router.get('/vehicles', validateQuery(adminVehiclesQuerySchema), getVehiclesAdmin);
router.post('/vehicles/bulk-verify', validateBody(bulkVerifySchema), bulkVerifyVehicles);
router.patch('/vehicles/:id/verify', validateBody(verifyVehicleSchema), verifyVehicle);

router.get('/reservations', validateQuery(adminReservationsQuerySchema), getReservationsAdmin);
router.get('/reservations/export', validateQuery(adminReservationsQuerySchema), exportReservationsCsv);
router.patch('/reservations/:id/status', validateBody(updateReservationStatusSchema), updateReservationStatusAdmin);

router.get('/users', validateQuery(usersQuerySchema), getUsersAdmin);
router.post('/users', validateBody(createUserSchema), createUserAdmin);
router.get('/access-requests', validateQuery(accessRequestsQuerySchema), listAccessRequests);
router.post('/access-requests/:id/approve', validateBody(approveAccessSchema), approveAccess);
router.post('/access-requests/:id/decline', validateBody(declineAccessSchema), declineAccess);
router.post('/access-requests/:id/resend', resendSetupLink);
router.patch('/users/:id/permit', validateBody(permitSchema), setPermitAdmin);
router.patch('/users/faculty', validateBody(facultySchema), setFacultyAdmin);
router.patch('/users/:id/status', validateBody(updateUserStatusSchema), updateUserStatusAdmin);
router.patch('/users/:id/role', validateBody(updateUserRoleSchema), updateUserRoleAdmin);

router.get('/waitlist', validateQuery(waitlistQuerySchema), getWaitlist);
router.patch('/waitlist/:id/cancel', cancelWaitlistEntry);

router.get('/audit-logs', validateQuery(auditQuerySchema), getAuditLogs);

router.get('/settings', getSettings);
router.patch('/settings', validateBody(updateSettingsSchema), updateSettings);

router.get('/reports', validateQuery(reportsQuerySchema), getReports);

router.get('/announcements', getAnnouncements);
router.post('/announcements', validateBody(announcementSchema), sendAnnouncement);

router.get('/zones/:id/bay-tokens', getZoneBayTokens);
router.post('/zones/:id/bays/sync', resyncZoneBays);

export default router;
