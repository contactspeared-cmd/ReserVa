import React from 'react';
import { it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QrScanner } from '../components/console/QrScanner';

vi.mock('html5-qrcode', () => ({
  Html5Qrcode: class {
    isScanning = false;
    start() { return Promise.reject(new Error('NotFoundError')); }
    stop() { throw new Error('Cannot stop, scanner is not running or paused.'); }
  },
}));

it('closing the scanner when the camera never started does not crash the page', async () => {
  const { unmount } = render(<QrScanner onScan={() => {}} onClose={() => {}} />);
  await screen.findByText('Camera unavailable');
  expect(() => unmount()).not.toThrow();
});
