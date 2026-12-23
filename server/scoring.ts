import { addDays, type GameDate } from './time.js';
import type { Slot } from '../shared/types.js';

export const BASE_XP: Record<Slot, number> = { easy: 20, medium: 40, hard: 60 };

/** XP for a first solve: base reduced 25% per wrong try, never below 25% of base. */
export function xpFor(slot: Slot, wrongCount: number): number {
  return Math.round(BASE_XP[slot] * Math.max(0.25, 1 - 0.25 * wrongCount));
}

export type StreakState = {
  current: number;
  best: number;
  lastDay: GameDate | null;
  reachedAt: string | null;
};

/** Record a solve on `today`. Returns a new state; the input is not mutated. */
export function applySolve(s: StreakState, today: GameDate, nowIso: string): StreakState {
  if (s.lastDay === today) return { ...s };

  const current = s.lastDay === addDays(today, -1) ? s.current + 1 : 1;
  return {
    current,
    best: Math.max(s.best, current),
    lastDay: today,
    reachedAt: nowIso,
  };
}

/** The streak a player still has: it lapses once a whole day passes without a solve. */
export function effectiveStreak(s: StreakState, today: GameDate): number {
  if (s.lastDay === null) return 0;
  if (s.lastDay === today || s.lastDay === addDays(today, -1)) return s.current;
  return 0;
}
