import test from 'node:test';
import assert from 'node:assert/strict';
import { walkInSchema, vehicleLookupQuerySchema, staffLookupQuerySchema } from '../src/controllers/staffController.js';

test('staff desk validation', async (t) => {
  await t.test('walk-in needs a vehicle and a sensible duration', () => {
    assert.equal(walkInSchema.safeParse({ vehicleId: 1, durationMinutes: 120 }).success, true);
    assert.equal(walkInSchema.safeParse({ vehicleId: 1, durationMinutes: 5 }).success, false);
    assert.equal(walkInSchema.safeParse({ vehicleId: 1, durationMinutes: 9 * 60 }).success, false);
    assert.equal(walkInSchema.safeParse({ durationMinutes: 60 }).success, false);
  });
  await t.test('lookups need at least two characters', () => {
    assert.equal(vehicleLookupQuerySchema.safeParse({ plate: 'A' }).success, false);
    assert.equal(staffLookupQuerySchema.safeParse({ q: 'WMSU-RES' }).success, true);
  });
});
