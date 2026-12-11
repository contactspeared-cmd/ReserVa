import { z } from 'zod';
import prisma from '../prisma.js';
import { HttpError } from '../utils/httpError.js';
import { permitDay, permitEnd } from '../utils/permit.js';
import { parsePositiveIntId } from '../middleware/validate.js';
import { audit, actorName } from '../services/auditService.js';
import { notifyMany } from '../services/notificationService.js';
import { sendMail } from '../services/mailService.js';
import { sendSetupLink, unusablePassword } from '../services/accountService.js';
import { composeFullName } from './authController.js';

const TYPES = ['student', 'faculty', 'staff'];

export const requestAccessSchema = z
  .object({
    firstName: z.string().trim().min(1, 'First name is required').max(60),
    lastName: z.string().trim().min(1, 'Last name is required').max(60),
    middleInitial: z.string().trim().regex(/^[A-Za-z]{0,2}$/, 'Middle initial must be one or two letters').optional(),
    suffix: z.enum(['', 'Jr.', 'Sr.', 'II', 'III', 'IV', 'V']).optional(),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(120)
      .email('Please enter a valid email address')
      .refine((v) => v.endsWith('@wmsu.edu.ph'), 'Email must be a valid @wmsu.edu.ph address'),
    idNumber: z.string().trim().min(3, 'Your student or employee ID is required').max(20),
    college: z.string().trim().max(120).optional(),
    phone: z.string().trim().regex(/^09\d{9}$/, 'Phone number must be 11 digits starting with 09'),
    applicantType: z.enum(TYPES),
    reason: z.string().trim().min(10, 'Tell us why you need to park on campus').max(500),
    permittedBy: z.string().trim().max(150).optional(),
  })
  .refine((v) => v.applicantType !== 'student' || (v.permittedBy || '').length >= 3, {
    message: 'Students need to name who permitted them to park',
    path: ['permittedBy'],
  });

/** Same reply whatever happens, so it can't be used to find out who has an account. */
const RECEIVED = 'Request received. We’ll email you once it’s been reviewed. If you already have an account, sign in instead.';

export async function requestAccess(req, res, next) {
  try {
    const { email, middleInitial, suffix, college, permittedBy, ...rest } = req.body;
    const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!exists) {
      const created = await prisma.accessRequest
        .create({
          data: {
            ...rest,
            email,
            pendingEmail: email,
            middleInitial: middleInitial || null,
            suffix: suffix || null,
            college: college || null,
            permittedBy: permittedBy || null,
          },
        })
        .catch((err) => {
          // Already waiting: keep the first one, so nobody can alter someone else's request.
          if (err.code === 'P2002') return null;
          throw err;
        });
      if (created) {
        const admins = await prisma.user.findMany({ where: { role: 'admin', status: 'active' }, select: { id: true } });
        await notifyMany(
          admins.map((a) => a.id),
          {
            type: 'admin_access_request',
            title: 'New parking access request',
            message: `${composeFullName(created)} (${created.applicantType}) asked for an account.`,
          }
        );
      }
    }
    res.status(202).json({ success: true, message: RECEIVED });
  } catch (err) {
    next(err);
  }
}

export const accessRequestsQuerySchema = z.object({
  status: z.enum(['pending', 'approved', 'declined', 'all']).default('pending'),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export async function listAccessRequests(req, res, next) {
  try {
    const { status, search, page, pageSize } = req.query;
    const contains = search && { contains: search, mode: 'insensitive' };
    const where = {
      ...(status !== 'all' && { status }),
      ...(contains && { OR: ['firstName', 'lastName', 'email', 'idNumber'].map((f) => ({ [f]: contains })) }),
    };
    const [requests, total, groups] = await Promise.all([
      prisma.accessRequest.findMany({
        where,
        orderBy: { createdAt: status === 'pending' ? 'asc' : 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.accessRequest.count({ where }),
      prisma.accessRequest.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);
    const ids = requests.flatMap((r) => [r.userId, r.decidedBy]).filter(Boolean);
    const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, fullName: true, passwordChangedAt: true } });
    const byId = new Map(users.map((u) => [u.id, u]));
    const counts = Object.fromEntries(groups.map((g) => [g.status, g._count._all]));
    res.json({
      success: true,
      requests: requests.map(({ pendingEmail: _, ...r }) => ({
        ...r,
        fullName: composeFullName(r),
        decidedByName: byId.get(r.decidedBy)?.fullName || null,
        // Approved, but they haven't used the emailed link yet.
        awaitingPassword: r.status === 'approved' && Boolean(byId.get(r.userId)) && !byId.get(r.userId).passwordChangedAt,
      })),
      counts,
      pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    });
  } catch (err) {
    next(err);
  }
}

export const approveAccessSchema = z.object({
  permitUntil: z.string().optional(),
  isFaculty: z.boolean().default(false),
});

const findRequest = async (req) => {
  const id = parsePositiveIntId(req.params.id);
  const r = id ? await prisma.accessRequest.findUnique({ where: { id } }) : null;
  if (!r) throw new HttpError(404, 'Request not found.');
  return r;
};

const approvalEmail = (user) => ({
  subject: 'Your ReserVa account is approved',
  intro: 'Your request to park at WMSU was approved and your account is ready.',
  outro: `After signing in, add your vehicle and upload its OR/CR.${user.permitUntil ? ` Your permission to park lasts until ${permitDay(user.permitUntil)}.` : ''}`,
});

const linkNote = ({ delivered }, email) =>
  delivered ? `An email was sent to ${email}.` : `Email isn’t set up, so send them the link yourself, only to ${email}.`;

export async function approveAccess(req, res, next) {
  try {
    const r = await findRequest(req);
    const { isFaculty } = req.body;
    if (r.applicantType === 'student' && !req.body.permitUntil) {
      throw new HttpError(400, 'Choose when this student’s permission ends.', 'PERMIT_REQUIRED');
    }
    if (isFaculty && r.applicantType !== 'faculty') throw new HttpError(400, 'Only faculty applicants can be given faculty parking.');
    const permitUntil = req.body.permitUntil ? permitEnd(req.body.permitUntil) : null;
    const passwordHash = await unusablePassword();

    const user = await prisma.$transaction(async (tx) => {
      // Claim it first: two administrators approving at once create one account.
      const claimed = await tx.accessRequest.updateMany({
        where: { id: r.id, status: 'pending' },
        data: { status: 'approved', pendingEmail: null, decidedBy: req.user.id, decidedAt: new Date() },
      });
      if (!claimed.count) throw new HttpError(409, 'This request has already been decided.', 'ALREADY_DECIDED');
      if (await tx.user.findUnique({ where: { email: r.email } })) {
        throw new HttpError(409, 'An account with this email already exists. Decline this request.', 'ACCOUNT_EXISTS');
      }
      const created = await tx.user.create({
        data: {
          firstName: r.firstName,
          lastName: r.lastName,
          middleInitial: r.middleInitial,
          suffix: r.suffix,
          fullName: composeFullName(r),
          email: r.email,
          passwordHash,
          role: 'user',
          memberType: r.applicantType,
          idNumber: r.idNumber,
          college: r.college,
          phone: r.phone,
          status: 'active',
          isFaculty,
          permitUntil,
        },
      });
      await tx.accessRequest.update({ where: { id: r.id }, data: { userId: created.id } });
      return created;
    });

    const mail = await sendSetupLink(user, approvalEmail(user));
    await audit(
      req.user,
      'ACCESS_APPROVED',
      `${actorName(req.user)} approved ${user.fullName} (${user.email}, ${r.applicantType})${permitUntil ? ` until ${permitDay(permitUntil)}` : ''}${isFaculty ? ' with faculty parking' : ''}.`,
      { entityType: 'user', entityId: user.id }
    );
    res.json({
      success: true,
      message: `${user.fullName} is approved. ${linkNote(mail, user.email)}`,
      ...(mail.delivered ? {} : { setupLink: mail.link, email: user.email }),
    });
  } catch (err) {
    next(err);
  }
}

export const declineAccessSchema = z.object({
  reason: z.string().trim().min(3, 'Give a reason').max(300),
});

export async function declineAccess(req, res, next) {
  try {
    const r = await findRequest(req);
    const claimed = await prisma.accessRequest.updateMany({
      where: { id: r.id, status: 'pending' },
      data: { status: 'declined', pendingEmail: null, declineReason: req.body.reason, decidedBy: req.user.id, decidedAt: new Date() },
    });
    if (!claimed.count) throw new HttpError(409, 'This request has already been decided.', 'ALREADY_DECIDED');
    const { delivered } = await sendMail({
      to: r.email,
      subject: 'Your ReserVa request',
      text: `Hi ${r.firstName},\n\nYour request to park at WMSU wasn't approved.\n\nReason: ${req.body.reason}\n\nYou can send a new request, or contact the campus parking office.\n\nWMSU ReserVa`,
    });
    await audit(req.user, 'ACCESS_DECLINED', `${actorName(req.user)} declined ${composeFullName(r)} (${r.email}). Reason: ${req.body.reason}`, {
      entityType: 'access_request',
      entityId: r.id,
    });
    res.json({
      success: true,
      message: `Request declined.${delivered ? ' They’ve been emailed the reason.' : ' Email isn’t set up, so they weren’t told.'}`,
    });
  } catch (err) {
    next(err);
  }
}

/** For when the link expired or the email got lost. */
export async function resendSetupLink(req, res, next) {
  try {
    const r = await findRequest(req);
    const user = r.status === 'approved' && r.userId ? await prisma.user.findUnique({ where: { id: r.userId } }) : null;
    if (!user || user.status !== 'active') throw new HttpError(409, 'There’s no active account for this request.');
    if (user.passwordChangedAt) {
      throw new HttpError(409, 'They’ve already set a password. They can use “Forgot password” if they need a new one.', 'ALREADY_SET_UP');
    }
    const mail = await sendSetupLink(user, approvalEmail(user));
    await audit(req.user, 'ACCESS_LINK_RESENT', `${actorName(req.user)} sent ${user.email} a new set-password link.`, {
      entityType: 'user',
      entityId: user.id,
    });
    res.json({
      success: true,
      message: linkNote(mail, user.email),
      ...(mail.delivered ? {} : { setupLink: mail.link, email: user.email }),
    });
  } catch (err) {
    next(err);
  }
}
