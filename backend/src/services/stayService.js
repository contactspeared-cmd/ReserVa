import prisma from '../prisma.js';
import { BUSINESS_RULES } from '../config/constants.js';
import { campusTimeOn, minutesLabel } from '../utils/time.js';
import { emailUser, notifyUser, notifyZoneStaff } from './notificationService.js';
import { emitReservationChange } from './socketService.js';

const include = {
  slot: { include: { zone: true } },
  vehicle: { select: { plateNumber: true } },
  user: { select: { fullName: true, phone: true, isFaculty: true } },
};
const PARKED = { in: ['occupied', 'overstay'] };
const CLOSING_NOTICE_MS = 30 * 60000;

/**
 * When staff should step in: well past the original end, or past the time they
 * allowed, and in any case when campus closes.
 */
export function longStayFrom(r) {
  const closeAt = campusTimeOn(r.startTime, BUSINESS_RULES.CAMPUS_CLOSE_MINUTES);
  if (r.user?.isFaculty) return closeAt;
  const limit = (r.originalEndTime || r.endTime).getTime() + BUSINESS_RULES.LONG_STAY_MINUTES * 60000;
  const from = r.stayDecision === 'allow' ? Math.max(limit, r.endTime.getTime()) : limit;
  return new Date(Math.min(from, closeAt));
}

/**
 * Faculty whose time is up stay parked until campus closes, without asking and
 * without warnings. Someone else's booking still comes first: they get the bay
 * until it starts, then the normal rules apply.
 */
export async function keepFacultyParked(now = new Date()) {
  const closeAt = campusTimeOn(now, BUSINESS_RULES.CAMPUS_CLOSE_MINUTES);
  if (now >= closeAt) return;
  const ended = await prisma.reservation.findMany({
    where: {
      status: 'occupied',
      endTime: { gt: campusTimeOn(now, 0), lte: now },
      user: { isFaculty: true },
      OR: [{ stayDecision: null }, { stayDecision: 'allow' }],
    },
  });
  for (const r of ended) {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM slots WHERE id = ${r.slotId} FOR UPDATE`;
      const next = await tx.reservation.findFirst({
        where: { slotId: r.slotId, id: { not: r.id }, status: 'reserved', startTime: { lt: closeAt }, endTime: { gt: now } },
        orderBy: { startTime: 'asc' },
      });
      const until = next ? next.startTime : closeAt;
      if (until <= now) return;
      await tx.reservation.updateMany({
        where: { id: r.id, status: 'occupied', endTime: r.endTime },
        data: { endTime: until, originalEndTime: r.originalEndTime || r.endTime },
      });
    });
    emitReservationChange('extended', { id: r.id, status: r.status, userId: r.userId, slotId: r.slotId });
  }
}

/** Asks a zone's staff to contact a driver about a long stay. */
export async function askStaffToContact(r, { title, message }) {
  await notifyZoneStaff(r.slot.zoneId, {
    type: 'staff_long_stay',
    title,
    message: `${message} ${r.user.fullName}${r.user.phone ? `, ${r.user.phone}` : ' (no phone on file)'}. ${r.vehicle.plateNumber}, slot ${r.slot.slotNumber} (${r.slot.zone.name}).`,
    data: { reservationId: r.id, referenceCode: r.referenceCode, zoneId: r.slot.zoneId },
  });
  emitReservationChange('stay_review', { id: r.id, status: r.status, userId: r.userId, slotId: r.slotId, zoneId: r.slot.zoneId });
}

async function tellDriver(r, type, title, message) {
  emailUser(r.userId, { title, message });
  await notifyUser(r.userId, { type, title, message, data: { reservationId: r.id, referenceCode: r.referenceCode } });
}

/** Claims a one-time alert so it is only ever sent once. */
async function claim(r, field, now) {
  const { count } = await prisma.reservation.updateMany({
    where: { id: r.id, [field]: null, status: PARKED },
    data: { [field]: now },
  });
  return count > 0;
}

/** Warns drivers who are staying too long or past closing, and asks staff to contact them. */
export async function alertLongStays(now = new Date()) {
  const closeAt = campusTimeOn(now, BUSINESS_RULES.CAMPUS_CLOSE_MINUTES);
  const closeLabel = minutesLabel(BUSINESS_RULES.CAMPUS_CLOSE_MINUTES);

  // Campus is about to close: a heads-up to everyone still parked.
  if (now < closeAt && closeAt - now <= CLOSING_NOTICE_MS) {
    const parked = await prisma.reservation.findMany({ where: { status: PARKED, closingWarnedAt: null }, include });
    for (const r of parked) {
      if (!(await claim(r, 'closingWarnedAt', now))) continue;
      await tellDriver(
        r,
        'reservation_closing',
        `Campus closes at ${closeLabel}`,
        `Please move your car from slot ${r.slot.slotNumber} at ${r.slot.zone.name} before ${closeLabel}. Overnight parking isn’t allowed.`
      );
    }
  }

  const parked = await prisma.reservation.findMany({
    where: {
      status: PARKED,
      longStayAlertedAt: null,
      OR: [{ stayDecision: null }, { stayDecision: 'allow' }],
    },
    include,
  });
  for (const r of parked) {
    if (now < longStayFrom(r) || !(await claim(r, 'longStayAlertedAt', now))) continue;
    const closed = now >= closeAt;
    await tellDriver(
      r,
      'reservation_long_stay',
      closed ? 'Campus is closed: please move your car' : 'You’ve stayed well past your booking',
      closed
        ? `Campus closed at ${closeLabel} and your car is still in slot ${r.slot.slotNumber} at ${r.slot.zone.name}. Please move it now. Parking staff will contact you by text or email.`
        : `Your car is still in slot ${r.slot.slotNumber} at ${r.slot.zone.name}. Parking staff will contact you by text or email. Please move it, or tell them why you need to stay.`
    );
    await askStaffToContact(r, {
      title: closed ? 'Car still here after closing' : 'Contact a driver',
      message: closed ? 'Campus is closed. Text or email them to move it.' : 'Parked well past their booking. Text or email them.',
    });
  }
}
