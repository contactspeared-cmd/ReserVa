import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyPresence } from '../src/controllers/reservationController.js';

const slot = { id: 7, slotNumber: 'A1-07', latitude: 6.9128, longitude: 122.0607 };
const at = (metres, accuracy = 8) => ({ lat: slot.latitude + metres / 111320, lng: slot.longitude, accuracy });
const code = (c) => (e) => e.code === c;

test('self check-in needs a GPS fix near the bay', () => {
  assert.equal(verifyPresence(slot, { position: at(5) }).method, 'self_geo');
  assert.throws(() => verifyPresence(slot, {}), code('LOCATION_REQUIRED'));
  assert.throws(() => verifyPresence(slot), code('LOCATION_REQUIRED'));
  assert.throws(() => verifyPresence(slot, { position: at(300) }), code('TOO_FAR_FROM_BAY'));
  assert.throws(() => verifyPresence(slot, { position: at(300, 1e9) }), code('LOCATION_INACCURATE'));
});
