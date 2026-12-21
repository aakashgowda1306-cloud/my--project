"use client";

import { useActionState, useState } from "react";
import { submitPracticeAction, type SubmitState } from "@/app/(app)/actions";
import type { PublicQuestion } from "@/lib/types";
import { DeptLabel } from "./DeptBadge";
import { CodeView } from "./CodeView";

const LETTERS = ["A", "B", "C", "D"];

export function PracticeForm({ date, questions }: { date: string; questions: PublicQuestion[] }) {
  const [state, action, pending] = useActionState<SubmitState, FormData>(submitPracticeAction, {});
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const answered = Object.keys(answers).length;

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (answered < questions.length && !confirm(`You have answered ${answered} of ${questions.length} questions. Submit anyway? Unanswered questions are marked incorrect.`)) {
          e.preventDefault();
        }
      }}
      className="space-y-6"
    >
      <input type="hidden" name="date" value={date} />
      {questions.map((q) => (
        <fieldset key={q.position} className="card p-6">
          <legend className="sr-only">Question {q.position + 1}</legend>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <DeptLabel id={q.department} />
            <span className="text-xs text-muted">
              Question {q.position + 1} of {questions.length} · {["", "Foundation", "Challenging", "Advanced"][q.difficulty]}
            </span>
          </div>
          <p className="mt-3 font-serif text-lg leading-relaxed">{q.prompt}</p>
          {q.code && <div className="mt-3"><CodeView code={q.code} /></div>}
          <div className="mt-4 grid gap-2">
            {q.options.map((opt, i) => {
              const checked = answers[q.position] === i;
              return (
                <label
                  key={i}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-sm transition-colors ${
                    checked ? "border-navy bg-blue-50/60" : "border-line hover:border-navy/50"
                  }`}
                >
                  <input
                    type="radio"
                    name={`q${q.position}`}
                    value={i}
                    checked={checked}
                    onChange={() => setAnswers((a) => ({ ...a, [q.position]: i }))}
                    className="sr-only"
                  />
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${checked ? "border-navy bg-navy text-white" : "border-line text-muted"}`}>
                    {LETTERS[i]}
                  </span>
                  <span className="pt-0.5">{opt}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
      <div className="sticky bottom-4 flex items-center justify-between gap-4 rounded-xl border border-line bg-white/95 p-4 shadow-sm backdrop-blur">
        <span className="text-sm text-muted">
          {answered} of {questions.length} answered · answers are revealed after you submit
        </span>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Submitting…" : "Submit answers"}
        </button>
      </div>
      {state.error && (
        <p role="alert" className="rounded-lg border border-bad bg-rose-50 p-3 text-sm text-bad">
          {state.error}
        </p>
      )}
    </form>
  );
}
