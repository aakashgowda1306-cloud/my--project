import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadContent } from '../../server/content/load.js';

const dir = join(process.cwd(), 'content');
const SLOTS = ['easy', 'medium', 'hard'] as const;

describe('real content', () => {
  const { challenges, schedule } = loadContent(dir);

  it('loads and has a schedule', () => {
    expect(schedule.length).toBeGreaterThanOrEqual(3);
    expect(challenges.size).toBeGreaterThanOrEqual(9);
  });
  it('matches difficulty to slot', () => {
    for (const day of schedule)
      for (const slot of SLOTS) expect(challenges.get(day[slot])!.difficulty).toBe(slot);
  });
  it('schedules no challenge twice', () => {
    const ids = schedule.flatMap((d) => SLOTS.map((s) => d[s]));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('has coherent arrange and pick challenges', () => {
    for (const c of challenges.values()) {
      if (c.format === 'arrange') {
        const ids = c.steps.map((s) => s.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(Object.keys(c.hints).sort()).toEqual([...ids].sort());
      } else {
        const ids = c.options.map((o) => o.id);
        expect(ids).toContain(c.answer);
        expect(Object.keys(c.optionHints).sort()).toEqual(ids.filter((i) => i !== c.answer).sort());
        if (c.variant === 'bug') expect((c.listing ?? []).length).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('loadContent errors', () => {
  it('names the bad file', () => {
    const d = mkdtempSync(join(tmpdir(), 'quizy-'));
    mkdirSync(join(d, 'challenges'));
    writeFileSync(join(d, 'challenges', 'broken-one.json'), JSON.stringify({ id: 'broken-one' }));
    writeFileSync(join(d, 'schedule.json'), '[]');
    expect(() => loadContent(d)).toThrow(/broken-one\.json/);
  });
  it('rejects unknown ids in the schedule', () => {
    const d = mkdtempSync(join(tmpdir(), 'quizy-'));
    mkdirSync(join(d, 'challenges'));
    writeFileSync(join(d, 'schedule.json'), JSON.stringify([{ easy: 'x', medium: 'y', hard: 'z' }]));
    expect(() => loadContent(d)).toThrow(/unknown challenge "x"/);
  });
});
