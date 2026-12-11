import { HttpError } from './httpError.js';
import { isIsoDate, manilaDayRange } from './time.js';

export const permitDay = (until) =>
  new Date(until.getTime() - 1).toLocaleDateString('en-PH', { timeZone: 'Asia/Manila', month: 'long', day: 'numeric', year: 'numeric' });

/** Throws when a booking would run past the driver's permission to park. */
export function assertPermit(user, endTime) {
  if (!user.permitUntil || endTime <= user.permitUntil) return;
  throw new HttpError(
    403,
    user.permitUntil <= new Date()
      ? `Permission to park ended on ${permitDay(user.permitUntil)}. Contact the campus parking office to renew it.`
      : `Permission to park ends on ${permitDay(user.permitUntil)}, so bookings can’t go past that day.`,
    'PERMIT_ENDED'
  );
}

/** "2027-03-31" → the end of that campus day. Must be today or later. */
export function permitEnd(date) {
  if (!isIsoDate(date)) throw new HttpError(400, 'Choose a valid end date.', 'INVALID_DATE');
  const { end } = manilaDayRange(date);
  if (end <= new Date()) throw new HttpError(400, 'The end date can’t be in the past.', 'INVALID_DATE');
  return end;
}
