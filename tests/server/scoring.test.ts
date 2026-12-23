import { describe, expect, it } from 'vitest';
import { applySolve, BASE_XP, effectiveStreak, xpFor, type StreakState } from '../../server/scoring.js';

const empty: StreakState = { current: 0, best: 0, lastDay: null, reachedAt: null };

describe('xpFor', () => {
  it('uses the base XP per slot', () => {
    expect(BASE_XP).toEqual({ easy: 20, medium: 40, hard: 60 });
  });

  it('takes 25% off per wrong try, with a 25% floor', () => {
    expect(xpFor('medium', 0)).toBe(40);
    expect(xpFor('medium', 1)).toBe(30);
    expect(xpFor('medium', 3)).toBe(10);
    expect(xpFor('medium', 9)).toBe(10);
    expect(xpFor('hard', 2)).toBe(30);
    expect(xpFor('easy', 1)).toBe(15);
  });
});

describe('applySolve', () => {
  it('starts a streak at 1 on the first solve', () => {
    const s = applySolve(empty, '2026-12-20', '2026-12-20T09:00:00.000Z');
    expect(s).toEqual({
      current: 1,
      best: 1,
      lastDay: '2026-12-20',
      reachedAt: '2026-12-20T09:00:00.000Z',
    });
  });

  it('leaves the state unchanged for a second solve on the same day', () => {
    const first = applySolve(empty, '2026-12-20', '2026-12-20T09:00:00.000Z');
    const again = applySolve(first, '2026-12-20', '2026-12-20T18:00:00.000Z');
    expect(again).toEqual(first);
  });

  it('extends the streak when the previous solve was yesterday', () => {
    const day1 = applySolve(empty, '2026-12-20', '2026-12-20T09:00:00.000Z');
    const day2 = applySolve(day1, '2026-12-21', '2026-12-21T09:00:00.000Z');
    expect(day2.current).toBe(2);
    expect(day2.best).toBe(2);
    expect(day2.lastDay).toBe('2026-12-21');
    expect(day2.reachedAt).toBe('2026-12-21T09:00:00.000Z');
  });

  it('resets current to 1 after a gap day and keeps best', () => {
    const day1 = applySolve(empty, '2026-12-20', '2026-12-20T09:00:00.000Z');
    const day2 = applySolve(day1, '2026-12-21', '2026-12-21T09:00:00.000Z');
    const gap = applySolve(day2, '2026-12-23', '2026-12-23T09:00:00.000Z');
    expect(gap.current).toBe(1);
    expect(gap.best).toBe(2);
    expect(gap.lastDay).toBe('2026-12-23');
    expect(gap.reachedAt).toBe('2026-12-23T09:00:00.000Z');
  });

  it('crosses month boundaries as consecutive days', () => {
    const jan31 = applySolve(empty, '2026-01-31', '2026-01-31T09:00:00.000Z');
    const feb1 = applySolve(jan31, '2026-02-01', '2026-02-01T09:00:00.000Z');
    expect(feb1.current).toBe(2);
  });

  it('does not mutate its input', () => {
    const before: StreakState = { current: 1, best: 1, lastDay: '2026-12-20', reachedAt: 'x' };
    const snapshot = { ...before };
    const out = applySolve(before, '2026-12-21', 'y');
    expect(before).toEqual(snapshot);
    expect(out).not.toBe(before);
  });
});

describe('effectiveStreak', () => {
  const s: StreakState = { current: 2, best: 2, lastDay: '2026-12-21', reachedAt: 'x' };

  it('is current when the last solve was today', () => {
    expect(effectiveStreak(s, '2026-12-21')).toBe(2);
  });

  it('is current when the last solve was yesterday', () => {
    expect(effectiveStreak(s, '2026-12-22')).toBe(2);
  });

  it('is 0 when the last solve was two or more days ago', () => {
    expect(effectiveStreak(s, '2026-12-23')).toBe(0);
  });

  it('is 0 with no solves yet', () => {
    expect(effectiveStreak(empty, '2026-12-23')).toBe(0);
  });
});
