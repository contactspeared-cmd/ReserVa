import { OVERSTAY_BLOCK_MINUTES } from '../config/constants.js';

/** Two half-open ranges [aStart, aEnd) and [bStart, bEnd) overlap. Back-to-back is allowed. */
export function rangesOverlap(aStart, aEnd, bStart, bEnd) {
  return new Date(aStart) < new Date(bEnd) && new Date(aEnd) > new Date(bStart);
}

/** Prisma condition for reservations overlapping [start, end). */
export function overlapWhere(start, end) {
  return { AND: [{ startTime: { lt: end } }, { endTime: { gt: start } }] };
}

/**
 * Prisma condition for reservations that block a bay during [start, end):
 * live bookings overlapping the window, plus any overstay when the window
 * starts soon (an overstaying car has no known leaving time).
 */
export function blockingWhere(start, end, now = new Date()) {
  const overstayBlocks = new Date(start).getTime() < now.getTime() + OVERSTAY_BLOCK_MINUTES * 60 * 1000;
  return {
    OR: [
      { status: { in: ['reserved', 'occupied'] }, ...overlapWhere(start, end) },
      ...(overstayBlocks ? [{ status: 'overstay' }] : []),
    ],
  };
}
