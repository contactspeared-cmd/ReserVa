import { RULES } from './rules';

export const DEFAULT_OPERATING_HOURS = { open: '05:30', close: '21:00' };

// Reservations are capped at 4:00 PM (16:00) and never overnight
/** @deprecated read RULES.dailyCutoffMinutes; kept for the default value. */
export const RESERVATION_CLOSE_CAP_MINUTES = 16 * 60;

export function parseOperatingHours(hoursStr) {
  if (!hoursStr) return DEFAULT_OPERATING_HOURS;
  const parts = hoursStr.split('-').map((p) => p.trim());
  if (parts.length === 2 && /^\d{2}:\d{2}$/.test(parts[0]) && /^\d{2}:\d{2}$/.test(parts[1])) {
    return { open: parts[0], close: parts[1] };
  }
  return DEFAULT_OPERATING_HOURS;
}

export function timeToMinutes(timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(totalMinutes) {
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatTimeLabel(timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return `${displayH}:${String(m).padStart(2, '0')} ${period}`;
}

/**
 * Returns the usable start-time range (in minutes) for a booking window on
 * the given date, respecting zone operating hours, the 4:00 PM cap, the
 * current time on same-day bookings, and the selected duration.
 */
export function getStartTimeRange({ operatingHours, selectedDate, todayIso, durationHours, now = new Date() }) {
  const openMin = timeToMinutes(operatingHours.open);
  const closeMin = Math.min(timeToMinutes(operatingHours.close), RULES.dailyCutoffMinutes);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const isToday = selectedDate === todayIso;

  const earliest = isToday ? Math.max(openMin, Math.ceil((nowMin + 1) / 15) * 15) : openMin;
  const latest = closeMin - durationHours * 60;

  return { earliest, latest, closeMin, openMin, isToday };
}

/**
 * Sensible default start time: the next quarter-hour from now (or the zone
 * opening time), falling back to the last bookable hour when the day is done.
 */
export function getDefaultStartTime(operatingHours = DEFAULT_OPERATING_HOURS, now = new Date()) {
  const openMin = timeToMinutes(operatingHours.open);
  const closeMin = Math.min(timeToMinutes(operatingHours.close), RULES.dailyCutoffMinutes);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const earliest = Math.max(openMin, Math.ceil((nowMin + 1) / 15) * 15);
  const fallback = Math.max(openMin, closeMin - 60);
  return minutesToTime(earliest + 60 <= closeMin ? earliest : fallback);
}
