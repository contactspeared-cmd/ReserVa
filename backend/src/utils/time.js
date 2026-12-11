export const MANILA_TZ = 'Asia/Manila';
export const MANILA_OFFSET = '+08:00';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value) {
  return typeof value === 'string' && DATE_RE.test(value) && !Number.isNaN(new Date(`${value}T00:00:00${MANILA_OFFSET}`).getTime());
}

/** YYYY-MM-DD for "today" in Manila. */
export function manilaTodayStr(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: MANILA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** [start, end) of a Manila calendar day, as UTC Date objects. */
/** "18:00" style minutes-after-midnight as "6:00 PM". */
export function minutesLabel(minutes) {
  const h = Math.floor(minutes / 60);
  return `${h % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

/** The moment on `date`'s campus day that is `minutes` after midnight. */
export function campusTimeOn(date, minutes) {
  const { start } = manilaDayRange(new Date(date).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' }));
  return new Date(start.getTime() + minutes * 60000);
}

export function manilaDayRange(dateStr = manilaTodayStr()) {
  const start = new Date(`${dateStr}T00:00:00${MANILA_OFFSET}`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
}

/** Start of the current Manila month as a UTC Date. */
export function manilaMonthStart(now = new Date()) {
  const [y, m] = manilaTodayStr(now).split('-');
  return new Date(`${y}-${m}-01T00:00:00${MANILA_OFFSET}`);
}
