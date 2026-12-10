/**
 * Where each campus's parking bays sit on the satellite map.
 *
 * Every campus is a list of bay rows ("strips") traced from the satellite
 * imagery: the row's first front corner, the compass bearing the bays run
 * along, which side of that line the bays extend into, and how many bays the
 * painted/used space holds. Slots are dealt into the rows of their kind in
 * slot order (layoutRow, layoutCol), so the map follows the real lots no
 * matter how the admin numbered the slots.
 */

const METERS_PER_DEG_LAT = 111320;

export const BAY_SIZE = {
  car: { width: 2.5, depth: 5.0 },
  motorcycle: { width: 1.0, depth: 2.2 },
};

export const CAMPUS_LAYOUTS = {
  // Campus A: the University Parking Lot west of the College of Education.
  // The open dirt lot is the drive aisle; bays run along both edges and in a
  // second row on each side, under the tree canopy that surrounds it.
  A: [
    { id: 'A-lot-east', kind: 'car', origin: { lat: 6.912943, lng: 122.0608429 }, bearing: 180, side: 'left', count: 10 },
    { id: 'A-lot-west', kind: 'car', origin: { lat: 6.9129564, lng: 122.0607362 }, bearing: 180, side: 'right', count: 11 },
    { id: 'A-trees-east', kind: 'car', origin: { lat: 6.9129231, lng: 122.0609333 }, bearing: 180, side: 'right', count: 10 },
    { id: 'A-trees-west', kind: 'car', origin: { lat: 6.9129497, lng: 122.0606458 }, bearing: 180, side: 'left', count: 9 },
    { id: 'A-trees-southwest-moto', kind: 'motorcycle', origin: { lat: 6.9127236, lng: 122.0605757 }, bearing: 90, side: 'left', count: 10 },
  ],
  // Campus B: the paved lot south of the College of Sciences and Mathematics
  // building, and the service court along its east side.
  B: [
    { id: 'B-lot-row1', kind: 'car', origin: { lat: 6.912674, lng: 122.0630752 }, bearing: 123.4, side: 'right', count: 10 },
    { id: 'B-lot-row2', kind: 'car', origin: { lat: 6.9127188, lng: 122.0631049 }, bearing: 123.4, side: 'left', count: 10 },
    { id: 'B-lot-row3', kind: 'car', origin: { lat: 6.9127435, lng: 122.0632329 }, bearing: 123.4, side: 'right', count: 6 },
    { id: 'B-court-east', kind: 'car', origin: { lat: 6.9130196, lng: 122.0634189 }, bearing: 33.4, side: 'right', count: 14 },
    { id: 'B-lot-moto', kind: 'motorcycle', origin: { lat: 6.9126826, lng: 122.0630725 }, bearing: 33.4, side: 'left', count: 10 },
  ],
};

/** 'A' | 'B' | null, from the zone name ("Campus B Parking", "Zone A"...). */
export function campusKey(zone) {
  if (!zone) return null;
  const name = zone.name || '';
  if (/\b(campus|zone)\s*b\b/i.test(name)) return 'B';
  if (/\b(campus|zone)\s*a\b/i.test(name)) return 'A';
  return null;
}

export function layoutForZone(zone) {
  const key = campusKey(zone);
  return key ? CAMPUS_LAYOUTS[key] : null;
}

/** Offsets a lat/lng by metres east (x) and north (y). */
function offset(origin, x, y) {
  const metersPerDegLng = METERS_PER_DEG_LAT * Math.cos((origin.lat * Math.PI) / 180);
  return { lat: origin.lat + y / METERS_PER_DEG_LAT, lng: origin.lng + x / metersPerDegLng };
}

/** Four corners of bay number `index` (0-based) in a strip. */
export function bayCorners(strip, index) {
  const size = BAY_SIZE[strip.kind] || BAY_SIZE.car;
  const rad = (strip.bearing * Math.PI) / 180;
  const along = [Math.sin(rad), Math.cos(rad)]; // east, north
  const right = [Math.cos(rad), -Math.sin(rad)];
  const depth = strip.side === 'left' ? [-right[0], -right[1]] : right;
  const s0 = index * size.width;
  const s1 = s0 + size.width;
  const pt = (s, dd) => offset(strip.origin, along[0] * s + depth[0] * dd, along[1] * s + depth[1] * dd);
  return [pt(s0, 0), pt(s1, 0), pt(s1, size.depth), pt(s0, size.depth)];
}

const slotKind = (slot) => ((slot.vehicleType || '').toLowerCase() === 'motorcycle' ? 'motorcycle' : 'car');

const slotOrder = (a, b) =>
  (a.layoutRow || 0) - (b.layoutRow || 0) || (a.layoutCol || 0) - (b.layoutCol || 0) || a.id - b.id;

/**
 * Four corners of a bay from its stored centre and bearing (server-sourced
 * position). Rows run along the bearing; bays extend to the right of it.
 */
export function bayCornersFromSlot(slot) {
  const size = BAY_SIZE[slotKind(slot)] || BAY_SIZE.car;
  const rad = ((slot.bearingDeg || 0) * Math.PI) / 180;
  const along = [Math.sin(rad), Math.cos(rad)]; // east, north
  const right = [Math.cos(rad), -Math.sin(rad)];
  const centre = { lat: slot.latitude, lng: slot.longitude };
  const pt = (s, d) => offset(centre, along[0] * s + right[0] * d, along[1] * s + right[1] * d);
  return [
    pt(-size.width / 2, -size.depth / 2),
    pt(size.width / 2, -size.depth / 2),
    pt(size.width / 2, size.depth / 2),
    pt(-size.width / 2, size.depth / 2),
  ];
}

/**
 * Places every slot of a zone on a bay. Returns [{ slot, path }].
 * Slots with coordinates stored by the server use them (single source of
 * truth); the rest fall back to the traced layout. Slots beyond a kind's
 * traced capacity continue along that kind's last row, so nothing is
 * silently dropped when an admin adds slots.
 */
export function placeZoneSlots(zone, slots, fallbackAnchor) {
  const layout = layoutForZone(zone);
  const ordered = [...slots].sort(slotOrder);

  const placed = (() => {
    if (!layout) return gridPlacement(fallbackAnchor, ordered);

    const used = new Map();
    return ordered.map((slot) => {
      const kind = slotKind(slot);
      const strips = layout.filter((s) => s.kind === kind);
      const pool = strips.length ? strips : layout;
      const key = pool === strips ? kind : 'any';
      let n = used.get(key) || 0;
      used.set(key, n + 1);
      for (let i = 0; i < pool.length; i += 1) {
        const last = i === pool.length - 1;
        if (n < pool[i].count || last) return { slot, path: bayCorners(pool[i], n) };
        n -= pool[i].count;
      }
      return { slot, path: bayCorners(pool[0], 0) };
    });
  })();

  return placed.map((placement) =>
    placement.slot.latitude != null && placement.slot.longitude != null
      ? { slot: placement.slot, path: bayCornersFromSlot(placement.slot) }
      : placement
  );
}

/** Simple rows-and-aisles grid next to the zone pin, for zones with no traced layout. */
function gridPlacement(anchor, ordered) {
  return ordered.map((slot) => {
    const row = Math.max(0, (slot.layoutRow || 1) - 1);
    const col = Math.max(0, (slot.layoutCol || 1) - 1);
    const strip = {
      kind: 'car',
      origin: offset(anchor, -13, 6 - row * 8),
      bearing: 90,
      side: 'right',
    };
    return { slot, path: bayCorners(strip, col) };
  });
}

/** Bounds { north, south, east, west } covering the given placements. */
export function placementBounds(placements) {
  if (!placements.length) return null;
  let north = -90, south = 90, east = -180, west = 180;
  placements.forEach(({ path }) =>
    path.forEach(({ lat, lng }) => {
      north = Math.max(north, lat);
      south = Math.min(south, lat);
      east = Math.max(east, lng);
      west = Math.min(west, lng);
    })
  );
  return { north, south, east, west };
}
