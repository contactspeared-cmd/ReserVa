import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../services/api', () => ({
  api: { getPublicRules: vi.fn(() => Promise.resolve({ rules: { dailyCutoffMinutes: 17 * 60 + 30, gracePeriodMinutes: 10 } })) },
}));

describe('booking rules from admin settings', () => {
  beforeEach(() => vi.resetModules());

  it('formats the cut-off time', async () => {
    const { cutoffLabel } = await import('../utils/rules');
    expect(cutoffLabel(16 * 60)).toBe('4:00 PM');
    expect(cutoffLabel(9 * 60 + 5)).toBe('9:05 AM');
  });

  it('applies server rules to the booking-window helpers', async () => {
    const { loadRules, RULES } = await import('../utils/rules');
    const { getStartTimeRange } = await import('../utils/operatingHours');
    await loadRules();
    expect(RULES.gracePeriodMinutes).toBe(10);
    const { closeMin } = getStartTimeRange({
      operatingHours: { open: '06:00', close: '21:00' },
      selectedDate: '2099-01-01',
      todayIso: '2026-01-01',
      durationHours: 1,
    });
    expect(closeMin).toBe(17 * 60 + 30);
  });
});
