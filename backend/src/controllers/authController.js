import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../prisma.js';
import { withZones, zonesOf, zonesSelect } from '../utils/staffZones.js';
import { ACTIVE_RESERVATION_STATUSES } from '../config/constants.js';
import { signToken } from '../middleware/authGuard.js';
import { sendMail } from '../services/mailService.js';

const SUFFIX_VALUES = ['', 'Jr.', 'Sr.', 'II', 'III', 'IV', 'V'];

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least 1 uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least 1 lowercase letter')
  .regex(/\d/, 'Password must contain at least 1 digit')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least 1 special character')
  .refine(
    (value) => Buffer.byteLength(value, 'utf8') <= 72,
    'Password must be at most 72 characters'
  );

/**
 * Composes a display full name from structured name parts.
 */
export function composeFullName({ firstName, middleInitial, lastName, suffix }) {
  const cleanFirst = firstName.trim();
  const cleanLast = lastName.trim();
  const cleanMiddle = (middleInitial || '').trim().replace(/\.+$/, '');
  const cleanSuffix = (suffix || '').trim();

  return [
    cleanFirst,
    cleanMiddle ? `${cleanMiddle}.` : '',
    cleanLast,
    cleanSuffix,
  ]
    .filter(Boolean)
    .join(' ');
}

export const registerSchema = z
  .object({
    firstName: z.string().trim().min(1, 'First name is required'),
    lastName: z.string().trim().min(1, 'Last name is required'),
    middleInitial: z
      .string()
      .trim()
      .max(2, 'Middle initial must be at most 2 letters')
      .regex(/^[A-Za-z]{0,2}$/, 'Middle initial must contain letters only')
      .optional(),
    suffix: z.enum(SUFFIX_VALUES).optional(),
    email: z
      .string()
      .trim()
      .email('Please enter a valid email address')
      .refine((val) => val.toLowerCase().endsWith('@wmsu.edu.ph'), {
        message: 'Email must be a valid @wmsu.edu.ph address',
      }),
    password: strongPasswordSchema,
    confirmPassword: z.string().optional(),
    idNumber: z.string().trim().optional(),
    college: z.string().trim().min(1, 'College/Department cannot be empty').optional(),
    phone: z
      .string()
      .trim()
      .refine((val) => val === '' || /^09\d{9}$/.test(val), {
        message: 'Phone number must be 11 digits starting with 09 (e.g. 09171234567)',
      })
      .optional(),
  })
  .refine(
    (data) => data.confirmPassword === undefined || data.confirmPassword === data.password,
    {
      message: 'Passwords do not match',
      path: ['confirmPassword'],
    }
  );

export const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  fullName: z.string().min(2).optional(),
  phone: z
    .string()
    .trim()
    .refine((val) => val === '' || /^09\d{9}$/.test(val), {
      message: 'Phone number must be 11 digits starting with 09 (e.g. 09171234567)',
    })
    .optional(),
  college: z.string().trim().min(1, 'College/Department cannot be empty').optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: strongPasswordSchema,
});

export async function register(req, res, next) {
  try {
    const {
      firstName,
      lastName,
      middleInitial,
      suffix,
      email,
      password,
      idNumber,
      college,
      phone,
    } = req.body;

    const normalizedEmail = email.toLowerCase();
    const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existingUser) {
      res.status(409).json({ success: false, message: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const fullName = composeFullName({ firstName, middleInitial, lastName, suffix });
    const cleanMiddle = middleInitial?.trim() || null;
    const cleanSuffix = suffix?.trim() || null;

    const user = await prisma.user.create({
      data: {
        fullName,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        middleInitial: cleanMiddle,
        suffix: cleanSuffix,
        email: normalizedEmail,
        passwordHash,
        role: 'user',
        memberType: 'user',
        idNumber: idNumber?.trim() || null,
        college: college?.trim() || null,
        phone: phone?.trim() || null,
        status: 'active',
      },
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful! Please log in with your new account.',
      user: {
        id: user.id,
        fullName: user.fullName,
        firstName: user.firstName,
        lastName: user.lastName,
        middleInitial: user.middleInitial,
        suffix: user.suffix,
        email: user.email,
        role: user.role,
        memberType: user.memberType,
        idNumber: user.idNumber,
        college: user.college,
        phone: user.phone,
        status: user.status,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user) {
      res.status(401).json({ success: false, message: 'Invalid email or password.' });
      return;
    }

    if (user.status === 'suspended') {
      res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        message: `Your account is suspended${user.suspendedReason ? `: ${user.suspendedReason}` : ''}. Contact the campus parking office.`,
      });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      res.status(401).json({ success: false, message: 'Invalid email or password.' });
      return;
    }

    const token = signToken(user);
    const zoneInfo = await prisma.user.findUnique({ where: { id: user.id }, select: zonesSelect });

    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        firstName: user.firstName,
        lastName: user.lastName,
        middleInitial: user.middleInitial,
        suffix: user.suffix,
        email: user.email,
        role: user.role,
        memberType: user.memberType,
        idNumber: user.idNumber,
        college: user.college,
        phone: user.phone,
        status: user.status,
        assignedZoneId: user.assignedZoneId,
        isFaculty: user.isFaculty,
        zones: zonesOf(zoneInfo),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const userId = req.user.id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        firstName: true,
        lastName: true,
        middleInitial: true,
        suffix: true,
        email: true,
        role: true,
        memberType: true,
        idNumber: true,
        college: true,
        phone: true,
        status: true,
        assignedZoneId: true,
        isFaculty: true,
        ...zonesSelect,
        createdAt: true,
        vehicles: {
          select: {
            id: true,
            plateNumber: true,
            type: true,
            make: true,
            model: true,
            color: true,
            verificationStatus: true,
            rejectionReason: true,
          },
        },
        reservations: {
          where: { status: { in: ACTIVE_RESERVATION_STATUSES } },
          include: {
            slot: { select: { slotNumber: true, vehicleType: true, zone: { select: { name: true } } } },
            vehicle: { select: { plateNumber: true, model: true } },
          },
        },
      },
    });

    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    res.json({
      success: true,
      user: withZones(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateMe(req, res, next) {
  try {
    const userId = req.user.id;
    const { fullName, phone, college } = req.body;

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(fullName && { fullName }),
        ...(phone && { phone }),
        ...(college && { college }),
      },
      select: {
        id: true,
        fullName: true,
        firstName: true,
        lastName: true,
        middleInitial: true,
        suffix: true,
        email: true,
        role: true,
        memberType: true,
        idNumber: true,
        college: true,
        phone: true,
        status: true,
      },
    });

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      user: updated,
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(_req, res) {
  res.json({ success: true, message: 'Logged out successfully.' });
}

export async function changePassword(req, res, next) {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;

    if (currentPassword === newPassword) {
      res.status(400).json({ success: false, message: 'New password must be different from your current password.' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      res.status(401).json({ success: false, message: 'Current password is incorrect.' });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { passwordHash, passwordChangedAt: new Date() },
    });

    // Other devices are signed out; this one gets a fresh session.
    res.json({ success: true, message: 'Password changed. Other devices have been signed out.', token: signToken(updated) });
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// Password reset
// ---------------------------------------------------------------------------
export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(20, 'This reset link is invalid.'),
    password: strongPasswordSchema,
    confirmPassword: z.string().optional(),
  })
  .refine((d) => d.confirmPassword === undefined || d.confirmPassword === d.password, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const RESET_TTL_MINUTES = 30;
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export async function forgotPassword(req, res, next) {
  try {
    const email = req.body.email.toLowerCase();
    const generic = {
      success: true,
      message: 'If an account uses that email, a reset link is on its way. It expires in 30 minutes.',
    };

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || user.status === 'suspended') {
      res.json(generic);
      return;
    }

    // One live link at a time.
    await prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    const token = crypto.randomBytes(32).toString('base64url');
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + RESET_TTL_MINUTES * 60 * 1000),
      },
    });

    const origin = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',')[0].trim();
    const link = `${origin}/reset-password?token=${encodeURIComponent(token)}`;
    await sendMail({
      to: user.email,
      subject: 'Reset your ReserVa password',
      text: `Hi ${user.firstName || user.fullName},\n\nUse this link to choose a new ReserVa password. It expires in ${RESET_TTL_MINUTES} minutes and works once:\n${link}\n\nIf you didn't ask for this, you can ignore this email; your password stays the same.\n\nWMSU ReserVa`,
      html: `<p>Hi ${escapeHtml(user.firstName || user.fullName)},</p><p>Use this link to choose a new ReserVa password. It expires in ${RESET_TTL_MINUTES} minutes and works once:</p><p><a href="${link}">Reset my password</a></p><p>If you didn't ask for this, you can ignore this email; your password stays the same.</p><p>WMSU ReserVa</p>`,
    });

    res.json(generic);
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const { token, password } = req.body;
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });

    if (!record || record.usedAt || record.expiresAt < new Date() || record.user.status === 'suspended') {
      res.status(400).json({
        success: false,
        code: 'RESET_LINK_INVALID',
        message: 'This reset link has expired or was already used. Request a new one.',
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash, passwordChangedAt: new Date() },
      }),
      prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    ]);

    res.json({ success: true, message: 'Password updated. Sign in with your new password.' });
  } catch (err) {
    next(err);
  }
}

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
