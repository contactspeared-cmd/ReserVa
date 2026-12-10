import { it, expect } from 'vitest';
import { notificationTarget } from '../utils/notifications';
import { passState } from '../pages/user/ReservationPassPage';

it('staff alerts open the check-in desk, not a driver’s pass', () => {
  const data = { reservationId: 7, referenceCode: 'WMSU-RES-AB', zoneId: 3 };
  expect(notificationTarget({ type: 'staff_overstay', data })).toBe('/staff/check-in?q=WMSU-RES-AB&zone=3');
  expect(notificationTarget({ type: 'reservation_overstay', data })).toBe('/my-reservations/7');
});

it('a driver kept waiting by another car gets their grace period back', () => {
  const now = Date.now();
  const r = { status: 'reserved', startTime: now - 30 * 60000, endTime: now + 60 * 60000 };
  expect(passState(r, now, 15).canCheckIn).toBe(false);
  expect(passState({ ...r, graceFrom: now - 60000 }, now, 15).canCheckIn).toBe(true);
});

it('an overstaying driver can extend or check out', () => {
  const now = Date.now();
  const s = passState({ status: 'overstay', startTime: now - 7200000, endTime: now - 60000 }, now, 15);
  expect([s.canExtend, s.canCheckOut, s.canCheckIn]).toEqual([true, true, false]);
});
