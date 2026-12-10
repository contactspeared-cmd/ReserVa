import test from 'node:test';
import assert from 'node:assert/strict';
import 'dotenv/config';
import prisma from '../src/prisma.js';

// Uses the configured database; creates and removes its own rows.
test('archived zones and slots are hidden from list queries', async (t) => {
  let zone;
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    t.skip('database not reachable');
    return;
  }
  try {
    zone = await prisma.zone.create({ data: { name: `Test zone ${Date.now()}`, location: 'Test', capacity: 1 } });
    const slot = await prisma.slot.create({ data: { zoneId: zone.id, slotNumber: 'T-01' } });

    assert.ok(await prisma.slot.findFirst({ where: { id: slot.id } }));
    await prisma.slot.update({ where: { id: slot.id }, data: { archivedAt: new Date() } });
    assert.equal(await prisma.slot.findFirst({ where: { id: slot.id } }), null);
    assert.equal(await prisma.slot.count({ where: { zoneId: zone.id } }), 0);
    assert.equal(await prisma.slot.count({ where: { zoneId: zone.id, archivedAt: { not: null } } }), 1, 'explicit filter still sees archived rows');

    await prisma.zone.update({ where: { id: zone.id }, data: { archivedAt: new Date() } });
    const zones = await prisma.zone.findMany({ select: { id: true } });
    assert.equal(zones.some((z) => z.id === zone.id), false);
  } finally {
    if (zone) await prisma.zone.delete({ where: { id: zone.id } }).catch(() => {});
    await prisma.$disconnect();
  }
});
