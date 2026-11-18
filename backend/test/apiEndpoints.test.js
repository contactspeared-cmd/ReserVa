import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../src/app.js';

test('Express API Application Pipeline & Routing', async (t) => {
  let server;
  let baseUrl;

  // Spin up ephemeral test server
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

  await t.test('GET /api/health responds with status ok', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.ok(body.timestamp);
  });

  await t.test('Request header x-user-id and x-user-role middleware extraction', async () => {
    // Calling protected user route without headers should return 401
    const unauthRes = await fetch(`${baseUrl}/api/vehicles`);
    assert.equal(unauthRes.status, 401);

    // Calling user route with admin credentials should return 403 Forbidden
    const adminOnUserRes = await fetch(`${baseUrl}/api/vehicles`, {
      headers: {
        'x-user-id': '1',
        'x-user-role': 'admin'
      }
    });
    assert.equal(adminOnUserRes.status, 403);
    const adminBody = await adminOnUserRes.json();
    assert.match(adminBody.message, /Forbidden: Admins cannot access user operations/i);
  });

  await t.test('Admin stats endpoint rejects non-admin users with 403', async () => {
    const userRes = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: {
        'x-user-id': '2',
        'x-user-role': 'user'
      }
    });
    assert.equal(userRes.status, 403);
    const body = await userRes.json();
    assert.match(body.message, /Admin access required/i);
  });
});
