import { z } from 'zod';
import prisma from '../prisma.js';
import { BUSINESS_RULES } from '../config/constants.js';
import { HttpError } from '../utils/httpError.js';
import { campusTimeOn, minutesLabel } from '../utils/time.js';
import { parsePositiveIntId } from '../middleware/validate.js';
import { audit, actorName } from '../services/auditService.js';
import { emailUser, notifyUser } from '../services/notificationService.js';
import { relocateMatching } from '../services/relocationService.js';
import { emitReservationChange } from '../services/socketService.js';
import { askStaffToContact } from '../services/stayService.js';
import { resolveScopeZone, staffReservationInclude, zoneOfReservation } from './staffController.js';

const PARKED = ['occupied', 'overstay'];
const clock = (d) => d.toLocaleTimeString('en-PH', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' });

export const requestStaySchema = z.object({
  reason: z.string().trim().min(3, 'Tell staff why you need to stay').max(300),
});

export const decideStaySchema = z
  .object({
    decision: z.enum(['allow', 'leave']),
    until: z.string().datetime().optional(),
    note: z.string().trim().max(300).optional(),
  })
  .refine((v) => v.decision !== 'allow' || (v.until && v.note?.length >= 3), {
    message: 'Choose how long they can stay and note the reason.',
    path: ['note'],
  });

/** A parked driver asks staff for more time, e.g. for a class that ends at 7 PM. */
export async function requestStay(req, res, next) {
  try {
    const id = parsePositiveIntId(req.params.id);
    const r = id
      ? await prisma.reservation.findFirst({
          where: { id, userId: req.user.id },
          include: { slot: { include: { zone: true } }, vehicle: true, user: { select: { fullName: true, phone: true } } },
        })
      : null;
    if (!r) throw new HttpError(404, 'Reservation not found or unauthorized.');
    if (!PARKED.includes(r.status)) throw new HttpError(400, 'You can ask to stay longer once you’re checked in.');
    if (r.stayDecision === 'leave') throw new HttpError(409, 'Staff have asked you to move your car. Please talk to them directly.', 'ASKED_TO_LEAVE');
    const claimed = await prisma.reservation.updateMany({
      where: { id, status: { in: PARKED }, stayRequestedAt: null },
      data: { stayRequestedAt: new Date(), stayReason: req.body.reason },
    });
    if (!claimed.count) throw new HttpError(409, 'You’ve already asked. Staff will get back to you.', 'ALREADY_ASKED');
    await askStaffToContact(r, { title: 'Driver asks to stay longer', message: `“${req.body.reason}”` });
    await audit(req.user, 'STAY_REQUESTED', `${actorName(req.user)} asked to stay longer on ${r.referenceCode}: ${req.body.reason}`, {
      entityType: 'reservation',
      entityId: id,
    });
    res.json({ success: true, message: 'Sent. Parking staff will contact you.' });
  } catch (err) {
    next(err);
  }
}

/** Parked drivers staff need to contact. */
export async function getLongStays(req, res, next) {
  try {
    const zone = await resolveScopeZone(req, res);
    if (!zone) return;
    const reservations = await prisma.reservation.findMany({
      where: {
        slot: { zoneId: zone.id },
        status: { in: PARKED },
        OR: [{ longStayAlertedAt: { not: null } }, { stayRequestedAt: { not: null } }],
      },
      include: staffReservationInclude,
      orderBy: { endTime: 'asc' },
    });
    res.json({ success: true, count: reservations.length, reservations });
  } catch (err) {
    next(err);
  }
}

/** Staff heard the driver out: let them stay until a time, or ask them to leave. */
export async function decideStay(req, res, next) {
  try {
    const zone = await zoneOfReservation(req, res);
    if (!zone) return;
    const id = parsePositiveIntId(req.params.id);
    const { decision, note } = req.body;
    const now = new Date();
    const r = await prisma.reservation.findFirst({ where: { id }, include: { slot: true } });
    if (!PARKED.includes(r.status)) throw new HttpError(409, 'This car has already left.', 'NOT_PARKED');

    const until = decision === 'allow' ? new Date(req.body.until) : null;
    const data = { stayDecision: decision, stayDecidedAt: now, stayNote: note || null };
    if (until) {
      const closes = minutesLabel(BUSINESS_RULES.CAMPUS_CLOSE_MINUTES);
      if (until > campusTimeOn(now, BUSINESS_RULES.CAMPUS_CLOSE_MINUTES)) {
        throw new HttpError(400, `Campus closes at ${closes}, so nobody can stay later than that.`, 'AFTER_CLOSING');
      }
      if (until <= now || until < r.endTime) {
        throw new HttpError(400, 'Choose a time later than their current end time.', 'INVALID_UNTIL');
      }
      Object.assign(data, {
        status: 'occupied',
        endTime: until,
        originalEndTime: r.originalEndTime || r.endTime,
        longStayAlertedAt: null,
        stayRequestedAt: null,
        stayReason: null,
        reminderSentAt: null,
        overstayAlertedAt: null,
      });
    }
    const claimed = await prisma.reservation.updateMany({ where: { id, status: r.status, endTime: r.endTime }, data });
    if (!claimed.count) throw new HttpError(409, 'This booking was just updated. Refresh and try again.', 'STALE_RESERVATION');

    let moved = 0;
    let stuck = 0;
    if (until) {
      // Drivers booked into this bay meanwhile get another one.
      const others = { slotId: r.slotId, id: { not: id }, startTime: { lt: until } };
      ({ moved } = await relocateMatching(others, {
        actor: req.user,
        reason: `Bay ${r.slot.slotNumber} is still in use.`,
        excludeSlotIds: [r.slotId],
        cancelIfNone: false,
      }));
      stuck = await prisma.reservation.count({ where: { ...others, status: 'reserved', endTime: { gt: now } } });
    }

    const title = until ? 'You can stay longer' : 'Please move your car now';
    const message = until
      ? `Parking staff said you can stay in slot ${r.slot.slotNumber} until ${clock(until)}.`
      : `Parking staff ask you to move your car from slot ${r.slot.slotNumber} at ${zone.name}.${note ? ` ${note}` : ''}`;
    emailUser(r.userId, { title, message });
    await notifyUser(r.userId, {
      type: 'reservation_stay',
      title,
      message,
      data: { reservationId: id, referenceCode: r.referenceCode },
    });
    await audit(
      req.user,
      until ? 'STAY_ALLOWED' : 'STAY_REFUSED',
      `${actorName(req.user)} ${until ? `let ${r.referenceCode} stay until ${clock(until)}` : `asked ${r.referenceCode} to leave`}.${note ? ` Reason: ${note}` : ''}`,
      { entityType: 'reservation', entityId: id }
    );
    const reservation = await prisma.reservation.findFirst({ where: { id }, include: staffReservationInclude });
    emitReservationChange('stay_decided', { id, status: reservation.status, userId: r.userId, slotId: r.slotId, zoneId: zone.id });
    const plural = (n) => `${n} booking${n === 1 ? '' : 's'}`;
    res.json({
      success: true,
      reservation,
      message:
        (until ? `They can stay until ${clock(until)}.` : 'The driver has been asked to leave.') +
        (moved ? ` ${plural(moved)} moved to another bay.` : '') +
        (stuck ? ` ${plural(stuck)} on this bay couldn’t be moved.` : ''),
    });
  } catch (err) {
    next(err);
  }
}
