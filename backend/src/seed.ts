import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('--- Starting WMSU ReserVa Database Seed ---');

  // Clear existing records
  await prisma.auditLog.deleteMany({});
  await prisma.reservation.deleteMany({});
  await prisma.slot.deleteMany({});
  await prisma.zone.deleteMany({});
  await prisma.vehicle.deleteMany({});
  await prisma.user.deleteMany({});

  const passwordSalt = 10;

  // 1. Seed Admin Account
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
  console.log(`Created admin account: ${admin.email} (Password: AdminPassword123!)`);

  // 2. Seed Sample Users
  const userPasswordHash = await bcrypt.hash('Password123!', passwordSalt);

  const student1 = await prisma.user.create({
    data: {
      fullName: 'Maria Clara Santos',
      email: 'maria.santos@wmsu.edu.ph',
      passwordHash: userPasswordHash,
      role: 'user',
      memberType: 'student',
      idNumber: '2022-01458',
      college: 'College of Nursing',
      phone: '09181112233',
      status: 'active',
    },
  });

  const faculty1 = await prisma.user.create({
    data: {
      fullName: 'Prof. Juan Dela Cruz',
      email: 'juan.delacruz@wmsu.edu.ph',
      passwordHash: userPasswordHash,
      role: 'user',
      memberType: 'staff',
      idNumber: 'FAC-1998-042',
      college: 'College of Engineering',
      phone: '09192223344',
      status: 'active',
    },
  });

  const student2 = await prisma.user.create({
    data: {
      fullName: 'Mark Villanueva',
      email: 'mark.villanueva@wmsu.edu.ph',
      passwordHash: userPasswordHash,
      role: 'user',
      memberType: 'student',
      idNumber: '2023-04912',
      college: 'College of Science and Mathematics',
      phone: '09203334455',
      status: 'active',
    },
  });

  console.log('Created sample student and staff accounts (Password: Password123!)');

  // 3. Seed Vehicles
  const vehicle1 = await prisma.vehicle.create({
    data: {
      userId: student1.id,
      plateNumber: 'ABC 1234',
      type: 'car',
      make: 'Toyota',
      model: 'Vios',
      color: 'Crimson Red',
      orCrDocument: 'sample_or_cr_abc1234.pdf',
      verificationStatus: 'verified',
    },
  });

  const vehicle2 = await prisma.vehicle.create({
    data: {
      userId: student1.id,
      plateNumber: 'MC 9021',
      type: 'motorcycle',
      make: 'Honda',
      model: 'Click 125i',
      color: 'Matte Black',
      orCrDocument: 'sample_or_cr_mc9021.pdf',
      verificationStatus: 'verified',
    },
  });

  const vehicle3 = await prisma.vehicle.create({
    data: {
      userId: faculty1.id,
      plateNumber: 'NBC 5678',
      type: 'car',
      make: 'Mitsubishi',
      model: 'Montero Sport',
      color: 'Pearl White',
      orCrDocument: 'sample_or_cr_nbc5678.pdf',
      verificationStatus: 'verified',
    },
  });

  const vehicle4 = await prisma.vehicle.create({
    data: {
      userId: student2.id,
      plateNumber: 'XYZ 8899',
      type: 'car',
      make: 'Honda',
      model: 'Civic',
      color: 'Modern Steel',
      orCrDocument: 'sample_or_cr_xyz8899.pdf',
      verificationStatus: 'pending',
    },
  });

  console.log('Created sample registered vehicles (verified & pending)');

  // 4. Seed Zones
  // Zone 1: Campus A Parking (180 slots, Mon-Sat 5:30 AM to 9:00 PM)
  const zoneA = await prisma.zone.create({
    data: {
      name: 'Campus A Parking',
      location: 'Main Campus, Normal Road, Baliwasan',
      capacity: 180,
      allowedVehicleType: 'mixed',
      operatingHours: '05:30 - 21:00',
      status: 'open',
    },
  });

  // Zone 2: Campus B Parking (100 slots, Mon-Sat 6:00 AM to 8:00 PM)
  const zoneB = await prisma.zone.create({
    data: {
      name: 'Campus B Parking',
      location: 'Campus B, San Jose Road, Baliwasan',
      capacity: 100,
      allowedVehicleType: 'mixed',
      operatingHours: '06:00 - 20:00',
      status: 'open',
    },
  });

  console.log(`Created Zone: ${zoneA.name} (180 slots) and ${zoneB.name} (100 slots)`);

  // 5. Seed Slots for Campus A (A1-01 to A1-60, A2-01 to A2-60, A3-01 to A3-60)
  const slotsAData = [];
  // Zone A1: 60 slots (A1-01 to A1-10 PWD, A1-11 to A1-60 Car)
  for (let i = 1; i <= 60; i++) {
    const numStr = String(i).padStart(2, '0');
    const isPwd = i <= 10;
    slotsAData.push({
      zoneId: zoneA.id,
      slotNumber: `A1-${numStr}`,
      vehicleType: isPwd ? 'pwd' : 'car',
      status: 'available',
    });
  }
  // Zone A2: 60 slots (A2-01 to A2-60 Car)
  for (let i = 1; i <= 60; i++) {
    const numStr = String(i).padStart(2, '0');
    slotsAData.push({
      zoneId: zoneA.id,
      slotNumber: `A2-${numStr}`,
      vehicleType: 'car',
      status: 'available',
    });
  }
  // Zone A3: 60 slots (A3-01 to A3-60 Motorcycle)
  for (let i = 1; i <= 60; i++) {
    const numStr = String(i).padStart(2, '0');
    slotsAData.push({
      zoneId: zoneA.id,
      slotNumber: `A3-${numStr}`,
      vehicleType: 'motorcycle',
      status: 'available',
    });
  }

  await prisma.slot.createMany({ data: slotsAData });
  console.log(`Seeded ${slotsAData.length} slots for Campus A`);

  // 6. Seed Slots for Campus B (B1-01 to B1-50, B2-01 to B2-50)
  const slotsBData = [];
  // Zone B1: 50 slots (B1-01 to B1-06 PWD, B1-07 to B1-50 Car)
  for (let i = 1; i <= 50; i++) {
    const numStr = String(i).padStart(2, '0');
    const isPwd = i <= 6;
    slotsBData.push({
      zoneId: zoneB.id,
      slotNumber: `B1-${numStr}`,
      vehicleType: isPwd ? 'pwd' : 'car',
      status: 'available',
    });
  }
  // Zone B2: 50 slots (B2-01 to B2-30 Car, B2-31 to B2-50 Motorcycle)
  for (let i = 1; i <= 50; i++) {
    const numStr = String(i).padStart(2, '0');
    const isMoto = i > 30;
    slotsBData.push({
      zoneId: zoneB.id,
      slotNumber: `B2-${numStr}`,
      vehicleType: isMoto ? 'motorcycle' : 'car',
      status: 'available',
    });
  }

  await prisma.slot.createMany({ data: slotsBData });
  console.log(`Seeded ${slotsBData.length} slots for Campus B`);

  // 7. Seed Sample Reservations
  // Find a slot in Campus A
  const sampleSlotA = await prisma.slot.findFirst({
    where: { zoneId: zoneA.id, slotNumber: 'A1-15' },
  });

  const sampleSlotB = await prisma.slot.findFirst({
    where: { zoneId: zoneB.id, slotNumber: 'B1-08' },
  });

  const now = new Date();
  const res1Start = new Date(now.getTime() - 30 * 60 * 1000); // started 30 mins ago
  const res1End = new Date(now.getTime() + 90 * 60 * 1000); // ends in 90 mins

  const res2Start = new Date(now.getTime() + 60 * 60 * 1000); // starts in 1 hour
  const res2End = new Date(now.getTime() + 180 * 60 * 1000); // 2 hours duration

  if (sampleSlotA) {
    await prisma.reservation.create({
      data: {
        userId: student1.id,
        vehicleId: vehicle1.id,
        slotId: sampleSlotA.id,
        startTime: res1Start,
        endTime: res1End,
        status: 'occupied',
      },
    });
    await prisma.slot.update({
      where: { id: sampleSlotA.id },
      data: { status: 'occupied' },
    });
    console.log(`Seeded occupied reservation for Maria Santos on slot ${sampleSlotA.slotNumber}`);
  }

  if (sampleSlotB) {
    await prisma.reservation.create({
      data: {
        userId: faculty1.id,
        vehicleId: vehicle3.id,
        slotId: sampleSlotB.id,
        startTime: res2Start,
        endTime: res2End,
        status: 'reserved',
      },
    });
    await prisma.slot.update({
      where: { id: sampleSlotB.id },
      data: { status: 'reserved' },
    });
    console.log(`Seeded reserved booking for Prof. Juan Dela Cruz on slot ${sampleSlotB.slotNumber}`);
  }

  // 8. Audit log sample
  await prisma.auditLog.create({
    data: {
      action: 'SYSTEM_INITIALIZED',
      details: 'WMSU ReserVa sample database initialized with Campus A & B zones and slots.',
      performedBy: admin.id,
    },
  });

  console.log('--- Database seed completed successfully! ---');
}

main()
  .catch((e) => {
    console.error('Error during database seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
