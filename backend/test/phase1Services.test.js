import test from 'node:test';
import assert from 'node:assert/strict';
import { canTransition, slotStatusFor, TRANSITIONS } from '../src/services/reservationStatusService.js';
import { toCsv, buildReservationFilter, updateReservationStatusSchema } from '../src/controllers/reservationController.js';
import { updateSlotSchema } from '../src/controllers/slotController.js';
import { staffReservationsQuerySchema, updateStaffZoneSchema } from '../src/controllers/staffController.js';
import { parseOperatingHours, operatingHoursSchema } from '../src/utils/operatingHours.js';
import { manilaDayRange, isIsoDate } from '../src/utils/time.js';
import { countSlots } from '../src/utils/slotStats.js';

test('reservation status transitions', async (t) => {
  await t.test('allows the normal lifecycle', () => {
    assert.ok(canTransition('reserved', 'occupied'));
    assert.ok(canTransition('reserved', 'cancelled'));
    assert.ok(canTransition('reserved', 'no_show'));
    assert.ok(canTransition('occupied', 'expired'));
  });

  await t.test('blocks reviving or skipping states', () => {
    assert.equal(canTransition('expired', 'occupied'), false);
    assert.equal(canTransition('cancelled', 'reserved'), false);
    assert.equal(canTransition('occupied', 'cancelled'), false);
    assert.equal(canTransition('no_show', 'occupied'), false);
    assert.equal(canTransition('bogus', 'occupied'), false);
  });

  await t.test('terminal states have no exits', () => {
    for (const s of ['expired', 'cancelled', 'no_show']) assert.deepEqual(TRANSITIONS[s], []);
  });

  await t.test('slot follows the reservation', () => {
    assert.equal(slotStatusFor('occupied'), 'occupied');
    for (const s of ['expired', 'cancelled', 'no_show']) assert.equal(slotStatusFor(s), 'available');
  });

  await t.test('admin status schema no longer accepts "reserved"', () => {
    assert.equal(updateReservationStatusSchema.safeParse({ status: 'reserved' }).success, false);
    assert.equal(updateReservationStatusSchema.safeParse({ status: 'no_show', reason: 'x' }).success, true);
  });
});

test('slot update schema keeps slotNumber (rename bug)', () => {
  const parsed = updateSlotSchema.parse({ slotNumber: ' A1-07 ', vehicleType: 'car' });
  assert.equal(parsed.slotNumber, 'A1-07');
  assert.equal(updateSlotSchema.safeParse({ status: 'occupied' }).success, false);
});

test('reservation filter', async (t) => {
  await t.test('searches reference codes', () => {
    const where = buildReservationFilter({ search: 'WMSU-RES' });
    assert.ok(where.OR.some((c) => c.referenceCode));
  });
  await t.test('date range is a Manila calendar day', () => {
    const where = buildReservationFilter({ date: '2026-03-05' });
    assert.equal(where.startTime.gte.toISOString(), '2026-03-04T16:00:00.000Z');
    assert.equal(where.startTime.lt.toISOString(), '2026-03-05T16:00:00.000Z');
  });
  await t.test('staff query schema rejects arrays and bad dates', () => {
    assert.equal(staffReservationsQuerySchema.safeParse({ search: ['a', 'b'] }).success, false);
    assert.equal(staffReservationsQuerySchema.safeParse({ date: '05/03/2026' }).success, false);
    const ok = staffReservationsQuerySchema.parse({});
    assert.equal(ok.page, 1);
    assert.equal(ok.pageSize, 25);
  });
});

test('operating hours', () => {
  assert.deepEqual(parseOperatingHours('06:00 - 18:00'), { open: 360, close: 1080 });
  assert.equal(parseOperatingHours('18:00 - 06:00'), null);
  assert.equal(parseOperatingHours('anytime'), null);
  assert.equal(operatingHoursSchema.parse('6:00-18:00'.replace('6', '06')), '06:00 - 18:00');
  assert.equal(updateStaffZoneSchema.safeParse({ operatingHours: 'abc' }).success, false);
});

test('time helpers', () => {
  assert.ok(isIsoDate('2026-12-10'));
  assert.equal(isIsoDate('2026-1-1'), false);
  const { start, end } = manilaDayRange('2026-12-10');
  assert.equal(end - start, 24 * 3600 * 1000);
});

test('countSlots', () => {
  const stats = countSlots([
    { status: 'available', vehicleType: 'car' },
    { status: 'maintenance', vehicleType: 'motorcycle' },
    { status: 'occupied', vehicleType: 'pwd' },
  ]);
  assert.equal(stats.total, 3);
  assert.equal(stats.available, 1);
  assert.equal(stats.maintenance, 1);
  assert.equal(stats.motorcycle, 1);
  assert.equal(stats.pwd, 1);
});

test('CSV export escapes quotes and formula injection', () => {
  const csv = toCsv(['A', 'B'], [['=SUM(1)', 'say "hi"']]);
  const [, row] = csv.split('\r\n');
  assert.equal(row, `"'=SUM(1)","say ""hi"""`);
});
