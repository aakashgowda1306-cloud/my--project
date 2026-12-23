import { describe, expect, it } from 'vitest';
import { dayIndex, setFor } from '../../server/schedule.js';
import type { ScheduleDay } from '../../server/content/schema.js';

const schedule: ScheduleDay[] = [
  { easy: 'a-e', medium: 'a-m', hard: 'a-h' },
  { easy: 'b-e', medium: 'b-m', hard: 'b-h' },
  { easy: 'c-e', medium: 'c-m', hard: 'c-h' },
];
const launch = '2026-12-01';

describe('schedule', () => {
  it('computes the day index', () => {
    expect(dayIndex('2026-12-01', launch)).toBe(0);
    expect(dayIndex('2026-12-05', launch)).toBe(4);
    expect(dayIndex('2026-11-30', launch)).toBe(-1);
  });
  it('returns null before launch', () => {
    expect(setFor('2026-11-30', launch, schedule)).toBeNull();
  });
  it('returns day 0 on launch day', () => {
    const s = setFor('2026-12-01', launch, schedule)!;
    expect(s.day).toBe(0);
    expect(s.rerun).toBe(false);
    expect(s.ids).toEqual(schedule[0]);
  });
  it('wraps and flags reruns', () => {
    const s = setFor('2026-12-04', launch, schedule)!;
    expect(s.day).toBe(3);
    expect(s.rerun).toBe(true);
    expect(s.ids).toEqual(schedule[0]);
    expect(setFor('2026-12-03', launch, schedule)!.rerun).toBe(false);
  });
});
