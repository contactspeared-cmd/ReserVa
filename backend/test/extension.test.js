import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extensionError } from '../src/controllers/reservationController.js';
import { longStayFrom } from '../src/services/stayService.js';
import { BUSINESS_RULES } from '../src/config/constants.js';

const manila = (t, day = '10') => new Date(`2026-12-${day}T${t}:00+08:00`);
Object.assign(BUSINESS_RULES, { EXTENSION_CUTOFF_MINUTES: 1080, CAMPUS_CLOSE_MINUTES: 1200, LONG_STAY_MINUTES: 120 });

test('a booking that ends at closing time can still extend to 6 PM, never overnight', () => {
  assert.equal(extensionError(manila('14:00'), manila('18:00')), null);
  assert.match(extensionError(manila('14:00'), manila('18:15')), /6:00 PM/);
  assert.ok(extensionError(manila('14:00'), manila('06:00', '11')));
});

test('staff step in 2 hours after the booked end, and by 8 PM at the latest', () => {
  const startTime = manila('09:00');
  const r = { startTime, originalEndTime: manila('12:00'), endTime: manila('13:00') };
  assert.deepEqual(longStayFrom(r), manila('14:00'));
  assert.deepEqual(longStayFrom({ startTime, endTime: manila('12:00') }), manila('14:00'));
  assert.deepEqual(longStayFrom({ ...r, endTime: manila('16:00'), stayDecision: 'allow' }), manila('16:00'));
  assert.deepEqual(longStayFrom({ startTime, endTime: manila('19:30') }), manila('20:00'));
});

test('faculty may park until campus closes, and staff are not asked before then', async () => {
  const { validateReservationTimeWindow } = await import('../src/controllers/reservationController.js');
  BUSINESS_RULES.DAILY_CUTOFF_MINUTES = 960;
  const hours = '05:30 - 21:00';
  const faculty = { isFaculty: true };
  assert.equal(validateReservationTimeWindow(hours, manila('15:00'), manila('19:00')).valid, false);
  assert.equal(validateReservationTimeWindow(hours, manila('15:00'), manila('19:00'), faculty).valid, true);
  assert.equal(validateReservationTimeWindow(hours, manila('15:00'), manila('20:30'), faculty).valid, false);
  assert.equal(extensionError(manila('14:00'), manila('20:00'), faculty), null);
  assert.deepEqual(longStayFrom({ startTime: manila('09:00'), endTime: manila('10:00'), user: faculty }), manila('20:00'));
});
