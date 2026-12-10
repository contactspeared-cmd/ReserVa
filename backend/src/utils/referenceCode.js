import crypto from 'crypto';

// Crockford base32: no I, L, O or U, so codes read aloud or typed from a
// screen can't be confused (0/O, 1/I/L).
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Random code like "WMSU-RES-7K2M-9QXD" from a cryptographic source (40 bits). */
export function generateReferenceCode(kind = 'RES') {
  const bytes = crypto.randomBytes(8);
  let body = '';
  for (let i = 0; i < 8; i += 1) body += ALPHABET[bytes[i] % 32];
  return `WMSU-${kind}-${body.slice(0, 4)}-${body.slice(4)}`;
}

/** True when a Prisma error is a unique clash on referenceCode. */
export function isReferenceCollision(err) {
  if (err?.code !== 'P2002') return false;
  const target = err.meta?.target;
  return Array.isArray(target) ? target.includes('referenceCode') : String(target || '').includes('reference');
}

/**
 * Runs `create(code)` with a fresh code, retrying on the (astronomically
 * rare) clash instead of surfacing a 500.
 */
export async function withReferenceCode(kind, create, attempts = 4) {
  let lastErr;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await create(generateReferenceCode(kind));
    } catch (err) {
      if (!isReferenceCollision(err)) throw err;
      lastErr = err;
    }
  }
  throw lastErr;
}
