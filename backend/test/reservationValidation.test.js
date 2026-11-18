import test from 'node:test';
import assert from 'node:assert/strict';
import { reservationController } from '../src/controllers/reservationController.js';

test('Reservation Controller - Business Rules & Validation', async (t) => {
  await t.test('Rejects request when required fields are missing', async () => {
    let statusCode = null;
    let jsonBody = null;

    const req = {
      body: { vehicle_id: 1, slot_id: 2 }, // missing start_time, end_time
      user: { id: 1, role: 'user' }
    };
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

    await reservationController.createReservation(req, res);

    assert.equal(statusCode, 400);
    assert.match(jsonBody.message, /required/i);
  });

  await t.test('Rejects request when end_time is earlier than or equal to start_time', async () => {
    let statusCode = null;
    let jsonBody = null;

    const now = new Date();
    const earlier = new Date(now.getTime() - 3600000);

    const req = {
      body: {
        vehicle_id: 1,
        slot_id: 2,
        start_time: now.toISOString(),
        end_time: earlier.toISOString()
      },
      user: { id: 1, role: 'user' }
    };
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

    await reservationController.createReservation(req, res);

    assert.equal(statusCode, 400);
    assert.match(jsonBody.message, /end_time must be after start_time/i);
  });

  await t.test('Rejects reservation exceeding maximum allowed duration of 24 hours', async () => {
    let statusCode = null;
    let jsonBody = null;

    const start = new Date('2026-11-20T08:00:00Z');
    const end = new Date('2026-11-21T09:00:00Z'); // 25 hours later

    const req = {
      body: {
        vehicle_id: 1,
        slot_id: 2,
        start_time: start.toISOString(),
        end_time: end.toISOString()
      },
      user: { id: 1, role: 'user' }
    };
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

    await reservationController.createReservation(req, res);

    assert.equal(statusCode, 400);
    assert.match(jsonBody.message, /cannot exceed 24 hours/i);
  });

  await t.test('Rejects invalid date strings', async () => {
    let statusCode = null;
    let jsonBody = null;

    const req = {
      body: {
        vehicle_id: 1,
        slot_id: 2,
        start_time: 'not-a-date',
        end_time: 'invalid'
      },
      user: { id: 1, role: 'user' }
    };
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

    await reservationController.createReservation(req, res);

    assert.equal(statusCode, 400);
    assert.match(jsonBody.message, /valid ISO dates/i);
  });
});
