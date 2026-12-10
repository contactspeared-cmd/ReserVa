import test from 'node:test';
import assert from 'node:assert/strict';
import { rangesOverlap, overlapWhere } from '../src/utils/overlap.js';

// The same rule backs the double-booking check, extensions, walk-ins and waitlist offers.
test('slot time conflicts', async (t) => {
  const s = '2026-11-20T10:00:00Z';
  const e = '2026-11-20T14:00:00Z';

  await t.test('overlapping windows conflict', () => {
    assert.equal(rangesOverlap('2026-11-20T11:00:00Z', '2026-11-20T13:00:00Z', s, e), true, 'inside');
    assert.equal(rangesOverlap('2026-11-20T08:00:00Z', '2026-11-20T16:00:00Z', s, e), true, 'around');
    assert.equal(rangesOverlap('2026-11-20T09:00:00Z', '2026-11-20T11:00:00Z', s, e), true, 'starts before');
    assert.equal(rangesOverlap('2026-11-20T13:00:00Z', '2026-11-20T15:00:00Z', s, e), true, 'ends after');
  });

  await t.test('back-to-back and separate windows do not conflict', () => {
    assert.equal(rangesOverlap('2026-11-20T08:00:00Z', s, s, e), false);
    assert.equal(rangesOverlap(e, '2026-11-20T16:00:00Z', s, e), false);
    assert.equal(rangesOverlap('2026-11-21T10:00:00Z', '2026-11-21T12:00:00Z', s, e), false);
  });

  await t.test('the database condition encodes the same half-open rule', () => {
    const start = new Date(s);
    const end = new Date(e);
    assert.deepEqual(overlapWhere(start, end), { AND: [{ startTime: { lt: end } }, { endTime: { gt: start } }] });
  });
});
