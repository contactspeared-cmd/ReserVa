import test from 'node:test';
import assert from 'node:assert/strict';
import { forgotPasswordSchema, resetPasswordSchema } from '../src/controllers/authController.js';

test('password reset validation', async (t) => {
  await t.test('forgot-password needs an email', () => {
    assert.equal(forgotPasswordSchema.safeParse({ email: 'nope' }).success, false);
    assert.equal(forgotPasswordSchema.safeParse({ email: 'a@wmsu.edu.ph' }).success, true);
  });
  await t.test('reset requires a strong, confirmed password and a token', () => {
    const token = 'x'.repeat(43);
    assert.equal(resetPasswordSchema.safeParse({ token, password: 'weak' }).success, false);
    assert.equal(resetPasswordSchema.safeParse({ token, password: 'Strong@123', confirmPassword: 'Other@123' }).success, false);
    assert.equal(resetPasswordSchema.safeParse({ token: 'short', password: 'Strong@123' }).success, false);
    assert.equal(resetPasswordSchema.safeParse({ token, password: 'Strong@123', confirmPassword: 'Strong@123' }).success, true);
  });
});
