import { describe, expect, it } from "vitest";
import { ALL_LESSONS, LESSONS_BY_DEPARTMENT } from "@/lib/content";
import { DEPARTMENT_IDS } from "@/lib/departments";
import { instantiate } from "@/lib/questions";
import { createRng } from "@/lib/rng";

/**
 * Publishing gate: every lesson and question must pass these checks before content ships.
 * Generated mathematics questions are exercised across many random draws.
 */
describe("content bank", () => {
  it("has lessons for every department", () => {
    for (const d of DEPARTMENT_IDS) expect(LESSONS_BY_DEPARTMENT[d].length).toBeGreaterThanOrEqual(5);
  });

  it("has at least 48 fixed questions each for Science and History", () => {
    for (const d of ["science", "history"] as const) {
      const n = LESSONS_BY_DEPARTMENT[d].reduce((s, l) => s + l.questions.length, 0);
      expect(n, d).toBeGreaterThanOrEqual(48);
    }
  });

  it("uses unique lesson and question ids", () => {
    const lessonIds = ALL_LESSONS.map((l) => l.id);
    expect(new Set(lessonIds).size).toBe(lessonIds.length);
    const qIds = ALL_LESSONS.flatMap((l) => l.questions.map((q) => q.id));
    expect(new Set(qIds).size).toBe(qIds.length);
  });

  it("files every lesson under its own department", () => {
    for (const [dept, lessons] of Object.entries(LESSONS_BY_DEPARTMENT)) {
      for (const l of lessons) expect(l.department).toBe(dept);
    }
  });

  for (const lesson of ALL_LESSONS) {
    describe(lesson.id, () => {
      it("has teaching content and key takeaways", () => {
        expect(lesson.blocks.length).toBeGreaterThanOrEqual(3);
        expect(lesson.blocks.some((b) => b.type === "takeaways")).toBe(true);
        expect(lesson.questions.length).toBeGreaterThanOrEqual(2);
      });

      it("has valid interactive activities", () => {
        for (const b of lesson.blocks) {
          if (b.type !== "activity") continue;
          const a = b.activity;
          if (a.kind === "selfcheck") {
            expect(a.options.length).toBeGreaterThanOrEqual(2);
            expect(a.answerIndex).toBeGreaterThanOrEqual(0);
            expect(a.answerIndex).toBeLessThan(a.options.length);
          }
          if (a.kind === "timeline") {
            const years = a.events.map((e) => e.year);
            expect(new Set(years).size).toBe(years.length);
          }
          if (a.kind === "flashcards") expect(a.cards.length).toBeGreaterThanOrEqual(3);
        }
      });

      for (const q of lesson.questions) {
        if (q.kind === "static") {
          it(`${q.id}: four distinct options and a valid answer`, () => {
            expect(new Set(q.options).size).toBe(4);
            expect([0, 1, 2, 3]).toContain(q.answerIndex);
            expect(q.explanation.length).toBeGreaterThan(10);
            if (q.verify) expect(q.verify()).toBe(true);
          });
        } else {
          it(`${q.id}: generator yields valid, varied questions`, () => {
            const keys = new Set<string>();
            for (let seed = 0; seed < 300; seed++) {
              const item = instantiate(q, lesson, createRng(seed));
              expect(item, `seed ${seed}`).not.toBeNull();
              expect(new Set(item!.options).size).toBe(4);
              expect(item!.answerIndex).toBeGreaterThanOrEqual(0);
              expect(item!.answerIndex).toBeLessThan(4);
              expect(item!.prompt + item!.options.join("") + item!.explanation).not.toMatch(/NaN|Infinity|undefined/);
              keys.add(item!.questionId);
            }
            expect(keys.size).toBeGreaterThanOrEqual(3);
          });
        }
      }
    });
  }
});
