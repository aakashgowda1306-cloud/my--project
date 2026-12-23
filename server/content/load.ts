import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SLOTS } from '../../shared/types.js';
import { challengeSchema, scheduleSchema, type Challenge, type ScheduleDay } from './schema.js';

function readJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    throw new Error(`${file}: ${(e as Error).message}`);
  }
}

export function loadContent(dir: string): { challenges: Map<string, Challenge>; schedule: ScheduleDay[] } {
  const challengeDir = join(dir, 'challenges');
  const challenges = new Map<string, Challenge>();
  const files = readdirSync(challengeDir).filter((f) => f.endsWith('.json')).sort();
  for (const name of files) {
    const file = join(challengeDir, name);
    const parsed = challengeSchema.safeParse(readJson(file));
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ');
      throw new Error(`${file}: ${issues}`);
    }
    if (parsed.data.id !== name.slice(0, -'.json'.length))
      throw new Error(`${file}: id "${parsed.data.id}" must match the file name`);
    challenges.set(parsed.data.id, parsed.data);
  }

  const scheduleFile = join(dir, 'schedule.json');
  const parsedSchedule = scheduleSchema.safeParse(readJson(scheduleFile));
  if (!parsedSchedule.success) {
    const issues = parsedSchedule.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`${scheduleFile}: ${issues}`);
  }
  parsedSchedule.data.forEach((day, n) => {
    for (const slot of SLOTS) {
      const c = challenges.get(day[slot]);
      if (!c) throw new Error(`${scheduleFile}: day ${n + 1} ${slot}: unknown challenge "${day[slot]}"`);
      if (c.difficulty !== slot)
        throw new Error(`${scheduleFile}: day ${n + 1} ${slot}: "${c.id}" has difficulty ${c.difficulty}`);
    }
  });
  return { challenges, schedule: parsedSchedule.data };
}
