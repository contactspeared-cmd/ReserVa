import { it, expect } from 'vitest';
import { matchesDesk } from '../pages/staff/StaffCheckInPage';

it('finds a driver by plate, name, slot, phone or reference', () => {
  const r = { vehicle: { plateNumber: 'ABC 1234', type: 'car' }, user: { fullName: 'Maria Santos', phone: '09171234567' }, slot: { slotNumber: 'A1-07' }, referenceCode: 'WMSU-RES-7K2M-9QXD' };
  for (const t of ['abc1234', 'ABC 12', 'santos', 'maria s', 'a107', 'A1-07', '0917', '7k2m']) expect(matchesDesk(r, t)).toBe(true);
  expect(matchesDesk(r, 'zzz')).toBe(false);
  expect(matchesDesk(r, '', 'motorcycle')).toBe(false);
  expect(matchesDesk(r, '', 'car')).toBe(true);
});
