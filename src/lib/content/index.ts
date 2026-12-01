import type { DepartmentId, Lesson } from "../types";
import { scienceLessons } from "./science";
import { historyLessons } from "./history";
import { advancedMathLessons } from "./advanced-math";
import { everydayMathLessons } from "./everyday-math";
import { businessMathLessons } from "./business-math";

export const LESSONS_BY_DEPARTMENT: Record<DepartmentId, Lesson[]> = {
  science: scienceLessons,
  history: historyLessons,
  "advanced-math": advancedMathLessons,
  "everyday-math": everydayMathLessons,
  "business-math": businessMathLessons,
};

export const ALL_LESSONS: Lesson[] = Object.values(LESSONS_BY_DEPARTMENT).flat();

const BY_ID = new Map(ALL_LESSONS.map((l) => [l.id, l]));

export function getLesson(id: string): Lesson | undefined {
  return BY_ID.get(id);
}

export function chaptersOf(department: DepartmentId): { chapter: string; lessons: Lesson[] }[] {
  const out: { chapter: string; lessons: Lesson[] }[] = [];
  for (const lesson of LESSONS_BY_DEPARTMENT[department]) {
    const existing = out.find((c) => c.chapter === lesson.chapter);
    if (existing) existing.lessons.push(lesson);
    else out.push({ chapter: lesson.chapter, lessons: [lesson] });
  }
  return out;
}
