import { DEPARTMENT_IDS } from "./departments";
import { LESSONS_BY_DEPARTMENT, getLesson } from "./content";
import { curriculumDay } from "./date";
import { createRng } from "./rng";
import { instantiate } from "./questions";
import type { DepartmentId, Difficulty, InstantiatedQuestion, Lesson, QuestionSource } from "./types";

/** The day's lessons (one per department) scheduled for a calendar date. Same for every student. */
export function lessonsForDate(date: string): Lesson[] {
  const day = curriculumDay(date);
  return DEPARTMENT_IDS.map((dept) => {
    const lessons = LESSONS_BY_DEPARTMENT[dept];
    const idx = ((day % lessons.length) + lessons.length) % lessons.length;
    return lessons[idx];
  });
}

export type Levels = Record<DepartmentId, Difficulty>;

export const DEFAULT_LEVELS: Levels = Object.fromEntries(DEPARTMENT_IDS.map((d) => [d, 2])) as Levels;

/** Generated-question departments used as a fallback when a fixed bank is exhausted. */
const FALLBACK_DEPARTMENTS: DepartmentId[] = ["everyday-math", "business-math", "advanced-math", "python"];

function orderedCandidates(lesson: Lesson, level: Difficulty): { source: QuestionSource; lesson: Lesson }[] {
  const all = LESSONS_BY_DEPARTMENT[lesson.department];
  const others = all.filter((l) => l.id !== lesson.id);
  const rank = (s: QuestionSource) => Math.abs(s.difficulty - level);
  const today = [...lesson.questions].sort((a, b) => rank(a) - rank(b)).map((source) => ({ source, lesson }));
  const rest = others
    .flatMap((l) => l.questions.map((source) => ({ source, lesson: l })))
    .sort((a, b) => rank(a.source) - rank(b.source));
  return [...today, ...rest];
}

export interface BuildOptions {
  studentId: string;
  date: string;
  seen: Set<string>;
  levels?: Levels;
}

/**
 * Builds fresh questions — one per department, matched to the student's level —
 * that the student has never been given before. Prefers questions from the day's own lesson.
 */
export function buildDailyQuestions({ studentId, date, seen, levels = DEFAULT_LEVELS }: BuildOptions): {
  lessons: Lesson[];
  questions: InstantiatedQuestion[];
} {
  const lessons = lessonsForDate(date);
  const used = new Set(seen);
  const questions: InstantiatedQuestion[] = [];

  lessons.forEach((lesson, position) => {
    const rng = createRng(`${studentId}|${date}|${lesson.department}`);
    let picked: Omit<InstantiatedQuestion, "position"> | null = null;
    for (const { source, lesson: owner } of orderedCandidates(lesson, levels[lesson.department])) {
      picked = instantiate(source, owner, rng, (id) => used.has(id));
      if (picked) break;
    }
    if (!picked) {
      // The fixed bank for this department is exhausted: substitute a freshly generated
      // mathematics question so the student still receives a full set of never-seen questions.
      for (const dept of FALLBACK_DEPARTMENTS) {
        for (const l of LESSONS_BY_DEPARTMENT[dept]) {
          for (const s of l.questions.filter((q) => q.kind === "generated")) {
            picked = instantiate(s, l, rng, (id) => used.has(id));
            if (picked) break;
          }
          if (picked) break;
        }
        if (picked) break;
      }
    }
    if (!picked) throw new Error(`Question bank exhausted for ${lesson.department}`);
    used.add(picked.questionId);
    questions.push({ ...picked, position });
  });

  return { lessons, questions };
}

export function lessonsFromIds(ids: string[]): Lesson[] {
  return ids.map((id) => {
    const lesson = getLesson(id);
    if (!lesson) throw new Error(`Unknown lesson ${id}`);
    return lesson;
  });
}
