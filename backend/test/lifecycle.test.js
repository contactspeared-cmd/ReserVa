import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deriveSlotStatus, timingError, canTransition } from '../src/services/reservationStatusService.js';
import { generateReferenceCode, withReferenceCode } from '../src/utils/referenceCode.js';
import { blockingWhere } from '../src/utils/overlap.js';
import { BUSINESS_RULES } from '../src/config/constants.js';

const t = (min) => new Date(Date.UTC(2026, 0, 5, 2, 0) + min * 60000);

test('slot status follows all bookings: cancelling a future one keeps a parked car occupied', () => {
  const parked = { status: 'occupied', startTime: t(-60), endTime: t(30) };
  assert.equal(deriveSlotStatus('occupied', [parked], t(0)), 'occupied');
  assert.equal(deriveSlotStatus('available', [{ status: 'reserved', startTime: t(-5), endTime: t(60) }], t(0)), 'reserved');
  assert.equal(deriveSlotStatus('reserved', [{ status: 'reserved', startTime: t(60), endTime: t(120) }], t(0)), 'available');
  assert.equal(deriveSlotStatus('maintenance', [parked], t(0)), 'maintenance');
  assert.equal(deriveSlotStatus('occupied', [{ status: 'overstay', startTime: t(-120), endTime: t(-10) }], t(0)), 'occupied');
});

test('check-in window is start − grace … start + grace; no-show only after grace', () => {
  const g = BUSINESS_RULES.GRACE_PERIOD_MINUTES;
  const r = { startTime: t(0), endTime: t(120) };
  assert.equal(timingError(r, 'occupied', t(-g - 1)).code, 'CHECKIN_TOO_EARLY');
  assert.equal(timingError(r, 'occupied', t(-g + 1)), null);
  assert.equal(timingError(r, 'occupied', t(g + 1)).code, 'CHECKIN_TOO_LATE');
  assert.equal(timingError(r, 'no_show', t(g - 1)).code, 'NO_SHOW_TOO_EARLY');
  assert.equal(timingError(r, 'no_show', t(g + 1)), null);
});

test('overstay transitions', () => {
  assert.ok(canTransition('occupied', 'overstay'));
  assert.ok(canTransition('overstay', 'expired'));
  assert.ok(!canTransition('overstay', 'occupied'));
});

test('reference codes are well-formed, unambiguous and retried on collision', async () => {
  const code = generateReferenceCode('RES');
  assert.match(code, /^WMSU-RES-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
  let calls = 0;
  const out = await withReferenceCode('RES', async (c) => {
    calls += 1;
    if (calls < 3) throw Object.assign(new Error('dup'), { code: 'P2002', meta: { target: ['referenceCode'] } });
    return c;
  });
  assert.equal(calls, 3);
  assert.match(out, /^WMSU-RES-/);
  await assert.rejects(withReferenceCode('RES', async () => { throw new Error('other'); }), /other/);
});

test('an overstaying car blocks bookings starting soon, not later ones', () => {
  const now = t(0);
  const soon = blockingWhere(t(10), t(60), now);
  const later = blockingWhere(t(180), t(240), now);
  assert.ok(soon.OR.some((c) => c.status === 'overstay'));
  assert.ok(!later.OR.some((c) => c.status === 'overstay'));
});
