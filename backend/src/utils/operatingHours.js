import { z } from 'zod';

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function toMinutes(hhmm) {
  const m = HHMM.exec(hhmm.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** Parses "HH:MM - HH:MM" into minutes; returns null when malformed or open >= close. */
export function parseOperatingHours(value) {
  if (typeof value !== 'string') return null;
  const parts = value.split('-').map((s) => s.trim());
  if (parts.length !== 2) return null;
  const open = toMinutes(parts[0]);
  const close = toMinutes(parts[1]);
  if (open === null || close === null || open >= close) return null;
  return { open, close };
}

/** Normalises to "HH:MM - HH:MM". */
export const operatingHoursSchema = z
  .string()
  .trim()
  .refine((v) => parseOperatingHours(v) !== null, {
    message: 'Operating hours must look like "06:00 - 18:00" with opening before closing.',
  })
  .transform((v) => v.split('-').map((s) => s.trim()).join(' - '));
