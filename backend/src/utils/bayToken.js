import crypto from 'crypto';

// Signs the QR sticker printed on each bay. Set BAY_QR_SECRET in production so
// stickers stay valid across deploys; dev falls back to the JWT secret.
function secret() {
  const s = process.env.BAY_QR_SECRET || process.env.JWT_SECRET;
  if (!s) throw new Error('BAY_QR_SECRET (or JWT_SECRET) must be set to sign bay QR codes.');
  return s;
}

const mac = (slotId) => crypto.createHmac('sha256', secret()).update(`bay:${slotId}`).digest('base64url').slice(0, 16);

/** Sticker payload, e.g. "RVBAY1.42.x9F…". */
export function signBayToken(slotId) {
  return `RVBAY1.${slotId}.${mac(slotId)}`;
}

/** Returns the slot id for a genuine sticker, otherwise null. */
export function verifyBayToken(token) {
  const m = /^RVBAY1\.(\d+)\.([A-Za-z0-9_-]{16})$/.exec(String(token || '').trim());
  if (!m) return null;
  const slotId = Number(m[1]);
  const expected = Buffer.from(mac(slotId));
  const given = Buffer.from(m[2]);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given) ? slotId : null;
}
