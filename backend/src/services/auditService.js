import prisma from '../prisma.js';

/**
 * Records an audit-log entry. Never throws: auditing must not break the request
 * that triggered it.
 *
 * @param {object|null} actor   req.user (or null for system jobs)
 * @param {string} action       UPPER_SNAKE action code, e.g. SLOT_UPDATED
 * @param {string} details      Human-readable sentence
 * @param {{ entityType?: string, entityId?: number }} [entity]
 */
export async function audit(actor, action, details, entity = {}) {
  try {
    await prisma.auditLog.create({
      data: {
        action,
        details,
        performedBy: actor?.id ?? null,
        entityType: entity.entityType ?? null,
        entityId: entity.entityId ?? null,
      },
    });
  } catch (err) {
    console.error(`[Audit] Failed to record ${action}:`, err.message);
  }
}

export function actorName(actor) {
  if (!actor) return 'System';
  const role = actor.role === 'admin' ? 'Administrator' : actor.role === 'staff' ? 'Staff' : 'User';
  return `${role} ${actor.fullName}`;
}
