import { useEffect, useState } from 'react';
import { api } from '../services/api';

/**
 * Booking limits set by administrators (Settings page). Defaults match the
 * server's defaults so the UI is correct even before /api/rules responds.
 * Plain-object reads (RULES.x) are used by non-React helpers; useRules() re-renders.
 */
export const RULES = {
  gracePeriodMinutes: 15,
  minDurationMinutes: 15,
  maxDurationHours: 8,
  maxDaysAhead: 3,
  dailyCutoffMinutes: 16 * 60,
  extensionCutoffMinutes: 18 * 60,
  campusCloseMinutes: 20 * 60,
  waitlistOfferMinutes: 20,
  maxVehiclesPerUser: 3,
  checkInRadiusM: 30,
};

// What the server sent, before the signed-in account's privileges are applied.
let base = { ...RULES };
let faculty = false;
const listeners = new Set();

function publish() {
  Object.assign(RULES, base);
  // Faculty may book and stay until campus closes.
  if (faculty) RULES.dailyCutoffMinutes = RULES.extensionCutoffMinutes = base.campusCloseMinutes;
  listeners.forEach((fn) => fn({ ...RULES }));
}

/** Called when the signed-in account changes. */
export function setFaculty(value) {
  faculty = Boolean(value);
  publish();
}

let loading = null;

export function loadRules() {
  if (!loading) {
    loading = api
      .getPublicRules()
      .then((res) => {
        base = { ...base, ...(res.rules || {}) };
        publish();
      })
      .catch(() => {
        loading = null; // retry on next call; defaults stay in place
      });
  }
  return loading;
}

export function useRules() {
  const [rules, setRules] = useState({ ...RULES });
  useEffect(() => {
    listeners.add(setRules);
    loadRules();
    return () => listeners.delete(setRules);
  }, []);
  return rules;
}

export function cutoffLabel(minutes = RULES.dailyCutoffMinutes) {
  const h = Math.floor(minutes / 60);
  const m = String(minutes % 60).padStart(2, '0');
  return `${h % 12 || 12}:${m} ${h >= 12 ? 'PM' : 'AM'}`;
}
