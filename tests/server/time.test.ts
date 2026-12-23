import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, gameDate, isValidGameDate, secondsUntilRollover, weekStart } from '../../server/time.js';

describe('game clock (IST)', () => {
  it('rolls the game date over at 00:00 IST', () => {
    expect(gameDate(new Date('2026-12-20T18:29:59Z'))).toBe('2026-12-20');
    expect(gameDate(new Date('2026-12-20T18:30:00Z'))).toBe('2026-12-21');
  });
  it('counts seconds until rollover', () => {
    expect(secondsUntilRollover(new Date('2026-12-20T18:29:59Z'))).toBe(1);
    expect(secondsUntilRollover(new Date('2026-12-20T18:30:00Z'))).toBe(86400);
  });
  it('does date math', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(daysBetween('2026-12-06', '2026-12-21')).toBe(15);
  });
  it('finds the Monday of a week', () => {
    expect(weekStart('2026-12-20')).toBe('2026-12-14');
    expect(weekStart('2026-12-21')).toBe('2026-12-21');
  });
  it('validates game dates strictly', () => {
    expect(isValidGameDate('2026-12-21')).toBe(true);
    expect(isValidGameDate('2026-02-30')).toBe(false);
    expect(isValidGameDate('2026-2-3')).toBe(false);
  });
});
