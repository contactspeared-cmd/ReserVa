import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../prisma.js';
import { signToken } from '../middleware/authGuard.js';

const SUFFIX_VALUES = ['', 'Jr.', 'Sr.', 'II', 'III', 'IV', 'V'];

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least 1 uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least 1 lowercase letter')
  .regex(/\d/, 'Password must contain at least 1 digit')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least 1 special character');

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
      .refine((val) => val === '' || /^\d{10,11}$/.test(val), {
        message: 'Phone number must be 10 to 11 digits',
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
    .refine((val) => val === '' || /^\d{10,11}$/.test(val), {
      message: 'Phone number must be 10 to 11 digits',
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
      res.status(403).json({ success: false, message: 'Your account has been suspended by the administrator.' });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      res.status(401).json({ success: false, message: 'Invalid email or password.' });
      return;
    }

    const token = signToken(user);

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
          where: { status: { in: ['reserved', 'occupied'] } },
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
      user,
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
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    res.json({ success: true, message: 'Password changed successfully.' });
  } catch (err) {
    next(err);
  }
}
