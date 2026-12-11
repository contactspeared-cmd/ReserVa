import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveReportRange } from '../src/controllers/adminToolsController.js';

// 2026-12-11 12:00 in Asia/Manila
const now = new Date('2026-12-11T04:00:00Z');

test('report range presets', async (t) => {
  await t.test('today is a single day', () => {
    assert.deepEqual(resolveReportRange({ range: 'today', now }), { from: '2026-12-11', to: '2026-12-11' });
  });

  await t.test('week covers the last 7 days', () => {
    assert.deepEqual(resolveReportRange({ range: 'week', now }), { from: '2026-12-05', to: '2026-12-11' });
  });

  await t.test('month starts on the 1st', () => {
    assert.deepEqual(resolveReportRange({ range: 'month', now }), { from: '2026-12-01', to: '2026-12-11' });
  });

  await t.test('year starts on January 1st', () => {
    assert.deepEqual(resolveReportRange({ range: 'year', now }), { from: '2026-01-01', to: '2026-12-11' });
  });

  await t.test('all-time has no fixed start', () => {
    const range = resolveReportRange({ range: 'all', now });
    assert.equal(range.from, null);
    assert.equal(range.to, '2026-12-11');
  });

  await t.test('custom keeps valid dates', () => {
    assert.deepEqual(resolveReportRange({ range: 'custom', from: '2026-11-01', to: '2026-11-30', now }), {
      from: '2026-11-01',
      to: '2026-11-30',
    });
  });

  await t.test('custom falls back to the last 30 days for invalid dates', () => {
    assert.deepEqual(resolveReportRange({ range: 'custom', from: 'nope', to: '', now }), {
      from: '2026-11-12',
      to: '2026-12-11',
    });
  });
});
