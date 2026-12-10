import { describe, it, expect } from 'vitest';
import { campusIso, slotFitsVehicle, zoneAllowsVehicle } from '../hooks/useBookingFlow';
import { passState } from '../pages/user/ReservationPassPage';
import { notificationTarget } from '../utils/notifications';
import { statusLabel } from '../constants/status';
import { formatDuration, initialsOf } from '../utils/format';

describe('booking helpers', () => {
  it('converts campus wall-clock time to UTC', () => {
    expect(campusIso('2026-12-11', '09:00')).toBe('2026-12-11T01:00:00.000Z');
  });

  it('matches vehicles to compatible slots', () => {
    const car = { type: 'car' };
    const moto = { type: 'motorcycle' };
    expect(slotFitsVehicle({ vehicleType: 'car' }, car)).toBe(true);
    expect(slotFitsVehicle({ vehicleType: 'pwd' }, car)).toBe(true);
    expect(slotFitsVehicle({ vehicleType: 'motorcycle' }, car)).toBe(false);
    expect(slotFitsVehicle({ vehicleType: 'motorcycle' }, moto)).toBe(true);
    expect(slotFitsVehicle({ vehicleType: 'car' }, moto)).toBe(false);
  });

  it('respects zone vehicle restrictions', () => {
    expect(zoneAllowsVehicle({ allowedVehicleType: 'car' }, { type: 'motorcycle' })).toBe(false);
    expect(zoneAllowsVehicle({ allowedVehicleType: 'mixed' }, { type: 'motorcycle' })).toBe(true);
  });
});

describe('pass actions', () => {
  const start = Date.parse('2026-12-11T01:00:00Z');
  const r = { status: 'reserved', startTime: new Date(start).toISOString(), endTime: new Date(start + 2 * 3600000).toISOString() };

  it('opens check-in 15 minutes before the start', () => {
    expect(passState(r, start - 20 * 60000).canCheckIn).toBe(false);
    expect(passState(r, start - 10 * 60000).canCheckIn).toBe(true);
  });

  it('allows cancelling only before the start', () => {
    expect(passState(r, start - 60000).canCancel).toBe(true);
    expect(passState(r, start + 60000).canCancel).toBe(false);
  });

  it('allows check-out once parked', () => {
    expect(passState({ ...r, status: 'occupied' }, start + 60000).canCheckOut).toBe(true);
  });
});

describe('notification links', () => {
  it('routes each type to the right page', () => {
    expect(notificationTarget({ type: 'reservation_confirmed', data: '{"reservationId":7}' })).toBe('/my-reservations/7');
    expect(notificationTarget({ type: 'vehicle_rejected', data: null })).toBe('/vehicles');
    expect(notificationTarget({ type: 'waitlist_slot_available', data: { slotId: 3, zoneId: 1 } })).toBe('/reserve?zoneId=1&slotId=3');
    expect(notificationTarget({ type: 'announcement', data: null })).toBeNull();
  });
});

describe('formatting', () => {
  it('labels statuses in plain language', () => {
    expect(statusLabel('no_show')).toBe('No-show');
    expect(statusLabel('expired')).toBe('Completed');
  });
  it('formats durations and initials', () => {
    expect(formatDuration('2026-01-01T00:00:00Z', '2026-01-01T01:30:00Z')).toBe('1 h 30 min');
    expect(initialsOf('Maria Clara Santos')).toBe('MS');
  });
});
