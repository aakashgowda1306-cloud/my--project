import { describe, expect, it } from "vitest";
import { buildDailyQuestions, lessonsForDate } from "@/lib/curriculum";
import { grade, splitKeys } from "@/lib/questions";
import { addDays } from "@/lib/date";
import { DEPARTMENT_COUNT, DEPARTMENT_IDS } from "@/lib/departments";
import { emi } from "@/lib/content/business-math";
import { buildProgressReport, levelsFrom, type SessionSummary } from "@/lib/stats";

describe("daily plan", () => {
  it("schedules one lesson per department", () => {
    const lessons = lessonsForDate("2026-12-01");
    expect(lessons.map((l) => l.department)).toEqual(DEPARTMENT_IDS);
  });

  it("is deterministic for a student and date", () => {
    const a = buildDailyQuestions({ studentId: "s1", date: "2026-12-01", seen: new Set() });
    const b = buildDailyQuestions({ studentId: "s1", date: "2026-12-01", seen: new Set() });
    expect(a.questions).toEqual(b.questions);
    expect(a.questions).toHaveLength(DEPARTMENT_COUNT);
  });

  it("never repeats a question across 120 consecutive days", () => {
    const seen = new Set<string>();
    let date = "2026-12-01";
    for (let i = 0; i < 120; i++) {
      const { questions } = buildDailyQuestions({ studentId: "student-x", date, seen });
      expect(questions).toHaveLength(DEPARTMENT_COUNT);
      for (const q of questions) {
        expect(seen.has(q.questionId), `${q.questionId} repeated on ${date}`).toBe(false);
        seen.add(q.questionId);
      }
      date = addDays(date, 1);
    }
  });

  it("prefers harder questions for stronger students", () => {
    const levels = Object.fromEntries(DEPARTMENT_IDS.map((d) => [d, 3])) as never;
    const { questions } = buildDailyQuestions({ studentId: "s", date: "2026-12-01", seen: new Set(), levels });
    expect(questions.every((q) => q.difficulty === 3)).toBe(true);
  });
});

describe("grading", () => {
  it("scores against the hidden key and strips answers from the public view", () => {
    const { questions } = buildDailyQuestions({ studentId: "s", date: "2026-12-02", seen: new Set() });
    const { publicQuestions, keys } = splitKeys(questions);
    for (const q of publicQuestions) {
      expect(q).not.toHaveProperty("answerIndex");
      expect(q).not.toHaveProperty("explanation");
    }
    const selections = keys.map((k, i) => (i < 3 ? k.answerIndex : (k.answerIndex + 1) % 4));
    const result = grade(keys, selections);
    expect(result.score).toBe(3);
    expect(grade(keys, [null, null, 7, -1, null, null]).score).toBe(0);
  });
});

describe("independent numeric checks", () => {
  it("EMI matches a known value", () => {
    // ₹5,00,000 at 12% for 60 months ≈ ₹11,122
    expect(Math.round(emi(500000, 12, 60))).toBe(11122);
  });
});

describe("progress", () => {
  const mk = (date: string, score: number, correct: boolean[]): SessionSummary => ({
    lessonDate: date,
    lessonIds: [],
    completedSections: [0, 1, 2, 3, 4],
    submittedAt: `${date}T10:00:00Z`,
    score,
    answers: correct.map((c, i) => ({ department: DEPARTMENT_IDS[i], difficulty: 2, isCorrect: c })),
  });

  it("computes streaks, accuracy and adaptive levels", () => {
    const sessions = [
      mk("2026-11-28", 5, [true, true, true, true, true]),
      mk("2026-11-29", 4, [true, true, true, true, false]),
      mk("2026-11-30", 3, [true, false, true, true, false]),
      mk("2026-12-01", 5, [true, true, true, true, false]),
    ];
    const r = buildProgressReport(sessions, "2026-12-01");
    expect(r.currentStreak).toBe(4);
    expect(r.questionsAnswered).toBe(20);
    expect(r.achievements.find((a) => a.id === "perfect-paper")?.earned).toBe(true);
    const levels = levelsFrom(sessions);
    expect(levels.science).toBe(3);
    expect(levels["business-math"]).toBe(1);
  });
});
