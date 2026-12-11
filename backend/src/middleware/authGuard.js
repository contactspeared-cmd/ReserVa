import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import prisma from '../prisma.js';
import { zonesOf, zonesSelect } from '../utils/staffZones.js';

/**
 * Production must set JWT_SECRET (server.js refuses to boot otherwise). In
 * development and tests a random per-process secret is used instead of a
 * shared hard-coded one, so a leaked default can never sign real tokens.
 */
function resolveSecret() {
  const configured = process.env.JWT_SECRET;
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set to 32+ characters in production.');
  }
  if (configured) return configured;
  console.warn('[Auth] JWT_SECRET is not set; using a temporary secret. Sessions end when the server restarts.');
  return crypto.randomBytes(48).toString('hex');
}

const JWT_SECRET = resolveSecret();

export function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

export function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      memberType: user.memberType,
    },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

export async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ success: false, message: 'Authentication required. Please log in.' });
    return;
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    const dbUser = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, email: true, role: true, status: true, fullName: true, memberType: true, assignedZoneId: true, isFaculty: true, permitUntil: true, passwordChangedAt: true, ...zonesSelect },
    });

    if (!dbUser) {
      res.status(401).json({ success: false, message: 'User account no longer exists.' });
      return;
    }

    // Tokens issued before the last password change are no longer valid (1s clock leeway).
    if (dbUser.passwordChangedAt && decoded.iat && decoded.iat * 1000 < dbUser.passwordChangedAt.getTime() - 1000) {
      res.status(401).json({ success: false, code: 'SESSION_EXPIRED', message: 'Your password was changed. Please sign in again.' });
      return;
    }

    if (dbUser.status === 'suspended') {
      res.status(403).json({ success: false, message: 'Your account has been suspended by the administration.' });
      return;
    }

    req.user = {
      id: dbUser.id,
      email: dbUser.email,
      role: dbUser.role,
      fullName: dbUser.fullName,
      memberType: dbUser.memberType,
      assignedZoneId: dbUser.assignedZoneId,
      isFaculty: dbUser.isFaculty,
      permitUntil: dbUser.permitUntil,
      zoneIds: zonesOf(dbUser).map((z) => z.id),
    };

    next();
  } catch (err) {
    res.status(401).json({ success: false, message: 'Invalid or expired session token.' });
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }

  if (req.user.role !== 'admin') {
    res.status(403).json({ success: false, message: 'Access denied: Administrator privileges required.' });
    return;
  }

  next();
}

export function requireStaff(req, res, next) {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }

  if (!['staff', 'admin'].includes(req.user.role)) {
    res.status(403).json({ success: false, message: 'Access denied: Staff or administrator privileges required.' });
    return;
  }

  next();
}

export function requireUser(req, res, next) {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }

  next();
}
