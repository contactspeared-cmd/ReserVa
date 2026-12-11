import { z } from 'zod';
import prisma from '../prisma.js';
import { BUSINESS_RULES } from '../config/constants.js';

/**
 * Editable business rules. Values live in BUSINESS_RULES (env defaults) and are
 * overridden by rows in system_settings, so every module reading BUSINESS_RULES
 * picks up changes immediately.
 */
export const SETTING_DEFINITIONS = [
  { key: 'GRACE_PERIOD_MINUTES', label: 'Check-in grace period', unit: 'minutes', min: 5, max: 60, group: 'Bookings', help: 'How long after the start time a driver can still check in before the booking becomes a no-show.' },
  { key: 'MIN_DURATION_MINUTES', label: 'Shortest booking', unit: 'minutes', min: 15, max: 120, group: 'Bookings' },
  { key: 'MAX_DURATION_HOURS', label: 'Longest booking', unit: 'hours', min: 1, max: 12, group: 'Bookings' },
  { key: 'MAX_DAYS_AHEAD', label: 'Book up to', unit: 'days ahead', min: 0, max: 14, group: 'Bookings' },
  { key: 'DAILY_CUTOFF_MINUTES', label: 'Daily cut-off', unit: 'time', min: 6 * 60, max: 23 * 60 + 59, group: 'Bookings', help: 'Bookings must end by this time each day.' },
  { key: 'EXTENSION_CUTOFF_MINUTES', label: 'Latest extension', unit: 'time', min: 6 * 60, max: 23 * 60 + 59, group: 'Bookings', help: 'Drivers can extend once, until this time at the latest, even past the daily cut-off.' },
  { key: 'CAMPUS_CLOSE_MINUTES', label: 'Campus closes', unit: 'time', min: 6 * 60, max: 23 * 60 + 59, group: 'Bookings', help: 'Staff can let a driver stay until this time, never later. Cars still here are reported to staff.' },
  { key: 'LONG_STAY_MINUTES', label: 'Long-stay warning after', unit: 'minutes', min: 15, max: 480, group: 'Bookings', help: 'How long past the booked end a car can stay before staff are asked to contact the driver.' },
  { key: 'WAITLIST_OFFER_MINUTES', label: 'Waitlist offer hold', unit: 'minutes', min: 5, max: 120, group: 'Waitlist', help: 'How long a freed slot is held for the next driver on the waitlist.' },
  { key: 'OVERSTAY_GRACE_MINUTES', label: 'Overstay alert after', unit: 'minutes', min: 5, max: 120, group: 'Bookings', help: 'How long after a booking ends before staff are alerted that the car has not left.' },
  { key: 'CHECKIN_RADIUS_M', label: 'Check-in distance', unit: 'metres', min: 10, max: 150, group: 'Bookings', help: 'How close to their bay a driver\'s phone must be to check in. Phone GPS is usually accurate to 5–20 m, worse under trees.' },
  { key: 'NO_SHOW_STRIKES', label: 'No-shows before a pause', unit: 'in 30 days', min: 0, max: 10, group: 'Bookings', help: 'Drivers who reach this many no-shows can’t book for a while. 0 turns this off.' },
  { key: 'NO_SHOW_COOLDOWN_DAYS', label: 'No-show pause', unit: 'days', min: 1, max: 30, group: 'Bookings' },
  { key: 'MAX_VEHICLES_PER_USER', label: 'Vehicles per driver', unit: 'vehicles', min: 1, max: 10, group: 'Accounts' },
];

const DEFAULTS = Object.fromEntries(SETTING_DEFINITIONS.map((d) => [d.key, BUSINESS_RULES[d.key]]));

export const updateSettingsSchema = z
  .object(
    Object.fromEntries(
      SETTING_DEFINITIONS.map((d) => [d.key, z.number().int().min(d.min, `${d.label} must be at least ${d.min}`).max(d.max, `${d.label} can be at most ${d.max}`).optional()])
    )
  )
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update.');

/** Loads stored overrides into BUSINESS_RULES. Safe to call repeatedly. */
export async function loadSettings() {
  try {
    const rows = await prisma.systemSetting.findMany();
    for (const row of rows) {
      const def = SETTING_DEFINITIONS.find((d) => d.key === row.key);
      const n = Number(row.value);
      if (def && Number.isFinite(n)) BUSINESS_RULES[def.key] = n;
    }
  } catch (err) {
    console.error('[Settings] Could not load stored settings, using defaults:', err.message);
  }
}

export function currentSettings() {
  return SETTING_DEFINITIONS.map((d) => ({ ...d, value: BUSINESS_RULES[d.key], defaultValue: DEFAULTS[d.key] }));
}

/** Rules the driver app needs to show correct limits. */
export function publicRules() {
  return {
    gracePeriodMinutes: BUSINESS_RULES.GRACE_PERIOD_MINUTES,
    minDurationMinutes: BUSINESS_RULES.MIN_DURATION_MINUTES,
    maxDurationHours: BUSINESS_RULES.MAX_DURATION_HOURS,
    maxDaysAhead: BUSINESS_RULES.MAX_DAYS_AHEAD,
    extensionCutoffMinutes: BUSINESS_RULES.EXTENSION_CUTOFF_MINUTES,
    campusCloseMinutes: BUSINESS_RULES.CAMPUS_CLOSE_MINUTES,
    dailyCutoffMinutes: BUSINESS_RULES.DAILY_CUTOFF_MINUTES,
    waitlistOfferMinutes: BUSINESS_RULES.WAITLIST_OFFER_MINUTES,
    maxVehiclesPerUser: BUSINESS_RULES.MAX_VEHICLES_PER_USER,
    checkInRadiusM: BUSINESS_RULES.CHECKIN_RADIUS_M,
  };
}

export async function saveSettings(changes, actorId) {
  const min = changes.MIN_DURATION_MINUTES ?? BUSINESS_RULES.MIN_DURATION_MINUTES;
  const max = changes.MAX_DURATION_HOURS ?? BUSINESS_RULES.MAX_DURATION_HOURS;
  if (min > max * 60) {
    const err = new Error('The shortest booking can’t be longer than the longest booking.');
    err.status = 400;
    throw err;
  }
  const rule = (key) => changes[key] ?? BUSINESS_RULES[key];
  if (rule('DAILY_CUTOFF_MINUTES') > rule('EXTENSION_CUTOFF_MINUTES') || rule('EXTENSION_CUTOFF_MINUTES') > rule('CAMPUS_CLOSE_MINUTES')) {
    const err = new Error('These times must go in order: daily cut-off, latest extension, campus closes.');
    err.status = 400;
    throw err;
  }
  await prisma.$transaction(
    Object.entries(changes).map(([key, value]) =>
      prisma.systemSetting.upsert({
        where: { key },
        update: { value: String(value), updatedBy: actorId },
        create: { key, value: String(value), updatedBy: actorId },
      })
    )
  );
  Object.assign(BUSINESS_RULES, changes);
  return currentSettings();
}
