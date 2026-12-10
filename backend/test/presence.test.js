import { test } from 'node:test';
import assert from 'node:assert/strict';
process.env.BAY_QR_SECRET ||= 'test-secret';
const { verifyPresence } = await import('../src/controllers/reservationController.js');
const { signBayToken } = await import('../src/utils/bayToken.js');
const { BUSINESS_RULES } = await import('../src/config/constants.js');

const slot = { id: 7, slotNumber: 'A1-07', latitude: 6.9128, longitude: 122.0607 };
const at = (metres, accuracy = 8) => ({ lat: slot.latitude + metres / 111320, lng: slot.longitude, accuracy });
const code = (c) => (e) => e.code === c;

test('self check-in needs a nearby GPS fix and the sticker of the booked bay', () => {
  const bayToken = signBayToken(7);
  assert.equal(verifyPresence(slot, { position: at(5), bayToken }).method, 'self_geo_qr');
  assert.throws(() => verifyPresence(slot, { bayToken }), code('LOCATION_REQUIRED'));
  assert.throws(() => verifyPresence(slot, { position: at(300), bayToken }), code('TOO_FAR_FROM_BAY'));
  assert.throws(() => verifyPresence(slot, { position: at(300, 1e9), bayToken }), code('LOCATION_INACCURATE'));
  assert.throws(() => verifyPresence(slot, { position: at(5) }), code('BAY_QR_REQUIRED'));
  assert.throws(() => verifyPresence(slot, { position: at(5), bayToken: signBayToken(8) }), code('WRONG_BAY'));
  assert.throws(() => verifyPresence(slot, { position: at(5), bayToken: 'RVBAY1.7.AAAAAAAAAAAAAAAA' }), code('BAY_QR_INVALID'));
});

test('the sticker can be switched off in settings', () => {
  const before = BUSINESS_RULES.REQUIRE_BAY_QR;
  BUSINESS_RULES.REQUIRE_BAY_QR = 0;
  assert.equal(verifyPresence(slot, { position: at(5) }).method, 'self_geo');
  BUSINESS_RULES.REQUIRE_BAY_QR = before;
});
