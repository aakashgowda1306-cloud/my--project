import { DEPARTMENTS, DEPARTMENT_IDS } from "./departments";
import { addDays, dateInIST } from "./date";
import type { Levels } from "./curriculum";
import type { DepartmentId, Difficulty } from "./types";

export interface AnswerSummary {
  department: DepartmentId;
  difficulty: Difficulty;
  isCorrect: boolean;
}

export interface SessionSummary {
  lessonDate: string;
  lessonIds: string[];
  completedSections: number[];
  submittedAt: string | null;
  score: number | null;
  answers: AnswerSummary[];
}

export interface DepartmentStat {
  department: DepartmentId;
  name: string;
  answered: number;
  correct: number;
  accuracy: number | null;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  earned: boolean;
}

export interface ProgressReport {
  sessionsStarted: number;
  assessmentsCompleted: number;
  questionsAnswered: number;
  accuracy: number | null;
  averageScore: number | null;
  currentStreak: number;
  longestStreak: number;
  departments: DepartmentStat[];
  strengths: DepartmentStat[];
  improvements: DepartmentStat[];
  achievements: Achievement[];
  scoreSeries: { date: string; score: number }[];
  levels: Levels;
}

function streaks(activeDates: Set<string>, today: string) {
  // Current streak counts back from today (or yesterday, so the streak survives until today's lesson is done).
  let current = 0;
  let cursor = activeDates.has(today) ? today : addDays(today, -1);
  while (activeDates.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  let longest = 0;
  for (const d of activeDates) {
    if (activeDates.has(addDays(d, -1))) continue;
    let len = 1;
    while (activeDates.has(addDays(d, len))) len++;
    longest = Math.max(longest, len);
  }
  return { current, longest };
}

/** Difficulty adapts to the last six answers in each department. */
export function levelsFrom(sessions: SessionSummary[]): Levels {
  const sorted = [...sessions].sort((a, b) => a.lessonDate.localeCompare(b.lessonDate));
  const levels = {} as Levels;
  for (const dept of DEPARTMENT_IDS) {
    const recent = sorted.flatMap((s) => s.answers.filter((a) => a.department === dept)).slice(-6);
    if (recent.length < 3) {
      levels[dept] = 2;
      continue;
    }
    const acc = recent.filter((a) => a.isCorrect).length / recent.length;
    levels[dept] = acc >= 0.8 ? 3 : acc <= 0.4 ? 1 : 2;
  }
  return levels;
}

export function buildProgressReport(sessions: SessionSummary[], today: string = dateInIST()): ProgressReport {
  const submitted = sessions.filter((s) => s.submittedAt !== null).sort((a, b) => a.lessonDate.localeCompare(b.lessonDate));
  const answers = submitted.flatMap((s) => s.answers);
  const correct = answers.filter((a) => a.isCorrect).length;

  const departments: DepartmentStat[] = DEPARTMENTS.map((d) => {
    const mine = answers.filter((a) => a.department === d.id);
    const ok = mine.filter((a) => a.isCorrect).length;
    return { department: d.id, name: d.name, answered: mine.length, correct: ok, accuracy: mine.length ? ok / mine.length : null };
  });
  const rated = departments.filter((d) => d.answered >= 2).sort((a, b) => (b.accuracy ?? 0) - (a.accuracy ?? 0));
  const strengths = rated.filter((d) => (d.accuracy ?? 0) >= 0.7).slice(0, 2);
  const improvements = [...rated].reverse().filter((d) => (d.accuracy ?? 1) < 0.7).slice(0, 2);

  const { current, longest } = streaks(new Set(submitted.map((s) => s.lessonDate)), today);
  const perfect = submitted.some((s) => s.score !== null && s.score === s.answers.length && s.answers.length > 0);
  const fullReads = sessions.filter((s) => s.lessonIds.length > 0 && s.completedSections.length >= s.lessonIds.length).length;
  const polymath = departments.every((d) => d.answered >= 3 && (d.accuracy ?? 0) >= 0.6);

  const achievements: Achievement[] = [
    { id: "first-steps", title: "First Steps", description: "Complete your first practice assessment.", earned: submitted.length >= 1 },
    { id: "perfect-paper", title: "Perfect Paper", description: "Get every question right on a daily assessment.", earned: perfect },
    { id: "week-streak", title: "Seven-Day Scholar", description: "Complete assessments seven days in a row.", earned: longest >= 7 },
    { id: "bookworm", title: "Bookworm", description: "Finish every section of the daily textbook ten times.", earned: fullReads >= 10 },
    { id: "polymath", title: "Polymath", description: "Reach 60% accuracy in every department (3+ answers each).", earned: polymath },
    { id: "half-century", title: "Half-Century", description: "Answer 50 practice questions.", earned: answers.length >= 50 },
  ];

  return {
    sessionsStarted: sessions.length,
    assessmentsCompleted: submitted.length,
    questionsAnswered: answers.length,
    accuracy: answers.length ? correct / answers.length : null,
    averageScore: submitted.length ? submitted.reduce((s, x) => s + (x.score ?? 0), 0) / submitted.length : null,
    currentStreak: current,
    longestStreak: longest,
    departments,
    strengths,
    improvements,
    achievements,
    scoreSeries: submitted.map((s) => ({ date: s.lessonDate, score: s.score ?? 0 })),
    levels: levelsFrom(sessions),
  };
}
