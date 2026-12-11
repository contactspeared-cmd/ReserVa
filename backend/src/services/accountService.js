import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import prisma from '../prisma.js';
import { sendMail } from './mailService.js';

export const SETUP_TTL_HOURS = 72;

/** A password nobody knows, until the person sets their own from the emailed link. */
export const unusablePassword = () => bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);

/**
 * Emails a one-time link to choose a first password. Only someone who can open
 * that inbox gets in, so this is also what proves the address is really theirs.
 */
export async function sendSetupLink(user, { subject, intro, outro = '' }) {
  await prisma.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } });
  const token = crypto.randomBytes(32).toString('base64url');
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: crypto.createHash('sha256').update(token).digest('hex'),
      expiresAt: new Date(Date.now() + SETUP_TTL_HOURS * 3600 * 1000),
    },
  });
  const origin = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',')[0].trim();
  const link = `${origin}/reset-password?new=1&token=${encodeURIComponent(token)}`;
  const { delivered } = await sendMail({
    to: user.email,
    subject,
    text: `Hi ${user.firstName || user.fullName},\n\n${intro} Choose your password with this link (valid for ${SETUP_TTL_HOURS} hours):\n${link}\n\n${outro ? `${outro}\n\n` : ''}If you didn't ask for this, you can ignore this email.\n\nWMSU ReserVa`,
  });
  return { delivered, link };
}
