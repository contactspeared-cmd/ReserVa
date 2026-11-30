import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * The standard mathematical SQL interval overlap predicate:
 * existing.start_time < new.end_time AND existing.end_time > new.start_time
 */
function isOverlapping(existingStart, existingEnd, newStart, newEnd) {
  return existingStart < newEnd && existingEnd > newStart;
}

test('Conflict Prevention Logic - Interval Overlap Predicate', async (t) => {
  const reqStart = new Date('2026-11-20T10:00:00Z');
  const reqEnd = new Date('2026-11-20T14:00:00Z');

  await t.test('detects overlap when existing booking is strictly inside requested window', () => {
    const existingStart = new Date('2026-11-20T11:00:00Z');
    const existingEnd = new Date('2026-11-20T13:00:00Z');
    assert.equal(isOverlapping(existingStart, existingEnd, reqStart, reqEnd), true);
  });

  await t.test('detects overlap when existing booking encompasses requested window', () => {
    const existingStart = new Date('2026-11-20T08:00:00Z');
    const existingEnd = new Date('2026-11-20T16:00:00Z');
    assert.equal(isOverlapping(existingStart, existingEnd, reqStart, reqEnd), true);
  });

  await t.test('detects overlap when existing booking starts before and ends during requested window', () => {
    const existingStart = new Date('2026-11-20T09:00:00Z');
    const existingEnd = new Date('2026-11-20T11:00:00Z');
    assert.equal(isOverlapping(existingStart, existingEnd, reqStart, reqEnd), true);
  });

  await t.test('detects overlap when existing booking starts during and ends after requested window', () => {
    const existingStart = new Date('2026-11-20T13:00:00Z');
    const existingEnd = new Date('2026-11-20T15:00:00Z');
    assert.equal(isOverlapping(existingStart, existingEnd, reqStart, reqEnd), true);
  });

  await t.test('allows back-to-back reservation (existing ends exactly when new starts)', () => {
    const existingStart = new Date('2026-11-20T08:00:00Z');
    const existingEnd = new Date('2026-11-20T10:00:00Z'); // ends exactly at 10:00
    assert.equal(isOverlapping(existingStart, existingEnd, reqStart, reqEnd), false);
  });

  await t.test('allows back-to-back reservation (new ends exactly when existing starts)', () => {
    const existingStart = new Date('2026-11-20T14:00:00Z'); // starts exactly at 14:00
    const existingEnd = new Date('2026-11-20T16:00:00Z');
    assert.equal(isOverlapping(existingStart, existingEnd, reqStart, reqEnd), false);
  });

  await t.test('allows disjoint reservation completely in the past', () => {
    const existingStart = new Date('2026-11-20T06:00:00Z');
    const existingEnd = new Date('2026-11-20T08:00:00Z');
    assert.equal(isOverlapping(existingStart, existingEnd, reqStart, reqEnd), false);
  });

  await t.test('allows disjoint reservation completely in the future', () => {
    const existingStart = new Date('2026-11-20T15:00:00Z');
    const existingEnd = new Date('2026-11-20T17:00:00Z');
    assert.equal(isOverlapping(existingStart, existingEnd, reqStart, reqEnd), false);
  });
});
