import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { signToken, verifyToken, requireAdmin, requireAuth } from '../src/middleware/authGuard.js';

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('real auth middleware and tokens', async (t) => {
  await t.test('signed tokens round-trip with the server secret', () => {
    const token = signToken({ id: 9, email: 'a@wmsu.edu.ph', role: 'admin', fullName: 'A', memberType: 'admin' });
    assert.equal(verifyToken(token).role, 'admin');
  });

  await t.test('tokens signed with another secret are rejected', () => {
    const forged = jwt.sign({ id: 1, role: 'admin' }, 'not-the-server-secret');
    assert.throws(() => verifyToken(forged));
  });

  await t.test('requireAuth rejects a missing header without touching the database', async () => {
    const res = mockRes();
    let called = false;
    await requireAuth({ headers: {} }, res, () => {
      called = true;
    });
    assert.equal(res.statusCode, 401);
    assert.equal(called, false);
  });

  await t.test('requireAuth rejects a forged token', async () => {
    const res = mockRes();
    await requireAuth({ headers: { authorization: `Bearer ${jwt.sign({ id: 1 }, 'x')}` } }, res, () => {});
    assert.equal(res.statusCode, 401);
  });

  await t.test('requireAdmin allows admins and blocks everyone else', () => {
    for (const [role, expected] of [['admin', 200], ['staff', 403], ['user', 403]]) {
      const res = mockRes();
      let passed = false;
      requireAdmin({ user: { id: 1, role } }, res, () => {
        passed = true;
      });
      assert.equal(passed ? 200 : res.statusCode, expected, role);
    }
    const res = mockRes();
    requireAdmin({}, res, () => {});
    assert.equal(res.statusCode, 401);
  });
});
