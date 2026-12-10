import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  await prisma.auditLog.deleteMany({});
  await prisma.reservation.deleteMany({});
  await prisma.slot.deleteMany({});
  await prisma.zone.deleteMany({});

  const zoneA = await prisma.zone.create({
    data: {
      name: 'Campus A Parking',
      location: 'WMSU Main Campus, University Parking Lot (Museum & CED)',
      latitude: 6.912794,
      longitude: 122.060675,
      capacity: 180,
      allowedVehicleType: 'mixed',
      operatingHours: '05:30 - 21:00',
      gridRows: 10,
      gridCols: 18,
      status: 'open',
    },
  });

  const zoneB = await prisma.zone.create({
    data: {
      name: 'Campus B Parking',
      location: 'WMSU Campus B, San Jose Road (Science & ILS Quad)',
      latitude: 6.912679,
      longitude: 122.063213,
      capacity: 100,
      allowedVehicleType: 'mixed',
      operatingHours: '06:00 - 20:00',
      gridRows: 10,
      gridCols: 10,
      status: 'open',
    },
  });

  const slotsAData = [];
  let indexA = 0;
  for (let i = 1; i <= 60; i++) {
    const numStr = String(i).padStart(2, '0');
    const isPwd = i <= 10;
    const row = Math.floor(indexA / 18) + 1;
    const col = (indexA % 18) + 1;
    slotsAData.push({
      zoneId: zoneA.id,
      slotNumber: `A1-${numStr}`,
      vehicleType: isPwd ? 'pwd' : 'car',
      status: 'available',
      layoutRow: row,
      layoutCol: col,
    });
    indexA++;
  }

  for (let i = 1; i <= 60; i++) {
    const numStr = String(i).padStart(2, '0');
    const row = Math.floor(indexA / 18) + 1;
    const col = (indexA % 18) + 1;
    slotsAData.push({
      zoneId: zoneA.id,
      slotNumber: `A2-${numStr}`,
      vehicleType: 'car',
      status: 'available',
      layoutRow: row,
      layoutCol: col,
    });
    indexA++;
  }

  for (let i = 1; i <= 60; i++) {
    const numStr = String(i).padStart(2, '0');
    const row = Math.floor(indexA / 18) + 1;
    const col = (indexA % 18) + 1;
    slotsAData.push({
      zoneId: zoneA.id,
      slotNumber: `A3-${numStr}`,
      vehicleType: 'motorcycle',
      status: 'available',
      layoutRow: row,
      layoutCol: col,
    });
    indexA++;
  }

  await prisma.slot.createMany({ data: slotsAData });

  const slotsBData = [];
  let indexB = 0;
  for (let i = 1; i <= 50; i++) {
    const numStr = String(i).padStart(2, '0');
    const isPwd = i <= 6;
    const row = Math.floor(indexB / 10) + 1;
    const col = (indexB % 10) + 1;
    slotsBData.push({
      zoneId: zoneB.id,
      slotNumber: `B1-${numStr}`,
      vehicleType: isPwd ? 'pwd' : 'car',
      status: 'available',
      layoutRow: row,
      layoutCol: col,
    });
    indexB++;
  }

  for (let i = 1; i <= 50; i++) {
    const numStr = String(i).padStart(2, '0');
    const isMoto = i > 30;
    const row = Math.floor(indexB / 10) + 1;
    const col = (indexB % 10) + 1;
    slotsBData.push({
      zoneId: zoneB.id,
      slotNumber: `B2-${numStr}`,
      vehicleType: isMoto ? 'motorcycle' : 'car',
      status: 'available',
      layoutRow: row,
      layoutCol: col,
    });
    indexB++;
  }

  await prisma.slot.createMany({ data: slotsBData });

  const slotA2 = await prisma.slot.findFirst({
    where: { zoneId: zoneA.id, slotNumber: 'A1-02' },
  });

  if (slotA2) {
    await prisma.slot.update({
      where: { id: slotA2.id },
      data: { status: 'maintenance' },
    });
  }

  await prisma.auditLog.create({
    data: {
      action: 'SYSTEM_INITIALIZED',
      details: 'WMSU ReserVa campus topology seeded (zones and slots only; no demo accounts)',
    },
  });

  console.log('Campus topology seeded successfully (no demo accounts).');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
