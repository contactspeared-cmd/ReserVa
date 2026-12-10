import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../src/app.js';
import { isOriginAllowed } from '../src/config/cors.js';
import { parsePositiveIntId } from '../src/middleware/validate.js';
import { createRateLimiter } from '../src/middleware/rateLimit.js';
import { signToken } from '../src/middleware/authGuard.js';
import { initSocket, closeSocket } from '../src/services/socketService.js';
import {
  registerSchema,
  changePasswordSchema,
  composeFullName,
} from '../src/controllers/authController.js';

test('Backend Hardening Suite', async (t) => {
  let server;
  let baseUrl;

  await new Promise((resolve) => {
    server = http.createServer(app);
    initSocket(server, 'http://localhost:5173');
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });

  t.after(async () => {
    await closeSocket();
    await new Promise((resolve) => server.close(resolve));
  });

  await t.test('CORS allowlist rejects disallowed origins', () => {
    assert.equal(isOriginAllowed(undefined, 'http://localhost:5173'), true);
    assert.equal(isOriginAllowed('http://localhost:5173', 'http://localhost:5173'), true);
    assert.equal(isOriginAllowed('http://127.0.0.1:3000', 'http://localhost:5173'), true);
    assert.equal(isOriginAllowed('https://evil.example.com', 'http://localhost:5173'), false);
  });

  await t.test('CORS middleware returns 403 for disallowed Origin header', async () => {
    const res = await fetch(`${baseUrl}/api/zones`, {
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(res.status, 403);
    const body = await res.json();
    assert.equal(body.success, false);
  });

  await t.test('Security headers are present on responses', async () => {
    const res = await fetch(`${baseUrl}/api/nonexistent-route`);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(res.headers.get('x-xss-protection'), '1; mode=block');
  });

  await t.test('Public /uploads static route is disabled', async () => {
    const res = await fetch(`${baseUrl}/uploads/test.pdf`);
    assert.equal(res.status, 404);
  });

  await t.test('parsePositiveIntId validates numeric IDs strictly', () => {
    assert.equal(parsePositiveIntId('42'), 42);
    assert.equal(parsePositiveIntId('0'), null);
    assert.equal(parsePositiveIntId('-5'), null);
    assert.equal(parsePositiveIntId('abc'), null);
    assert.equal(parsePositiveIntId('12abc'), null);
    assert.equal(parsePositiveIntId(''), null);
  });

  await t.test('Invalid :id parameter returns 400 instead of 500', async () => {
    const res = await fetch(`${baseUrl}/api/zones/not-a-number`);
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.success, false);
  });

  await t.test('Rate limiter blocks requests exceeding max threshold with 429', () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });
    const makeRes = () => {
      const headers = {};
      return {
        statusCode: 200,
        body: null,
        setHeader(k, v) { headers[k] = v; },
        status(code) { this.statusCode = code; return this; },
        json(payload) { this.body = payload; return this; },
        headers,
      };
    };

    const req = { ip: '10.0.0.1', socket: { remoteAddress: '10.0.0.1' } };
    let nextCount = 0;

    limiter(req, makeRes(), () => { nextCount += 1; });
    limiter(req, makeRes(), () => { nextCount += 1; });

    const res3 = makeRes();
    limiter(req, res3, () => { nextCount += 1; });

    assert.equal(nextCount, 2);
    assert.equal(res3.statusCode, 429);
    assert.equal(res3.body.success, false);
  });

  await t.test('Auth endpoints enforce validation and change-password requires auth', async () => {
    const res = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: 'old', newPassword: 'newpassword123' }),
    });
    assert.equal(res.status, 401);
  });

  await t.test('signToken produces verifiable JWT for Socket.IO / API', () => {
    const token = signToken({
      id: 99,
      email: 'test@wmsu.edu.ph',
      role: 'user',
      fullName: 'Test User',
      memberType: 'user',
    });
    assert.equal(typeof token, 'string');
    assert.equal(token.split('.').length, 3);
  });

  await t.test('composeFullName formats structured name parts cleanly', () => {
    assert.equal(
      composeFullName({
        firstName: 'Maria',
        middleInitial: 'C',
        lastName: 'Santos',
        suffix: 'Jr.',
      }),
      'Maria C. Santos Jr.'
    );
    assert.equal(
      composeFullName({
        firstName: 'Juan',
        middleInitial: '',
        lastName: 'Dela Cruz',
        suffix: '',
      }),
      'Juan Dela Cruz'
    );
  });

  await t.test('registerSchema enforces @wmsu.edu.ph email, strong password, confirmPassword, and field rules', () => {
    const valid = registerSchema.safeParse({
      firstName: 'Maria',
      lastName: 'Santos',
      middleInitial: 'C',
      suffix: 'Jr.',
      email: 'Maria.Santos@WMSU.EDU.PH',
      password: 'Password1!',
      confirmPassword: 'Password1!',
      phone: '09171234567',
      college: 'CCS',
    });
    assert.equal(valid.success, true);

    const badEmail = registerSchema.safeParse({
      firstName: 'Maria',
      lastName: 'Santos',
      email: 'maria@gmail.com',
      password: 'Password1!',
    });
    assert.equal(badEmail.success, false);

    const weakPassword = registerSchema.safeParse({
      firstName: 'Maria',
      lastName: 'Santos',
      email: 'maria@wmsu.edu.ph',
      password: 'password123',
    });
    assert.equal(weakPassword.success, false);

    const mismatch = registerSchema.safeParse({
      firstName: 'Maria',
      lastName: 'Santos',
      email: 'maria@wmsu.edu.ph',
      password: 'Password1!',
      confirmPassword: 'Password2!',
    });
    assert.equal(mismatch.success, false);

    const badPhone = registerSchema.safeParse({
      firstName: 'Maria',
      lastName: 'Santos',
      email: 'maria@wmsu.edu.ph',
      password: 'Password1!',
      phone: '0917-abc-123',
    });
    assert.equal(badPhone.success, false);

    const emptyCollege = registerSchema.safeParse({
      firstName: 'Maria',
      lastName: 'Santos',
      email: 'maria@wmsu.edu.ph',
      password: 'Password1!',
      college: '   ',
    });
    assert.equal(emptyCollege.success, false);
  });

  await t.test('changePasswordSchema enforces strong password requirements', () => {
    assert.equal(
      changePasswordSchema.safeParse({ currentPassword: 'Old1!', newPassword: 'weak' }).success,
      false
    );
    assert.equal(
      changePasswordSchema.safeParse({ currentPassword: 'Old1!', newPassword: 'StrongPass1!' }).success,
      true
    );
  });
});
