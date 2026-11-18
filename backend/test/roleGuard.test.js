import test from 'node:test';
import assert from 'node:assert/strict';
import { requireUser, requireAdmin } from '../src/middleware/roleGuard.js';

test('roleGuard middleware - RBAC enforcement', async (t) => {
  await t.test('requireUser rejects unauthenticated requests with 401', () => {
    let statusCode = null;
    let jsonBody = null;
    let nextCalled = false;

    const req = { user: null };
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(body) {
        jsonBody = body;
        return this;
      }
    };
    const next = () => { nextCalled = true; };

    requireUser(req, res, next);

    assert.equal(statusCode, 401);
    assert.match(jsonBody.message, /Authentication required/i);
    assert.equal(nextCalled, false);
  });

  await t.test('requireUser rejects admin users from student routes with 403', () => {
    let statusCode = null;
    let jsonBody = null;
    let nextCalled = false;

    const req = { user: { id: 1, role: 'admin' } };
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(body) {
        jsonBody = body;
        return this;
      }
    };
    const next = () => { nextCalled = true; };

    requireUser(req, res, next);

    assert.equal(statusCode, 403);
    assert.match(jsonBody.message, /Admins cannot access user operations/i);
    assert.equal(nextCalled, false);
  });

  await t.test('requireUser allows regular student users', () => {
    let nextCalled = false;
    const req = { user: { id: 2, role: 'user' } };
    const res = {};
    const next = () => { nextCalled = true; };

    requireUser(req, res, next);

    assert.equal(nextCalled, true);
  });

  await t.test('requireAdmin rejects unauthenticated requests with 401', () => {
    let statusCode = null;
    let jsonBody = null;
    let nextCalled = false;

    const req = { user: null };
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(body) {
        jsonBody = body;
        return this;
      }
    };
    const next = () => { nextCalled = true; };

    requireAdmin(req, res, next);

    assert.equal(statusCode, 401);
    assert.match(jsonBody.message, /Authentication required/i);
    assert.equal(nextCalled, false);
  });

  await t.test('requireAdmin rejects regular user from admin route with 403', () => {
    let statusCode = null;
    let jsonBody = null;
    let nextCalled = false;

    const req = { user: { id: 2, role: 'user' } };
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(body) {
        jsonBody = body;
        return this;
      }
    };
    const next = () => { nextCalled = true; };

    requireAdmin(req, res, next);

    assert.equal(statusCode, 403);
    assert.match(jsonBody.message, /Admin access required/i);
    assert.equal(nextCalled, false);
  });

  await t.test('requireAdmin allows admin users', () => {
    let nextCalled = false;
    const req = { user: { id: 1, role: 'admin' } };
    const res = {};
    const next = () => { nextCalled = true; };

    requireAdmin(req, res, next);

    assert.equal(nextCalled, true);
  });
});
