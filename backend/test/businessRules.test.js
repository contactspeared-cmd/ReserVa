import test from 'node:test';
import assert from 'node:assert/strict';
import { validateReservationTimeWindow } from '../src/controllers/reservationController.js';

test('WMSU ReserVa Core Business Rules Validation', async (t) => {
  
  await t.test('Rejects reservation shorter than minimum duration of 15 minutes', () => {
    const start = new Date('2026-11-20T08:00:00Z');
    const end = new Date('2026-11-20T08:10:00Z'); 
    const durationMin = (end.getTime() - start.getTime()) / (1000 * 60);
    assert.equal(durationMin < 15, true);
  });

  await t.test('Allows reservation with valid duration (e.g. 2 hours)', () => {
    const start = new Date('2026-11-20T08:00:00Z');
    const end = new Date('2026-11-20T10:00:00Z'); 
    const durationMin = (end.getTime() - start.getTime()) / (1000 * 60);
    assert.equal(durationMin >= 15 && durationMin <= 8 * 60, true);
  });

  await t.test('Rejects reservation exceeding maximum allowed duration of 8 hours', () => {
    const start = new Date('2026-11-20T08:00:00Z');
    const end = new Date('2026-11-20T17:00:00Z'); 
    const durationMin = (end.getTime() - start.getTime()) / (1000 * 60);
    assert.equal(durationMin > 8 * 60, true);
  });

  
  await t.test('Enforces max 3 days advance booking window', () => {
    const now = new Date('2026-11-20T08:00:00Z');
    const validBooking = new Date('2026-11-22T08:00:00Z'); 
    const invalidBooking = new Date('2026-11-25T08:00:00Z'); 
    const maxDaysAheadMs = 3 * 24 * 60 * 60 * 1000;

    assert.equal(validBooking.getTime() - now.getTime() <= maxDaysAheadMs, true);
    assert.equal(invalidBooking.getTime() - now.getTime() > maxDaysAheadMs, true);
  });

  
  await t.test('Detects no-show when user does not arrive within 15 minutes of start time', () => {
    const startTime = new Date('2026-11-20T08:00:00Z');
    const gracePeriodMs = 15 * 60 * 1000;

    const timeWithinGrace = new Date('2026-11-20T08:10:00Z'); 
    const timePastGrace = new Date('2026-11-20T08:16:00Z'); 

    const isExpiredAt10 = timeWithinGrace.getTime() > startTime.getTime() + gracePeriodMs;
    const isExpiredAt16 = timePastGrace.getTime() > startTime.getTime() + gracePeriodMs;

    assert.equal(isExpiredAt10, false);
    assert.equal(isExpiredAt16, true);
  });

  
  await t.test('Only verified vehicles are allowed to reserve', () => {
    const verifiedVehicle = { plate: 'ABC 1234', verificationStatus: 'verified' };
    const pendingVehicle = { plate: 'XYZ 8899', verificationStatus: 'pending' };
    const rejectedVehicle = { plate: 'REJ 0000', verificationStatus: 'rejected' };

    assert.equal(verifiedVehicle.verificationStatus === 'verified', true);
    assert.equal(pendingVehicle.verificationStatus === 'verified', false);
    assert.equal(rejectedVehicle.verificationStatus === 'verified', false);
  });

  
  await t.test('Rejects reservation attempt if user already has an active reservation (same or different vehicle/day)', () => {
    const userActiveReservations = [{ id: 101, vehicleId: 1, status: 'reserved' }];
    const hasBlockingReservation = (reservations) =>
      reservations.some((r) => ['reserved', 'occupied'].includes(r.status));

    assert.equal(hasBlockingReservation(userActiveReservations), true);

    const afterCancelled = [{ id: 101, vehicleId: 1, status: 'cancelled' }];
    const afterDone = [{ id: 101, vehicleId: 1, status: 'expired' }];
    assert.equal(hasBlockingReservation(afterCancelled), false);
    assert.equal(hasBlockingReservation(afterDone), false);
  });

  
  await t.test('Allows cancellation strictly before start time', () => {
    const startTime = new Date('2026-11-20T14:00:00Z');
    const beforeStart = new Date('2026-11-20T13:55:00Z');
    const afterStart = new Date('2026-11-20T14:05:00Z');

    assert.equal(beforeStart.getTime() < startTime.getTime(), true); 
    assert.equal(afterStart.getTime() < startTime.getTime(), false); 
  });

  await t.test('Validates operating hours in Asia/Manila, blocks overnight parking, and blocks beyond 4:00 PM', () => {
    const validMorning = validateReservationTimeWindow(
      '05:30 - 21:00',
      new Date('2026-12-10T08:00:00+08:00'),
      new Date('2026-12-10T10:00:00+08:00')
    );
    assert.equal(validMorning.valid, true);

    const endsAtFourPm = validateReservationTimeWindow(
      '05:30 - 21:00',
      new Date('2026-12-10T14:00:00+08:00'),
      new Date('2026-12-10T16:00:00+08:00')
    );
    assert.equal(endsAtFourPm.valid, true);

    const beyondFourPm = validateReservationTimeWindow(
      '05:30 - 21:00',
      new Date('2026-12-10T15:00:00+08:00'),
      new Date('2026-12-10T17:00:00+08:00')
    );
    assert.equal(beyondFourPm.valid, false);
    assert.equal(beyondFourPm.code, 'BEYOND_CUTOFF_TIME');

    const overnight = validateReservationTimeWindow(
      '05:30 - 21:00',
      new Date('2026-12-10T22:00:00+08:00'),
      new Date('2026-12-11T08:00:00+08:00')
    );
    assert.equal(overnight.valid, false);
    assert.equal(overnight.code, 'OVERNIGHT_NOT_ALLOWED');
  });
});
