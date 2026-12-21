import type { Difficulty, InstantiatedQuestion, Lesson, QuestionSource, QuestionKey, Rng } from "./types";
import { createRng, shuffle } from "./rng";

const MAX_GENERATION_ATTEMPTS = 40;

export function questionIdFor(source: QuestionSource, key?: string): string {
  return source.kind === "static" ? source.id : `${source.id}:${key}`;
}

/**
 * Turns a question source into a concrete, shuffled, validated question.
 * Returns null if a generator cannot produce a valid unseen item.
 */
export function instantiate(
  source: QuestionSource,
  lesson: Lesson,
  rng: Rng,
  isSeen: (questionId: string) => boolean = () => false,
): Omit<InstantiatedQuestion, "position"> | null {
  if (source.kind === "static") {
    if (isSeen(source.id)) return null;
    const order = shuffle([0, 1, 2, 3], rng);
    return {
      questionId: source.id,
      department: lesson.department,
      lessonId: lesson.id,
      difficulty: source.difficulty,
      prompt: source.prompt,
      ...(source.code ? { code: source.code } : {}),
      options: order.map((i) => source.options[i]),
      answerIndex: order.indexOf(source.answerIndex),
      explanation: source.explanation,
    };
  }
  for (let attempt = 0; attempt < MAX_GENERATION_ATTEMPTS; attempt++) {
    let generated;
    try {
      generated = source.generate(rng);
    } catch {
      continue; // generator rejected its own parameters (e.g. ambiguous distractors) — draw again
    }
    const id = questionIdFor(source, generated.key);
    if (isSeen(id)) continue;
    const options = [generated.correct, ...generated.distractors];
    if (new Set(options).size !== 4 || options.some((o) => !o || /NaN|Infinity|undefined/.test(o))) continue;
    const shuffled = shuffle(options, rng);
    return {
      questionId: id,
      department: lesson.department,
      lessonId: lesson.id,
      difficulty: source.difficulty,
      prompt: generated.prompt,
      ...(generated.code ? { code: generated.code } : {}),
      options: shuffled,
      answerIndex: shuffled.indexOf(generated.correct),
      explanation: generated.explanation,
    };
  }
  return null;
}

export function splitKeys(questions: InstantiatedQuestion[]): {
  publicQuestions: Omit<InstantiatedQuestion, "answerIndex" | "explanation">[];
  keys: QuestionKey[];
} {
  return {
    publicQuestions: questions.map((q) => ({
      position: q.position,
      questionId: q.questionId,
      department: q.department,
      lessonId: q.lessonId,
      difficulty: q.difficulty,
      prompt: q.prompt,
      ...(q.code ? { code: q.code } : {}),
      options: q.options,
    })),
    keys: questions.map((q) => ({ position: q.position, answerIndex: q.answerIndex, explanation: q.explanation })),
  };
}

export interface GradedAnswer {
  position: number;
  selectedIndex: number | null;
  answerIndex: number;
  isCorrect: boolean;
  explanation: string;
}

export function grade(keys: QuestionKey[], selections: (number | null)[]): { score: number; answers: GradedAnswer[] } {
  const answers = [...keys]
    .sort((a, b) => a.position - b.position)
    .map((key) => {
      const raw = selections[key.position];
      const selectedIndex = typeof raw === "number" && raw >= 0 && raw <= 3 ? raw : null;
      return {
        position: key.position,
        selectedIndex,
        answerIndex: key.answerIndex,
        isCorrect: selectedIndex === key.answerIndex,
        explanation: key.explanation,
      };
    });
  return { score: answers.filter((a) => a.isCorrect).length, answers };
}

export function difficultyDistance(a: Difficulty, b: Difficulty) {
  return Math.abs(a - b);
}

export { createRng };
