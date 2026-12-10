/** Two half-open ranges [aStart, aEnd) and [bStart, bEnd) overlap. Back-to-back is allowed. */
export function rangesOverlap(aStart, aEnd, bStart, bEnd) {
  return new Date(aStart) < new Date(bEnd) && new Date(aEnd) > new Date(bStart);
}

/** Prisma condition for reservations overlapping [start, end). */
export function overlapWhere(start, end) {
  return { AND: [{ startTime: { lt: end } }, { endTime: { gt: start } }] };
}
