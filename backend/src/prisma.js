import { PrismaClient } from '@prisma/client';

const base = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

const LIST_OPS = new Set(['findMany', 'findFirst', 'findFirstOrThrow', 'count', 'aggregate', 'groupBy', 'updateMany']);

/**
 * Archived zones and slots (soft-deleted to keep booking history) are hidden
 * from list queries unless a query filters on archivedAt explicitly.
 * Nested includes and findUnique are not covered: callers filter those.
 */
function hideArchived({ args, query, operation }) {
  if (LIST_OPS.has(operation)) {
    const where = args.where || {};
    if (!('archivedAt' in where)) args.where = { ...where, archivedAt: null };
  }
  return query(args);
}

export const prisma = base.$extends({
  query: {
    zone: { $allOperations: hideArchived },
    slot: { $allOperations: hideArchived },
  },
});

export default prisma;
