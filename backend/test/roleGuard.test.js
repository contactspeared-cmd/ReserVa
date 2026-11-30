import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

const TEST_SECRET = 'test_secret_key_12345';

function mockRequireAuth(token, secret = TEST_SECRET) {
  if (!token || !token.startsWith('Bearer ')) {
    return { status: 401, error: 'Authentication required' };
  }
  try {
    const rawToken = token.split(' ')[1];
    const decoded = jwt.verify(rawToken, secret);
    return { status: 200, user: decoded };
  } catch (err) {
    return { status: 401, error: 'Invalid or expired session token' };
  }
}

function mockRequireAdmin(user) {
  if (!user) return { status: 401, error: 'Authentication required' };
  if (user.role !== 'admin') return { status: 403, error: 'Admin access required' };
  return { status: 200, authorized: true };
}

test('Authentication & RBAC Middleware Enforcement', async (t) => {
  const adminPayload = { id: 1, email: 'admin@wmsu.edu.ph', role: 'admin', fullName: 'Admin User' };
  const userPayload = { id: 2, email: 'student@wmsu.edu.ph', role: 'user', fullName: 'Student User' };

  const adminToken = `Bearer ${jwt.sign(adminPayload, TEST_SECRET)}`;
  const userToken = `Bearer ${jwt.sign(userPayload, TEST_SECRET)}`;
  const invalidToken = 'Bearer invalid.jwt.token';

  await t.test('Rejects request without authorization header', () => {
    const res = mockRequireAuth(null);
    assert.equal(res.status, 401);
  });

  await t.test('Rejects request with invalid JWT signature', () => {
    const res = mockRequireAuth(invalidToken);
    assert.equal(res.status, 401);
  });

  await t.test('Accepts valid JWT for student user', () => {
    const res = mockRequireAuth(userToken);
    assert.equal(res.status, 200);
    assert.equal(res.user.email, 'student@wmsu.edu.ph');
  });

  await t.test('Admin check blocks regular student user with 403', () => {
    const authRes = mockRequireAuth(userToken);
    const adminRes = mockRequireAdmin(authRes.user);
    assert.equal(adminRes.status, 403);
  });

  await t.test('Admin check allows admin user with 200', () => {
    const authRes = mockRequireAuth(adminToken);
    const adminRes = mockRequireAdmin(authRes.user);
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.authorized, true);
  });
});
