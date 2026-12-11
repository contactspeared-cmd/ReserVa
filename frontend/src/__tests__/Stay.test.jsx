import { it, expect } from 'vitest';
import { stayTimes } from '../components/console/StayReview';
import { passState } from '../pages/user/ReservationPassPage';

const at = (t) => new Date(`2026-12-10T${t}:00+08:00`).getTime();

it('staff can let a driver stay until 8 PM, never later', () => {
  expect(stayTimes(at('18:00'), 1200, at('18:10'))).toEqual([at('18:30'), at('19:00'), at('19:30'), at('20:00')]);
  expect(stayTimes(at('18:00'), 1200, at('20:01'))).toEqual([]);
  expect(stayTimes(at('20:00'), 1200, at('19:00'))).toEqual([]);
});

it('a booking extends once, then the driver asks staff', () => {
  const now = Date.now();
  const r = { status: 'occupied', startTime: now - 3600000, endTime: now + 600000 };
  expect(passState(r, now).canExtend).toBe(true);
  const used = passState({ ...r, extendedAt: now }, now);
  expect([used.canExtend, used.canAskToStay]).toEqual([false, true]);
  expect(passState({ ...r, extendedAt: now, stayDecision: 'leave' }, now).canAskToStay).toBe(false);
});
