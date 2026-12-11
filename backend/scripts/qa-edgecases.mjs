// Edge-case QA for the newest features, against a real server on reserva_qa.
// Run from backend/ with: npm run qa:edge
import 'dotenv/config';
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';

const u = new URL(process.env.DATABASE_URL.replace(/\$\{(\w+)\}/g, (_, k) => process.env[k]));
if (!['localhost', '127.0.0.1'].includes(u.hostname)) throw new Error('not local');
u.pathname = '/reserva_qa';
process.env.DATABASE_URL = u.href;
process.env.PGDATABASE = 'reserva_qa';
Object.assign(process.env, { PORT: '5056', NODE_ENV: 'development' });
execSync('npx prisma db push --skip-generate', { stdio: 'pipe', env: process.env });

const { default: prisma } = await import('../src/prisma.js');
const { signToken } = await import('../src/middleware/authGuard.js');
const { syncBayPositions } = await import('../src/services/bayLayoutService.js');

{
  const [{ db }] = await prisma.$queryRawUnsafe('select current_database() as db');
  if (db !== 'reserva_qa') throw new Error('wrong db ' + db);
  for (const m of ['auditLog', 'notification', 'preBooking', 'reservation', 'vehicle', 'slot', 'systemSetting', 'announcement'])
    await prisma[m].deleteMany();
  await prisma.user.deleteMany();
  await prisma.zone.deleteMany();
}

const log = fs.openSync('qa-server-edge.log', 'w');
const srv = spawn('node', ['src/server.js'], { env: process.env, stdio: ['ignore', log, log] });

let pass = 0;
let fail = 0;
const ok = (condition, name, extra = '') => {
  if (condition) pass += 1;
  else {
    fail += 1;
    console.log('FAIL', name, typeof extra === 'string' ? extra : JSON.stringify(extra).slice(0, 300));
  }
};

const B = 'http://localhost:5056/api';
for (let i = 0; i < 40; i++) {
  try {
    await fetch(B + '/zones');
    break;
  } catch {
    await new Promise((r) => setTimeout(r, 500));
  }
}

const call = async (user, method, path, body) => {
  const headers = { 'Content-Type': 'application/json' };
  if (user) headers.Authorization = 'Bearer ' + signToken(user);
  const r = await fetch(B + path, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { s: r.status, ...(await r.json().catch(() => ({}))) };
};

const anon = async (method, path) => {
  const r = await fetch(B + path, { method });
  return { s: r.status, ...(await r.json().catch(() => ({}))) };
};

const login = async (email, password) => {
  const r = await fetch(B + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return { s: r.status, ...(await r.json().catch(() => ({}))) };
};

try {
  const passwordHash = await bcrypt.hash('Strong@123', 10);
  const mk = (email, role, extra = {}) =>
    prisma.user.create({
      data: { fullName: email, email: `${email}@wmsu.edu.ph`, passwordHash, role, memberType: 'student', status: 'active', ...extra },
    });

  const zone = await prisma.zone.create({
    data: { name: 'Campus A Parking', location: 'A lot', capacity: 10, latitude: 6.912794, longitude: 122.060675, operatingHours: '05:30 - 21:00' },
  });
  const zoneB = await prisma.zone.create({
    data: { name: 'Campus B Parking', location: 'B lot', capacity: 10, latitude: 6.912679, longitude: 122.063213, operatingHours: '05:30 - 21:00' },
  });

  const slots = [];
  for (let i = 1; i <= 4; i += 1)
    slots.push(await prisma.slot.create({ data: { zoneId: zone.id, slotNumber: `A1-0${i}`, vehicleType: 'car', layoutRow: 1, layoutCol: i } }));
  const motoSlot = await prisma.slot.create({ data: { zoneId: zone.id, slotNumber: 'AM-01', vehicleType: 'motorcycle', layoutRow: 2, layoutCol: 1 } });
  const slotB = await prisma.slot.create({ data: { zoneId: zoneB.id, slotNumber: 'B1-01', vehicleType: 'car', layoutRow: 1, layoutCol: 1 } });
  await syncBayPositions();

  const admin = await mk('adm', 'admin');
  const admin2 = await mk('adm2', 'admin');
  const staff = await mk('stf', 'staff', { assignedZoneId: zone.id });
  const staffB = await mk('stfb', 'staff', { assignedZoneId: zoneB.id });
  const staffMulti = await mk('stfmulti', 'staff', { assignedZoneId: zone.id });
  const d = [];
  for (let i = 0; i < 5; i += 1) d.push(await mk(`drv${i}`, 'user'));
  const car = await prisma.vehicle.create({ data: { userId: d[0].id, plateNumber: 'QA-CAR', type: 'car', verificationStatus: 'verified' } });
  const moto = await prisma.vehicle.create({ data: { userId: d[1].id, plateNumber: 'QA-MOTO', type: 'motorcycle', verificationStatus: 'verified' } });
  await prisma.vehicle.create({ data: { userId: d[2].id, plateNumber: 'QA-CAR2', type: 'car', verificationStatus: 'verified' } });
  await prisma.vehicle.create({ data: { userId: d[3].id, plateNumber: 'QA-CAR3', type: 'car', verificationStatus: 'verified' } });

  const T = (m) => new Date(Date.now() + m * 60000).toISOString();
  const clear = async () => {
    await prisma.reservation.deleteMany();
    await prisma.preBooking.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.slot.updateMany({ data: { status: 'available' } });
  };
  let x;

  // ---------------------------------------------------------------- RBAC
  x = await anon('GET', '/admin/dashboard');
  ok(x.s === 401, 'admin endpoint needs auth', x);
  x = await anon('GET', '/staff/dashboard');
  ok(x.s === 401, 'staff endpoint needs auth', x);
  x = await call(d[0], 'GET', '/admin/dashboard');
  ok(x.s === 403, 'driver cannot use admin', x);
  x = await call(staff, 'GET', '/admin/dashboard');
  ok(x.s === 403, 'staff cannot use admin', x);
  x = await call(d[0], 'GET', '/staff/dashboard');
  ok(x.s === 403, 'driver cannot use staff', x);
  x = await call(admin, 'GET', `/staff/dashboard?zoneId=${zone.id}`);
  ok(x.s === 200 && x.zone?.id === zone.id, 'admin can use staff scoped by zone', x);
  x = await call(staff, 'GET', '/staff/dashboard');
  ok(x.s === 200 && x.zone?.id === zone.id, 'staff sees own zone', x);
  x = await call(staff, 'GET', `/staff/dashboard?zoneId=${zoneB.id}`);
  ok(x.s === 403, 'staff cannot escape their zone via query', x);

  // ------------------------------------------------- suspension reasons
  const suspendable = await mk('suspendme', 'user');
  x = await login('suspendme@wmsu.edu.ph', 'Strong@123');
  ok(x.s === 200, 'driver can sign in', x);
  x = await call(admin, 'PATCH', `/admin/users/${suspendable.id}/status`, { status: 'suspended', reason: 'Unpaid parking fine' });
  ok(x.s === 200, 'admin suspends with reason', x);
  x = await login('suspendme@wmsu.edu.ph', 'Strong@123');
  ok(x.s === 403 && /Unpaid parking fine/.test(x.message || ''), 'suspended sign-in shows the reason', x);
  x = await call(admin, 'PATCH', `/admin/users/${admin.id}/status`, { status: 'suspended' });
  ok(x.s === 400, 'admin cannot suspend self', x);
  x = await call(admin, 'PATCH', `/admin/users/${suspendable.id}/status`, { status: 'active' });
  ok(x.s === 200 && (await login('suspendme@wmsu.edu.ph', 'Strong@123')).s === 200, 'reactivated driver can sign in', x);
  x = await call(admin, 'PATCH', `/admin/users/${admin.id}/role`, { role: 'user', zoneIds: [] });
  ok(x.s === 400, 'admin cannot demote self', x);

  // --------------------------------------- vehicle / bay type matching
  await clear();
  x = await call(d[0], 'POST', '/reservations', { vehicleId: car.id, slotId: motoSlot.id, startTime: T(60), endTime: T(120) });
  ok(x.s === 400 && /motorcycle/i.test(x.message || ''), 'car cannot book a motorcycle bay', x);
  x = await call(d[1], 'POST', '/reservations', { vehicleId: moto.id, slotId: slots[0].id, startTime: T(60), endTime: T(120) });
  ok(x.s === 400, 'motorcycle cannot book a car bay', x);
  x = await call(d[1], 'POST', '/reservations', { vehicleId: moto.id, slotId: motoSlot.id, startTime: T(60), endTime: T(120) });
  ok(x.s === 201, 'motorcycle can book a motorcycle bay', x);

  // ----------------------------- pre-book while holding a reservation
  await clear();
  await prisma.reservation.create({
    data: { userId: d[0].id, vehicleId: car.id, slotId: slots[0].id, startTime: new Date(T(30)), endTime: new Date(T(90)), status: 'reserved', referenceCode: 'QA-ACTIVE-1' },
  });
  x = await call(d[0], 'POST', '/prebookings', { vehicleId: car.id, zoneId: zone.id, startTime: T(120), endTime: T(180) });
  ok(x.s === 409, 'cannot pre-book while holding a booking', x);

  // ------------------------- alternative waitlist offer + declining
  await clear();
  // Fill every Campus A car bay for the window so the pre-booking stays waiting.
  const blockerVehicle = await prisma.vehicle.findFirst({ where: { userId: d[3].id } });
  for (let i = 0; i < slots.length; i += 1) {
    await prisma.reservation.create({
      data: { userId: d[3].id, vehicleId: blockerVehicle.id, slotId: slots[i].id, startTime: new Date(T(60)), endTime: new Date(T(120)), status: 'reserved', referenceCode: `QA-BLOCK-${i}` },
    });
  }
  const driverVehicle = await prisma.vehicle.findFirst({ where: { userId: d[2].id } });
  const pre = await call(d[2], 'POST', '/prebookings', { vehicleId: driverVehicle.id, zoneId: zone.id, startTime: T(60), endTime: T(120) });
  ok(pre.s === 201 && pre.preBooking?.status === 'waiting', 'pre-booking waits while Campus A is full', pre.preBooking?.status);
  const preId = pre.preBooking?.id;
  const blocker = await prisma.reservation.create({
    data: { userId: d[3].id, vehicleId: blockerVehicle.id, slotId: slotB.id, startTime: new Date(T(60)), endTime: new Date(T(120)), status: 'reserved', referenceCode: 'QA-B-BLOCK' },
  });
  // Releasing the Campus B bay triggers the alternative offer to the Campus A waiter.
  x = await call(admin, 'PATCH', `/admin/reservations/${blocker.id}/status`, { status: 'cancelled' });
  ok(x.s === 200, 'Campus B booking cancelled', x);
  const alt = await prisma.notification.findFirst({ where: { userId: d[2].id, type: 'waitlist_alternative_available' } });
  ok(Boolean(alt), 'alternative-zone offer notification created', alt);
  const altData = alt ? JSON.parse(alt.data) : {};
  ok(altData.alternative === true && altData.zoneId === zoneB.id && altData.preferredZoneName === zone.name, 'offer names both zones', altData);
  const notified = await prisma.preBooking.findUnique({ where: { id: preId } });
  ok(notified?.status === 'notified' && notified?.offerAlternative === true, 'pre-booking marked as an alternative offer', notified?.offerAlternative);
  x = await call(d[2], 'PATCH', `/prebookings/${preId}/release`);
  ok(x.s === 200, 'driver declines the offer', x);
  const released = await prisma.preBooking.findUnique({ where: { id: preId } });
  ok(released?.status === 'waiting' && released?.slotId === null && released?.offerAlternative === false, 'declined offer returns to waiting', released?.status);
  x = await call(d[0], 'PATCH', `/prebookings/${preId}/release`);
  ok(x.s === 404, 'someone else cannot release my offer', x);

  // -------------------------------------------------------- bay QR codes
  x = await call(admin, 'GET', `/admin/zones/${zone.id}/bay-tokens`);
  ok(x.s === 200 && x.bays?.length === 5, 'admin gets a sticker token per bay', x.bays?.length);
  const token = x.bays?.find((b) => b.slotId === slots[1].id)?.token;
  x = await call(staff, 'POST', '/staff/bays/scan', { token });
  ok(x.s === 200 && x.slot?.id === slots[1].id, 'staff scans a bay in their zone', x);
  x = await call(staffB, 'POST', '/staff/bays/scan', { token });
  ok(x.s === 403, 'staff cannot scan another zone', x);
  x = await call(staff, 'POST', '/staff/bays/scan', { token: 'RVBAY1.1.forgedforgedforg' });
  ok(x.s === 400, 'forged sticker rejected', x);
  x = await call(d[0], 'POST', '/staff/bays/scan', { token });
  ok(x.s === 403, 'driver cannot scan bay stickers', x);

  // ------------------------------------------------------------ reports
  for (const range of ['today', 'week', 'month', 'year', 'all']) {
    x = await call(admin, 'GET', `/admin/reports?range=${range}`);
    ok(x.s === 200 && Array.isArray(x.daily), `report range ${range}`, x);
  }
  x = await call(admin, 'GET', `/admin/reports?range=custom&from=2026-01-01&to=2026-01-31&zoneId=${zone.id}`);
  ok(x.s === 200, 'custom report with zone filter', x);
  x = await call(admin, 'GET', '/admin/reports?range=custom&from=2026-02-01&to=2026-01-01');
  ok(x.s === 400, 'reversed custom range rejected', x);
  x = await call(staff, 'GET', '/admin/reports?range=month');
  ok(x.s === 403, 'staff cannot read reports', x);

  // ----------------------------------------------------------- settings
  x = await call(admin, 'GET', '/admin/settings');
  ok(x.s === 200 && x.settings?.length > 0, 'admin reads settings', x);
  x = await call(admin, 'PATCH', '/admin/settings', { MAX_DAYS_AHEAD: 4 });
  ok(x.s === 200, 'admin saves a setting', x);
  x = await anon('GET', '/rules');
  ok(x.rules?.maxDaysAhead === 4, 'public rules reflect the change', x);
  x = await call(staff, 'PATCH', '/admin/settings', { MAX_DAYS_AHEAD: 3 });
  ok(x.s === 403, 'staff cannot change settings', x);
  x = await call(admin, 'PATCH', '/admin/settings', { MAX_DAYS_AHEAD: 999 });
  ok(x.s === 400, 'out-of-range setting rejected', x);
  x = await call(admin, 'PATCH', '/admin/settings', { MAX_DAYS_AHEAD: 3 });
  ok(x.s === 200, 'setting restored', x);

  // ------------------------------------------------------------ walk-in
  await clear();
  x = await call(staff, 'POST', '/staff/walk-ins', { vehicleId: car.id, durationMinutes: 60 });
  ok(x.s === 201, 'staff checks in a walk-in', x);
  x = await call(staff, 'POST', '/staff/walk-ins', { vehicleId: car.id, durationMinutes: 60 });
  ok(x.s === 409, 'walk-in twice is blocked by the active booking', x);

  // ------------------------------------------------ extend a past booking
  await clear();
  const past = await prisma.reservation.create({
    data: { userId: d[4].id, vehicleId: (await prisma.vehicle.findFirst({ where: { userId: d[4].id } }))?.id || car.id, slotId: slots[2].id, startTime: new Date(T(-120)), endTime: new Date(T(-60)), status: 'occupied', referenceCode: 'QA-PAST-1' },
  });
  x = await call(d[4], 'POST', `/reservations/${past.id}/extend`, { extendMinutes: 30 });
  ok(x.s === 400, 'cannot extend a booking that already ended', x);

  // ---------------------------------------------- multi-zone staff access
  await clear();
  x = await call(admin, 'PATCH', `/admin/users/${staffMulti.id}/role`, { role: 'staff', zoneIds: [zone.id, zoneB.id] });
  ok(x.s === 200, 'admin assigns staff to two zones', x);
  x = await call(staffMulti, 'GET', `/staff/dashboard?zoneId=${zone.id}`);
  ok(x.s === 200 && x.zone?.id === zone.id, 'multi-zone staff: zone A', x.zone?.name);
  x = await call(staffMulti, 'GET', `/staff/dashboard?zoneId=${zoneB.id}`);
  ok(x.s === 200 && x.zone?.id === zoneB.id, 'multi-zone staff: zone B', x.zone?.name);
} catch (e) {
  fail += 1;
  console.log('CRASH', e.stack);
}

console.log({ pass, fail });
srv.kill();
await prisma.$disconnect();
process.exit(fail ? 1 : 0);
