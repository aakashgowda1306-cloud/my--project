import type { Answer, PublicChallenge } from '../shared/types.js';
import type { ArrangeChallenge, Challenge } from './content/schema.js';

export class InvalidAnswer extends Error {
  constructor(message = 'invalid answer') {
    super(message);
    this.name = 'InvalidAnswer';
  }
}

function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledSteps(c: ArrangeChallenge): ArrangeChallenge['steps'] {
  const rand = mulberry32(fnv1a(c.id));
  const out = c.steps.map((x) => ({ id: x.id, text: x.text }));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (out.every((x, i) => x.id === c.steps[i].id)) out.push(out.shift()!);
  return out;
}

export function publicView(c: Challenge): PublicChallenge {
  const head = {
    title: c.title,
    difficulty: c.difficulty,
    scene: c.scene,
    scenario: c.scenario,
    concepts: [...c.concepts],
  };
  if (c.format === 'arrange') return { ...head, format: 'arrange', steps: shuffledSteps(c) };
  return {
    ...head,
    format: 'pick',
    variant: c.variant,
    question: c.question,
    ...(c.listing ? { listing: [...c.listing] } : {}),
    options: c.options.map((o) => ({ id: o.id, text: o.text })),
  };
}

export function check(
  c: Challenge,
  a: Answer,
): { correct: boolean; correctCount?: number; hint?: string } {
  const raw = a as { order?: unknown; choice?: unknown } | null;
  if (c.format === 'arrange') {
    const order = raw?.order;
    const ids = c.steps.map((s) => s.id);
    if (
      !Array.isArray(order) ||
      order.length !== ids.length ||
      !order.every((x) => typeof x === 'string') ||
      new Set(order).size !== order.length ||
      !order.every((x) => ids.includes(x))
    )
      throw new InvalidAnswer('order must list every step id exactly once');
    const given = order as string[];
    const firstWrong = given.findIndex((id, i) => id !== ids[i]);
    if (firstWrong === -1) return { correct: true };
    return {
      correct: false,
      correctCount: given.filter((id, i) => id === ids[i]).length,
      hint: c.hints[ids[firstWrong]],
    };
  }
  const choice = raw?.choice;
  if (typeof choice !== 'string' || !c.options.some((o) => o.id === choice))
    throw new InvalidAnswer('choice must be one of the options');
  if (choice === c.answer) return { correct: true };
  return { correct: false, hint: c.optionHints[choice] };
}
