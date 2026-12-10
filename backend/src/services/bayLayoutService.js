import prisma from '../prisma.js';

/**
 * Where each campus's parking bays sit on the map. Bay rows ("strips") were
 * traced from satellite imagery: the row's first front corner, the compass
 * bearing the bays run along, the side the bays extend into and how many fit.
 * Slots are dealt into rows of their kind in (layoutRow, layoutCol) order and
 * each slot's centre is stored on the slot, so every client (map, navigation,
 * geofenced check-in) uses the same position.
 */
export const BAY_SIZE = {
  car: { width: 2.5, depth: 5.0 },
  motorcycle: { width: 1.0, depth: 2.2 },
};

export const CAMPUS_LAYOUTS = {
  // Campus A: University Parking Lot west of the College of Education. The open
  // dirt lot is the aisle; rows run along both edges and under the tree canopy.
  A: [
    { id: 'A-lot-east', kind: 'car', origin: { lat: 6.912943, lng: 122.0608429 }, bearing: 180, side: 'left', count: 10 },
    { id: 'A-lot-west', kind: 'car', origin: { lat: 6.9129564, lng: 122.0607362 }, bearing: 180, side: 'right', count: 11 },
    { id: 'A-trees-east', kind: 'car', origin: { lat: 6.9129231, lng: 122.0609333 }, bearing: 180, side: 'right', count: 10 },
    { id: 'A-trees-west', kind: 'car', origin: { lat: 6.9129497, lng: 122.0606458 }, bearing: 180, side: 'left', count: 9 },
    { id: 'A-trees-southwest-moto', kind: 'motorcycle', origin: { lat: 6.9127236, lng: 122.0605757 }, bearing: 90, side: 'left', count: 10 },
  ],
  // Campus B: paved lot south of the CSM building and the service court east of it.
  B: [
    { id: 'B-lot-row1', kind: 'car', origin: { lat: 6.912674, lng: 122.0630752 }, bearing: 123.4, side: 'right', count: 10 },
    { id: 'B-lot-row2', kind: 'car', origin: { lat: 6.9127188, lng: 122.0631049 }, bearing: 123.4, side: 'left', count: 10 },
    { id: 'B-lot-row3', kind: 'car', origin: { lat: 6.9127435, lng: 122.0632329 }, bearing: 123.4, side: 'right', count: 6 },
    { id: 'B-court-east', kind: 'car', origin: { lat: 6.9130196, lng: 122.0634189 }, bearing: 33.4, side: 'right', count: 14 },
    { id: 'B-lot-moto', kind: 'motorcycle', origin: { lat: 6.9126826, lng: 122.0630725 }, bearing: 33.4, side: 'left', count: 10 },
  ],
};

const METERS_PER_DEG_LAT = 111320;

/** 'A' | 'B' | null from the zone name ("Campus B Parking", "Zone A"). */
export function campusKey(zone) {
  const name = zone?.name || '';
  if (/\b(campus|zone)\s*b\b/i.test(name)) return 'B';
  if (/\b(campus|zone)\s*a\b/i.test(name)) return 'A';
  return null;
}

function offset(origin, east, north) {
  const perLng = METERS_PER_DEG_LAT * Math.cos((origin.lat * Math.PI) / 180);
  return { lat: origin.lat + north / METERS_PER_DEG_LAT, lng: origin.lng + east / perLng };
}

/** Centre of bay `index` (0-based) in a strip. */
export function bayCentre(strip, index) {
  const size = BAY_SIZE[strip.kind] || BAY_SIZE.car;
  const r = (strip.bearing * Math.PI) / 180;
  const along = [Math.sin(r), Math.cos(r)];
  const right = [Math.cos(r), -Math.sin(r)];
  const depth = strip.side === 'left' ? [-right[0], -right[1]] : right;
  const s = (index + 0.5) * size.width;
  const d = size.depth / 2;
  return offset(strip.origin, along[0] * s + depth[0] * d, along[1] * s + depth[1] * d);
}

const slotKind = (slot) => (slot.vehicleType === 'motorcycle' ? 'motorcycle' : 'car');
const slotOrder = (a, b) => (a.layoutRow || 0) - (b.layoutRow || 0) || (a.layoutCol || 0) - (b.layoutCol || 0) || a.id - b.id;

/**
 * Positions for every slot of a zone: [{ id, latitude, longitude, bearingDeg }].
 * Extra slots continue along their kind's last row. Zones with no traced
 * layout get a simple grid beside the zone pin.
 */
export function placeZone(zone, slots) {
  const ordered = [...slots].sort(slotOrder);
  const key = campusKey(zone);
  const layout = key ? CAMPUS_LAYOUTS[key] : null;
  if (!layout) {
    const anchor = { lat: zone.latitude, lng: zone.longitude };
    return ordered.map((slot) => {
      const row = Math.max(0, (slot.layoutRow || 1) - 1);
      const col = Math.max(0, (slot.layoutCol || 1) - 1);
      const strip = { kind: 'car', origin: offset(anchor, -13, 6 - row * 8), bearing: 90, side: 'right' };
      const c = bayCentre(strip, col);
      return { id: slot.id, latitude: c.lat, longitude: c.lng, bearingDeg: 90 };
    });
  }
  const used = {};
  return ordered.map((slot) => {
    const kind = slotKind(slot);
    const strips = layout.filter((s) => s.kind === kind);
    const pool = strips.length ? strips : layout;
    let n = used[kind] || 0;
    used[kind] = n + 1;
    let strip = pool[pool.length - 1];
    for (let i = 0; i < pool.length; i += 1) {
      if (n < pool[i].count || i === pool.length - 1) {
        strip = pool[i];
        break;
      }
      n -= pool[i].count;
    }
    const c = bayCentre(strip, n);
    return { id: slot.id, latitude: c.lat, longitude: c.lng, bearingDeg: strip.bearing };
  });
}

/** Recomputes and stores bay positions for one zone (or all). Returns the count updated. */
export async function syncBayPositions(zoneId = null) {
  const zones = await prisma.zone.findMany({ where: zoneId ? { id: zoneId } : {} });
  let updated = 0;
  for (const zone of zones) {
    const slots = await prisma.slot.findMany({ where: { zoneId: zone.id } });
    const placed = placeZone(zone, slots);
    const byId = new Map(slots.map((s) => [s.id, s]));
    for (const p of placed) {
      const cur = byId.get(p.id);
      const same =
        cur.latitude != null &&
        Math.abs(cur.latitude - p.latitude) < 1e-8 &&
        Math.abs(cur.longitude - p.longitude) < 1e-8 &&
        cur.bearingDeg === p.bearingDeg;
      if (same) continue;
      await prisma.slot.update({ where: { id: p.id }, data: { latitude: p.latitude, longitude: p.longitude, bearingDeg: p.bearingDeg } });
      updated += 1;
    }
  }
  return updated;
}

/** Fire-and-forget re-sync after slot changes; positions are never worth failing a request over. */
export function resyncBayPositionsSoon(zoneId) {
  syncBayPositions(zoneId).catch((err) => console.error('[Bays] Position sync failed:', err.message));
}
