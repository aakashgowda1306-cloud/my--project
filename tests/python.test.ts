import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { LESSONS_BY_DEPARTMENT } from "@/lib/content";
import { instantiate } from "@/lib/questions";
import { createRng } from "@/lib/rng";

/**
 * Publishing gate for the Python department: every code snippet is executed by a real
 * Python 3 interpreter and its printed output must match the answer we show students.
 */
const RUNNER = `
import contextlib, io, json, sys
cases = json.load(sys.stdin)
out = []
for c in cases:
    buf = io.StringIO()
    try:
        with contextlib.redirect_stdout(buf):
            exec(c["code"], {"__name__": "__main__"})
        out.append(buf.getvalue())
    except Exception as e:
        out.append("EXCEPTION " + type(e).__name__ + ": " + str(e))
print(json.dumps(out))
`;

function runPython(codes: string[]): string[] {
  const res = execFileSync("python3", ["-I", "-c", RUNNER], {
    input: JSON.stringify(codes.map((code) => ({ code }))),
    maxBuffer: 64 * 1024 * 1024,
  });
  return JSON.parse(res.toString());
}

const lessons = LESSONS_BY_DEPARTMENT.python;

describe("python department", () => {
  it("prints exactly the correct option for every question with code", () => {
    const cases: { id: string; code: string; expected: string }[] = [];
    for (const lesson of lessons) {
      for (const q of lesson.questions) {
        const seeds = q.kind === "generated" ? 200 : 1;
        for (let seed = 0; seed < seeds; seed++) {
          const item = instantiate(q, lesson, createRng(`py-${seed}`));
          expect(item, `${q.id} seed ${seed}`).not.toBeNull();
          if (!item!.code) continue;
          cases.push({ id: `${item!.questionId}`, code: item!.code, expected: item!.options[item!.answerIndex] });
        }
      }
    }
    expect(cases.length).toBeGreaterThan(1000);
    const outputs = runPython(cases.map((c) => c.code));
    const mismatches = cases
      .map((c, i) => ({ ...c, actual: outputs[i].replace(/\n$/, "") }))
      .filter((c) => c.actual !== c.expected);
    expect(mismatches.slice(0, 5)).toEqual([]);
  });

  it("never lists the real output among the wrong options", () => {
    const cases: { code: string; wrong: string[] }[] = [];
    for (const lesson of lessons)
      for (const q of lesson.questions)
        for (let seed = 0; seed < (q.kind === "generated" ? 100 : 1); seed++) {
          const item = instantiate(q, lesson, createRng(`wrong-${seed}`))!;
          if (item.code) cases.push({ code: item.code, wrong: item.options.filter((_, i) => i !== item.answerIndex) });
        }
    const outputs = runPython(cases.map((c) => c.code)).map((o) => o.replace(/\n$/, ""));
    const ambiguous = cases.filter((c, i) => c.wrong.includes(outputs[i]));
    expect(ambiguous).toEqual([]);
  });

  it("shows the true output under every worked code block", () => {
    const blocks = lessons.flatMap((l) => l.blocks.filter((b) => b.type === "code" && b.output !== undefined)) as { code: string; output: string }[];
    expect(blocks.length).toBeGreaterThanOrEqual(5);
    const outputs = runPython(blocks.map((b) => b.code));
    blocks.forEach((b, i) => expect(outputs[i].replace(/\n$/, "")).toBe(b.output));
  });

  it("ships starter code for the runnable activities that runs without errors", () => {
    const starters = lessons.flatMap((l) =>
      l.blocks.flatMap((b) => (b.type === "activity" && b.activity.kind === "python" ? [b.activity.starter] : [])),
    );
    expect(starters).toHaveLength(lessons.length);
    for (const out of runPython(starters)) expect(out).not.toMatch(/^EXCEPTION/);
  });
});
