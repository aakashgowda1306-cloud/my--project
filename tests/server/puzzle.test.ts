import { describe, expect, it } from 'vitest';
import { loadContent } from '../../server/content/load.js';
import { check, InvalidAnswer, publicView } from '../../server/puzzle.js';
import type { ArrangeChallenge, PickChallenge } from '../../server/content/schema.js';

const { challenges } = loadContent('content');
const elevator = challenges.get('the-elevator-problem') as ArrangeChallenge;
const movie = challenges.get('movie-seat-booking') as PickChallenge;
const correctOrder = elevator.steps.map((s) => s.id);
const s = elevator.steps;
const mockupStart = [s[3], s[0], s[5], s[2], s[4], s[1]].map((x) => x.id);

describe('publicView', () => {
  it('never leaks keys, hints or explanation', () => {
    for (const c of challenges.values()) {
      const json = JSON.stringify(publicView(c));
      for (const k of ['"hints"', '"explanation"', '"answer"', '"optionHints"']) expect(json).not.toContain(k);
      expect(json).not.toContain(c.explanation);
    }
  });

  it('shuffles arrange steps stably and never in correct order', () => {
    for (const c of challenges.values()) {
      if (c.format !== 'arrange') continue;
      const a = publicView(c);
      const b = publicView(c);
      if (a.format !== 'arrange' || b.format !== 'arrange') throw new Error('format');
      expect(a.steps).toEqual(b.steps);
      expect(a.steps.map((x) => x.id)).not.toEqual(c.steps.map((x) => x.id));
      expect([...a.steps.map((x) => x.id)].sort()).toEqual(c.steps.map((x) => x.id).sort());
    }
  });

  it('keeps pick options in file order', () => {
    const v = publicView(movie);
    if (v.format !== 'pick') throw new Error('format');
    expect(v.options).toEqual(movie.options);
  });
});

describe('check arrange', () => {
  it('accepts the correct order', () => {
    expect(check(elevator, { order: correctOrder })).toEqual({ correct: true });
  });
  it('counts positions (e sits in its slot) and hints the first wrong step', () => {
    const r = check(elevator, { order: mockupStart });
    expect(r).toEqual({ correct: false, correctCount: 1, hint: elevator.hints[s[0].id] });
  });
  it('reports partial progress', () => {
    const order = [...correctOrder];
    [order[4], order[5]] = [order[5], order[4]];
    expect(check(elevator, { order })).toEqual({ correct: false, correctCount: 4, hint: elevator.hints[s[4].id] });
  });
});

describe('check pick', () => {
  it('accepts the answer', () => {
    expect(check(movie, { choice: movie.answer })).toEqual({ correct: true });
  });
  it('returns the option hint when wrong', () => {
    expect(check(movie, { choice: 'a' })).toEqual({ correct: false, hint: movie.optionHints.a });
  });
});

describe('InvalidAnswer', () => {
  const bad: [string, any, any][] = [
    ['duplicate id', elevator, { order: [...correctOrder.slice(0, 5), correctOrder[0]] }],
    ['missing id', elevator, { order: [...correctOrder.slice(0, 5), 'zz'] }],
    ['unknown id', elevator, { order: ['zz', ...correctOrder.slice(1)] }],
    ['short order', elevator, { order: correctOrder.slice(0, 5) }],
    ['unknown choice', movie, { choice: 'z' }],
    ['order on pick', movie, { order: ['a', 'b', 'c', 'd'] }],
    ['choice on arrange', elevator, { choice: 'a' }],
    ['empty object', elevator, {}],
    ['empty object pick', movie, {}],
    ['non-string order entry', elevator, { order: [1, 2, 3, 4, 5, 6] }],
  ];
  it.each(bad)('rejects %s', (_n, c, a) => {
    expect(() => check(c, a)).toThrow(InvalidAnswer);
  });
});
