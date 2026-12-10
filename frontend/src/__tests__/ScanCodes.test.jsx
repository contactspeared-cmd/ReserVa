import { it, expect } from 'vitest';
import { bayQr, parseScan, passQr } from '../utils/qr';

it('reads new links and older plain codes', () => {
  expect(parseScan(passQr('WMSU-RES-7K2M-9QXD'))).toEqual({ q: 'WMSU-RES-7K2M-9QXD' });
  expect(parseScan('WMSU-RES-7K2M-9QXD')).toEqual({ q: 'WMSU-RES-7K2M-9QXD' });
  expect(parseScan(bayQr('RVBAY1.7.abcdefghijklmnop'))).toEqual({ bay: 'RVBAY1.7.abcdefghijklmnop' });
  expect(parseScan(' RVBAY1.7.abcdefghijklmnop ')).toEqual({ bay: 'RVBAY1.7.abcdefghijklmnop' });
  expect(parseScan('https://example.com/menu')).toEqual({ q: 'https://example.com/menu' });
});
