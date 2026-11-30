import { Router } from 'express';
import {
  register,
  login,
  getMe,
  updateMe,
  logout,
  registerSchema,
  loginSchema,
  updateProfileSchema,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/authGuard.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.post('/register', validateBody(registerSchema), register);
router.post('/login', validateBody(loginSchema), login);
router.get('/me', requireAuth, getMe);
router.patch('/me', requireAuth, validateBody(updateProfileSchema), updateMe);
router.post('/logout', requireAuth, logout);

export default router;
