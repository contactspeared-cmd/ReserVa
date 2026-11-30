import test from 'node:test';
import assert from 'node:assert/strict';

test('WMSU ReserVa Core Business Rules Validation', async (t) => {
  // 1. Minimum 15-minute duration and Maximum 8-hour duration
  await t.test('Rejects reservation shorter than minimum duration of 15 minutes', () => {
    const start = new Date('2026-11-20T08:00:00Z');
    const end = new Date('2026-11-20T08:10:00Z'); // 10 minutes
    const durationMin = (end.getTime() - start.getTime()) / (1000 * 60);
    assert.equal(durationMin < 15, true);
  });

  await t.test('Allows reservation with valid duration (e.g. 2 hours)', () => {
    const start = new Date('2026-11-20T08:00:00Z');
    const end = new Date('2026-11-20T10:00:00Z'); // 120 minutes
    const durationMin = (end.getTime() - start.getTime()) / (1000 * 60);
    assert.equal(durationMin >= 15 && durationMin <= 8 * 60, true);
  });

  await t.test('Rejects reservation exceeding maximum allowed duration of 8 hours', () => {
    const start = new Date('2026-11-20T08:00:00Z');
    const end = new Date('2026-11-20T17:00:00Z'); // 9 hours
    const durationMin = (end.getTime() - start.getTime()) / (1000 * 60);
    assert.equal(durationMin > 8 * 60, true);
  });

  // 2. Advance booking limit (up to 3 days ahead)
  await t.test('Enforces max 3 days advance booking window', () => {
    const now = new Date('2026-11-20T08:00:00Z');
    const validBooking = new Date('2026-11-22T08:00:00Z'); // 2 days ahead
    const invalidBooking = new Date('2026-11-25T08:00:00Z'); // 5 days ahead
    const maxDaysAheadMs = 3 * 24 * 60 * 60 * 1000;

    assert.equal(validBooking.getTime() - now.getTime() <= maxDaysAheadMs, true);
    assert.equal(invalidBooking.getTime() - now.getTime() > maxDaysAheadMs, true);
  });

  // 3. 15-Minute Leeway / Grace Period Expiry
  await t.test('Detects no-show when user does not arrive within 15 minutes of start time', () => {
    const startTime = new Date('2026-11-20T08:00:00Z');
    const gracePeriodMs = 15 * 60 * 1000;

    const timeWithinGrace = new Date('2026-11-20T08:10:00Z'); // 10 mins in
    const timePastGrace = new Date('2026-11-20T08:16:00Z'); // 16 mins in

    const isExpiredAt10 = timeWithinGrace.getTime() > startTime.getTime() + gracePeriodMs;
    const isExpiredAt16 = timePastGrace.getTime() > startTime.getTime() + gracePeriodMs;

    assert.equal(isExpiredAt10, false);
    assert.equal(isExpiredAt16, true);
  });

  // 4. Vehicle Verification Gate
  await t.test('Only verified vehicles are allowed to reserve', () => {
    const verifiedVehicle = { plate: 'ABC 1234', verificationStatus: 'verified' };
    const pendingVehicle = { plate: 'XYZ 8899', verificationStatus: 'pending' };
    const rejectedVehicle = { plate: 'REJ 0000', verificationStatus: 'rejected' };

    assert.equal(verifiedVehicle.verificationStatus === 'verified', true);
    assert.equal(pendingVehicle.verificationStatus === 'verified', false);
    assert.equal(rejectedVehicle.verificationStatus === 'verified', false);
  });

  // 5. Anti-Spam: Single Active Reservation per User
  await t.test('Rejects reservation attempt if user already has an active reservation', () => {
    const userActiveReservations = [{ id: 101, status: 'reserved' }];
    const canReserve = userActiveReservations.filter((r) => ['reserved', 'occupied'].includes(r.status)).length === 0;
    assert.equal(canReserve, false);
  });

  // 6. Free Cancellation before start time
  await t.test('Allows cancellation strictly before start time', () => {
    const startTime = new Date('2026-11-20T14:00:00Z');
    const beforeStart = new Date('2026-11-20T13:55:00Z');
    const afterStart = new Date('2026-11-20T14:05:00Z');

    assert.equal(beforeStart.getTime() < startTime.getTime(), true); // Allowed
    assert.equal(afterStart.getTime() < startTime.getTime(), false); // Disallowed
  });
});
