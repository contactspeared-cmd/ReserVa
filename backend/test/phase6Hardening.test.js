import test from 'node:test';
import assert from 'node:assert/strict';
import { hasValidSignature } from '../src/middleware/uploadMiddleware.js';
import { isOriginAllowed } from '../src/config/cors.js';

test('upload signature check', () => {
  assert.equal(hasValidSignature(Buffer.from('%PDF-1.7'), 'application/pdf'), true);
  assert.equal(hasValidSignature(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 'image/png'), true);
  assert.equal(hasValidSignature(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg'), true);
  assert.equal(hasValidSignature(Buffer.from('<html><script>'), 'application/pdf'), false, 'HTML renamed to .pdf');
  assert.equal(hasValidSignature(Buffer.from('MZ\x90\x00'), 'image/png'), false, 'executable renamed to .png');
  assert.equal(hasValidSignature(Buffer.from('%PDF'), 'text/html'), false, 'unknown type');
});

test('CORS allows localhost only outside production', () => {
  const prev = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'production';
    assert.equal(isOriginAllowed('http://localhost:3000', 'https://reserva.example.edu'), false);
    assert.equal(isOriginAllowed('https://reserva.example.edu', 'https://reserva.example.edu'), true);
    process.env.NODE_ENV = 'development';
    assert.equal(isOriginAllowed('http://localhost:3000', 'https://reserva.example.edu'), true);
  } finally {
    process.env.NODE_ENV = prev;
  }
});
