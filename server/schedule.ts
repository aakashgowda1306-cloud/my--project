import { daysBetween, type GameDate } from './time.js';
import type { ScheduleDay } from './content/schema.js';

/** 0-based day number since launch; negative before launch. */
export function dayIndex(date: GameDate, launch: GameDate): number {
  return daysBetween(launch, date);
}

export function setFor(
  date: GameDate,
  launch: GameDate,
  schedule: ScheduleDay[],
): { day: number; rerun: boolean; ids: ScheduleDay } | null {
  const n = dayIndex(date, launch);
  if (n < 0 || schedule.length === 0) return null;
  return { day: n, rerun: n >= schedule.length, ids: schedule[n % schedule.length] };
}
