import { Router } from 'express';
import {
  login,
  getMe,
  updateMe,
  logout,
  changePassword,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  forgotPassword,
  resetPassword,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/authGuard.js';
import { validateBody } from '../middleware/validate.js';
import { requestAccess, requestAccessSchema } from '../controllers/accessRequestController.js';
import { accessRateLimiter, authRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.post('/request-access', accessRateLimiter, validateBody(requestAccessSchema), requestAccess);
router.post('/login', authRateLimiter, validateBody(loginSchema), login);
router.post('/forgot-password', authRateLimiter, validateBody(forgotPasswordSchema), forgotPassword);
router.post('/reset-password', authRateLimiter, validateBody(resetPasswordSchema), resetPassword);
router.get('/me', requireAuth, getMe);
router.patch('/me', requireAuth, validateBody(updateProfileSchema), updateMe);
router.post('/change-password', requireAuth, validateBody(changePasswordSchema), changePassword);
router.post('/logout', requireAuth, logout);

export default router;
