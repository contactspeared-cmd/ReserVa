/** Shared date/time/label formatting. All times are shown in the campus timezone. */
export const CAMPUS_TZ = 'Asia/Manila';

const fmt = (opts) => new Intl.DateTimeFormat('en-PH', { timeZone: CAMPUS_TZ, ...opts });
const dateFmt = fmt({ month: 'short', day: 'numeric' });
const dateYearFmt = fmt({ month: 'short', day: 'numeric', year: 'numeric' });
const weekdayFmt = fmt({ weekday: 'short', month: 'short', day: 'numeric' });
const timeFmt = fmt({ hour: 'numeric', minute: '2-digit' });
const ymdFmt = new Intl.DateTimeFormat('en-CA', { timeZone: CAMPUS_TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

const toDate = (v) => (v instanceof Date ? v : new Date(v));
const valid = (d) => d instanceof Date && !Number.isNaN(d.getTime());

export function formatDate(value, { withYear = false, weekday = false } = {}) {
  const d = toDate(value);
  if (!valid(d)) return '—';
  return (weekday ? weekdayFmt : withYear ? dateYearFmt : dateFmt).format(d);
}

export function formatTime(value) {
  const d = toDate(value);
  return valid(d) ? timeFmt.format(d) : '—';
}

export function formatTimeRange(start, end) {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

export function formatDateTime(value) {
  const d = toDate(value);
  return valid(d) ? `${formatDate(d, { withYear: true })}, ${formatTime(d)}` : '—';
}

/** YYYY-MM-DD in campus time. */
export function toCampusDateString(value = new Date()) {
  return ymdFmt.format(toDate(value));
}

/** Minutes after midnight, campus time. */
export function campusMinutes(value) {
  const [h, m] = toDate(value).toLocaleTimeString('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit' }).split(':');
  return Number(h) * 60 + Number(m);
}

export function isSameCampusDay(a, b = new Date()) {
  return toCampusDateString(a) === toCampusDateString(b);
}

/** "Today", "Tomorrow", or "Mon, Dec 14". */
export function formatDay(value) {
  const today = toCampusDateString();
  const tomorrow = toCampusDateString(new Date(Date.now() + 86400000));
  const day = toCampusDateString(value);
  if (day === today) return 'Today';
  if (day === tomorrow) return 'Tomorrow';
  return formatDate(value, { weekday: true });
}

/** "just now", "5 min ago", "3 h ago", "Dec 2". */
export function formatRelative(value, now = Date.now()) {
  const d = toDate(value);
  if (!valid(d)) return '';
  const diff = Math.round((now - d.getTime()) / 1000);
  if (diff < 45) return 'just now';
  if (diff < 3600) return `${Math.round(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.round(diff / 3600)} h ago`;
  if (diff < 7 * 86400) return `${Math.round(diff / 86400)} d ago`;
  return formatDate(d);
}

/** "in 25 min", "in 2 h 10 min", "ended". */
export function formatCountdown(target, now = Date.now()) {
  const mins = Math.round((toDate(target).getTime() - now) / 60000);
  if (mins <= 0) return 'now';
  if (mins < 60) return `in ${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `in ${h} h${m ? ` ${m} min` : ''}`;
}

export function formatDuration(start, end) {
  const mins = Math.round((toDate(end) - toDate(start)) / 60000);
  if (!Number.isFinite(mins) || mins <= 0) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}

export function referenceOf(reservation) {
  return reservation?.referenceCode || `RSV-${String(reservation?.id ?? '').padStart(5, '0')}`;
}

export function initialsOf(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export const VEHICLE_TYPE_LABEL = { car: 'Car', motorcycle: 'Motorcycle', pwd: 'PWD' };
export const ROLE_LABEL = { user: 'Driver', staff: 'Parking staff', admin: 'Administrator' };

export function plural(n, word, pluralWord = `${word}s`) {
  return `${n} ${n === 1 ? word : pluralWord}`;
}
