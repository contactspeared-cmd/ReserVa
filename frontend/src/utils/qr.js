/**
 * QR codes hold a link to the check-in desk, so a guard can also scan them with
 * the phone's normal camera. The desk's own scanner reads the code out of it.
 */
const deskUrl = (key, value) => `${window.location.origin}/staff/check-in?${key}=${encodeURIComponent(value)}`;
export const passQr = (referenceCode) => deskUrl('q', referenceCode);
export const bayQr = (token) => deskUrl('bay', token);

/** What was scanned: { bay } for a sticker, { q } for a pass (old plain codes work too). */
export function parseScan(text) {
  let code = String(text || '').trim();
  try {
    const params = new URL(code).searchParams;
    code = params.get('bay') || params.get('q') || code;
  } catch {
    // Not a link: an older code.
  }
  return code.startsWith('RVBAY1.') ? { bay: code } : { q: code };
}
