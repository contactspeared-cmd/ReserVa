export const SLOT_STATUSES = ['available', 'reserved', 'occupied', 'maintenance'];

/** Counts slots by status (and vehicle type) from a list of { status, vehicleType }. */
export function countSlots(slots) {
  const stats = { total: slots.length, available: 0, reserved: 0, occupied: 0, maintenance: 0, car: 0, motorcycle: 0, pwd: 0 };
  for (const s of slots) {
    if (s.status in stats) stats[s.status] += 1;
    if (s.vehicleType && s.vehicleType in stats) stats[s.vehicleType] += 1;
  }
  return stats;
}
