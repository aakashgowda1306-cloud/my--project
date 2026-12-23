import { z } from 'zod';
import { SCENES_LIST, SLOTS } from '../../shared/types.js';

const idPattern = /^[a-z0-9-]+$/;
const text = z.string().trim().min(1);
const item = z.object({ id: text, text });

const base = {
  id: z.string().regex(idPattern),
  title: text,
  difficulty: z.enum(SLOTS),
  scene: z.enum(SCENES_LIST),
  scenario: text,
  concepts: z.array(text).min(1),
  explanation: text,
};

export const arrangeSchema = z.object({
  ...base,
  format: z.literal('arrange'),
  steps: z.array(item).min(4).max(7),
  hints: z.record(z.string(), text),
});

export const pickSchema = z.object({
  ...base,
  format: z.literal('pick'),
  variant: z.enum(['rule', 'bug', 'predict']),
  question: text,
  listing: z.array(text).optional(),
  options: z.array(item).min(3).max(4),
  answer: text,
  optionHints: z.record(z.string(), text),
});

export const challengeSchema = z
  .discriminatedUnion('format', [arrangeSchema, pickSchema])
  .superRefine((c, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    const sameSet = (a: string[], b: string[]) =>
      a.length === b.length && new Set(a).size === a.length && a.every((x) => b.includes(x));
    if (c.format === 'arrange') {
      const ids = c.steps.map((s) => s.id);
      if (new Set(ids).size !== ids.length) fail('step ids must be unique');
      if (!sameSet(Object.keys(c.hints), ids)) fail('hints must have exactly one entry per step id');
    } else {
      const ids = c.options.map((o) => o.id);
      if (new Set(ids).size !== ids.length) fail('option ids must be unique');
      if (!ids.includes(c.answer)) fail('answer must be an option id');
      if (!sameSet(Object.keys(c.optionHints), ids.filter((i) => i !== c.answer)))
        fail('optionHints must have exactly one entry per wrong option id');
      if (c.variant === 'bug' && (c.listing?.length ?? 0) < 3) fail('bug variant needs a listing of at least 3 lines');
    }
  });

export const scheduleDaySchema = z.object({ easy: text, medium: text, hard: text });
export const scheduleSchema = z.array(scheduleDaySchema);

export type ArrangeChallenge = z.infer<typeof arrangeSchema>;
export type PickChallenge = z.infer<typeof pickSchema>;
export type Challenge = ArrangeChallenge | PickChallenge;
export type ScheduleDay = z.infer<typeof scheduleDaySchema>;
