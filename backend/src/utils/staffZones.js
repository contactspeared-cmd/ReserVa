/** Prisma select for the zones an account runs. */
export const zonesSelect = {
  assignedZone: { select: { id: true, name: true, archivedAt: true } },
  staffZones: { select: { id: true, name: true, archivedAt: true }, orderBy: { name: 'asc' } },
};

/**
 * The zones an account runs, as [{ id, name }]. Accounts set up before staff
 * could run several zones only have assignedZone, so both are read.
 */
export function zonesOf(user) {
  const all = [...(user.staffZones || []), ...(user.assignedZone ? [user.assignedZone] : [])].filter((z) => !z.archivedAt);
  return [...new Map(all.map((z) => [z.id, { id: z.id, name: z.name }])).values()];
}

/** Swaps the raw relations for a plain `zones` list. */
export function withZones({ assignedZone, staffZones, ...user }) {
  return { ...user, zones: zonesOf({ assignedZone, staffZones }) };
}

/** Prisma condition for the staff who run a zone. */
export const staffOfZone = (zoneId) => ({
  role: 'staff',
  OR: [{ assignedZoneId: zoneId }, { staffZones: { some: { id: zoneId } } }],
});

/** Data that gives an account exactly these zones. */
export const zonesData = (zoneIds, mode = 'set') => ({
  assignedZoneId: zoneIds[0] ?? null,
  staffZones: { [mode]: zoneIds.map((id) => ({ id })) },
});
