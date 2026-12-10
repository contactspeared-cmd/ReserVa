import { Router } from 'express';
import {
  register,
  login,
  getMe,
  updateMe,
  logout,
  changePassword,
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/authGuard.js';
import { validateBody } from '../middleware/validate.js';
import { authRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.post('/register', authRateLimiter, validateBody(registerSchema), register);
router.post('/login', authRateLimiter, validateBody(loginSchema), login);
router.get('/me', requireAuth, getMe);
router.patch('/me', requireAuth, validateBody(updateProfileSchema), updateMe);
router.post('/change-password', requireAuth, validateBody(changePasswordSchema), changePassword);
router.post('/logout', requireAuth, logout);

export default router;
