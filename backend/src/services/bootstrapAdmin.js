import bcrypt from 'bcryptjs';
import prisma from '../prisma.js';

/**
 * Creates the first admin account from env when none exists.
 * Requires BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD.
 */
export async function bootstrapAdmin() {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const fullName = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || 'Campus Administrator';

  if (!email || !password) {
    return { created: false, reason: 'missing_env' };
  }

  if (password.length < 8) {
    console.warn('[Bootstrap] BOOTSTRAP_ADMIN_PASSWORD must be at least 8 characters. Skipping.');
    return { created: false, reason: 'weak_password' };
  }

  const existingAdmin = await prisma.user.findFirst({
    where: { role: 'admin' },
    select: { id: true, email: true },
  });

  if (existingAdmin) {
    return { created: false, reason: 'admin_exists', email: existingAdmin.email };
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    const updated = await prisma.user.update({
      where: { id: existingUser.id },
      data: {
        role: 'admin',
        memberType: 'admin',
        status: 'active',
        passwordHash: await bcrypt.hash(password, 10),
        fullName: existingUser.fullName || fullName,
      },
    });
    console.log(`[Bootstrap] Promoted existing user to admin: ${updated.email}`);
    return { created: true, promoted: true, email: updated.email };
  }

  const admin = await prisma.user.create({
    data: {
      fullName,
      email,
      passwordHash: await bcrypt.hash(password, 10),
      role: 'admin',
      memberType: 'admin',
      status: 'active',
    },
  });

  await prisma.auditLog.create({
    data: {
      action: 'ADMIN_BOOTSTRAPPED',
      details: `Initial admin account created for ${admin.email}`,
      performedBy: admin.id,
    },
  });

  console.log(`[Bootstrap] Created initial admin account: ${admin.email}`);
  return { created: true, promoted: false, email: admin.email };
}
