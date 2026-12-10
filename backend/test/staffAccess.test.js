import test from 'node:test';
import assert from 'node:assert/strict';
import { requireStaff } from '../src/middleware/authGuard.js';

function invoke(user) {
  let outcome = null;
  const req = { user };
  const res = {
    code: 200,
    status(code) {
      this.code = code;
      return this;
    },
    json(payload) {
      outcome = { status: this.code, payload };
    },
  };

  requireStaff(req, res, () => {
    outcome = { status: 200, next: true };
  });

  return outcome;
}

test('Staff RBAC middleware', async (t) => {
  await t.test('allows staff accounts through', () => {
    const result = invoke({ role: 'staff' });
    assert.equal(result.status, 200);
    assert.equal(result.next, true);
  });

  await t.test('allows administrators through', () => {
    const result = invoke({ role: 'admin' });
    assert.equal(result.status, 200);
    assert.equal(result.next, true);
  });

  await t.test('blocks regular users with 403', () => {
    const result = invoke({ role: 'user' });
    assert.equal(result.status, 403);
  });

  await t.test('rejects unauthenticated requests with 401', () => {
    const result = invoke(undefined);
    assert.equal(result.status, 401);
  });
});
