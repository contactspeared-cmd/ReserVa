import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../src/app.js';

test('WMSU ReserVa Express REST API Endpoints', async (t) => {
  let server;
  let baseUrl;

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });

  t.after(() => {
    server.close();
  });

  await t.test('GET /api/health responds with 200 and ok status', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.match(body.service, /WMSU ReserVa/i);
    assert.ok(body.timestamp);
  });

  await t.test('GET /api/zones returns seeded Campus A and Campus B', async () => {
    const res = await fetch(`${baseUrl}/api/zones`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(Array.isArray(body.zones), true);
    assert.equal(body.zones.length, 2);
    assert.equal(body.zones[0].name, 'Campus A Parking');
    assert.equal(body.zones[1].name, 'Campus B Parking');
  });

  await t.test('GET /api/slots/availability returns real-time slot counts', async () => {
    const res = await fetch(`${baseUrl}/api/slots/availability`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(typeof body.counts.total, 'number');
    assert.equal(body.counts.total, 100);
    assert.ok(body.counts.available > 0);
  });

  await t.test('POST /api/auth/login with invalid credentials returns 401', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nonexistent@wmsu.edu.ph', password: 'WrongPassword' }),
    });
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.success, false);
  });

  await t.test('Protected user endpoint rejects unauthenticated request with 401', async () => {
    const res = await fetch(`${baseUrl}/api/reservations/mine`);
    assert.equal(res.status, 401);
  });

  await t.test('Waitlist and notification endpoints reject unauthenticated requests', async () => {
    const notificationsRes = await fetch(`${baseUrl}/api/notifications`);
    assert.equal(notificationsRes.status, 401);

    const preBookingsRes = await fetch(`${baseUrl}/api/prebookings/mine`);
    assert.equal(preBookingsRes.status, 401);

    const createPreBookingRes = await fetch(`${baseUrl}/api/prebookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(createPreBookingRes.status, 401);
  });

  await t.test('Admin dashboard rejects unauthenticated request with 401', async () => {
    const res = await fetch(`${baseUrl}/api/admin/dashboard`);
    assert.equal(res.status, 401);
  });

  await t.test('Staff dashboard rejects unauthenticated request with 401', async () => {
    const res = await fetch(`${baseUrl}/api/staff/dashboard`);
    assert.equal(res.status, 401);
  });
});
