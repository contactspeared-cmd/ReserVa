import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  await prisma.auditLog.deleteMany({});
  await prisma.reservation.deleteMany({});
  await prisma.slot.deleteMany({});
  await prisma.zone.deleteMany({});
  await prisma.vehicle.deleteMany({});
  await prisma.user.deleteMany({});

  const passwordSalt = 10;

  const adminPasswordHash = await bcrypt.hash('AdminPassword123!', passwordSalt);
  const admin = await prisma.user.create({
    data: {
      fullName: 'Engr. Ricardo D. Alvarez',
      email: 'admin@wmsu.edu.ph',
      passwordHash: adminPasswordHash,
      role: 'admin',
      memberType: 'staff',
      idNumber: 'ADM-2024-001',
      college: 'Security and General Services',
      phone: '09171234567',
      status: 'active',
    },
  });

  const studentPasswordHash = await bcrypt.hash('StudentPassword123!', passwordSalt);
  const student = await prisma.user.create({
    data: {
      fullName: 'Maria Clara Santos',
      email: 'student@wmsu.edu.ph',
      passwordHash: studentPasswordHash,
      role: 'user',
      memberType: 'student',
      idNumber: '2022-01458',
      college: 'College of Nursing',
      phone: '09181112233',
      status: 'active',
    },
  });

  const staffPasswordHash = await bcrypt.hash('StaffPassword123!', passwordSalt);
  const staff = await prisma.user.create({
    data: {
      fullName: 'Prof. Juan Dela Cruz',
      email: 'staff@wmsu.edu.ph',
      passwordHash: staffPasswordHash,
      role: 'user',
      memberType: 'staff',
      idNumber: 'FAC-1998-042',
      college: 'College of Engineering',
      phone: '09209998877',
      status: 'active',
    },
  });

  const vehicleStudentCar = await prisma.vehicle.create({
    data: {
      userId: student.id,
      plateNumber: 'ZAM-1234',
      type: 'car',
      make: 'Toyota',
      model: 'Vios',
      color: 'Crimson Red',
      orCrDocument: 'orcr_zam1234.pdf',
      verificationStatus: 'verified',
    },
  });

  const vehicleStudentMoto = await prisma.vehicle.create({
    data: {
      userId: student.id,
      plateNumber: 'MC-9999',
      type: 'motorcycle',
      make: 'Honda',
      model: 'Click 125i',
      color: 'Matte Black',
      orCrDocument: 'orcr_mc9999.pdf',
      verificationStatus: 'verified',
    },
  });

  const vehicleStudentPending = await prisma.vehicle.create({
    data: {
      userId: student.id,
      plateNumber: 'PEND-111',
      type: 'car',
      make: 'Nissan',
      model: 'Almera',
      color: 'Silver',
      orCrDocument: 'orcr_pend111.pdf',
      verificationStatus: 'pending',
    },
  });

  const vehicleStaffCar = await prisma.vehicle.create({
    data: {
      userId: staff.id,
      plateNumber: 'WMSU-5678',
      type: 'car',
      make: 'Mitsubishi',
      model: 'Montero Sport',
      color: 'Pearl White',
      orCrDocument: 'orcr_wmsu5678.pdf',
      verificationStatus: 'verified',
    },
  });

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

  const slotA1 = await prisma.slot.findFirst({ where: { zoneId: zoneA.id, slotNumber: 'A1-01' } });
  const slotA2 = await prisma.slot.findFirst({ where: { zoneId: zoneA.id, slotNumber: 'A1-02' } });

  const now = new Date();
  const startTime = new Date(now.getTime() + 60 * 60 * 1000);
  const endTime = new Date(startTime.getTime() + 2 * 60 * 60 * 1000);

  if (slotA1) {
    await prisma.reservation.create({
      data: {
        userId: staff.id,
        vehicleId: vehicleStaffCar.id,
        slotId: slotA1.id,
        startTime,
        endTime,
        status: 'reserved',
        referenceCode: 'WMSU-RES-2401',
      },
    });
    await prisma.slot.update({
      where: { id: slotA1.id },
      data: { status: 'reserved' },
    });
  }

  if (slotA2) {
    await prisma.slot.update({
      where: { id: slotA2.id },
      data: { status: 'maintenance' },
    });
  }

  await prisma.auditLog.create({
    data: {
      action: 'SYSTEM_INITIALIZED',
      details: 'WMSU ReserVa platform seeded with sample campus topology and test accounts',
      performedBy: admin.id,
    },
  });

  console.log('Database seeded successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
