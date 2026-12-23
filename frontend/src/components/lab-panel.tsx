"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import { ApiError, apiSend, useApi } from "@/lib/api";
import { ErrorState, Loading } from "./ui";

type Lab = {
  slug: string; title: string; difficulty: string; objective: string; authorised_environment: string;
  expected_result: string; safety_restrictions: string; instructions_md: string;
  answer_fields: { name: string; label: string }[];
  submissions: { is_correct: boolean }[];
};
type Graded = { score: number; max_score: number; is_correct: boolean;
  feedback: { field: string; is_correct: boolean }[]; explanation: string | null };

/** The answer form for one lab exercise. Grading happens in the database; this only shows the result. */
export function LabAnswerForm({ slug, onSolved }: { slug: string; onSolved?: () => void }) {
  const { data: lab, error } = useApi<Lab>(`labs/${slug}`);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<Graded | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (error) return <ErrorState message={error.message} />;
  if (!lab) return <Loading label="Loading exercise" />;

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      const r = await apiSend<Graded>(`labs/${slug}/submit`, "POST", { answers });
      setResult(r);
      if (r.is_correct) onSolved?.();
    } catch (x) { setErr(x instanceof ApiError ? x.message : "Could not check your answer."); }
    finally { setBusy(false); }
  }

  return (
    <>
      <form onSubmit={submit} className="mt-3 flex flex-col gap-3">
        {lab.answer_fields.map((f) => {
          const fb = result?.feedback.find((x) => x.field === f.name);
          const id = `${slug}-${f.name}`;
          return (
            <div key={f.name}>
              <label htmlFor={id} className="label">{f.label}</label>
              <div className="flex items-center gap-2">
                <input id={id} className="input font-mono" required maxLength={120} autoComplete="off" spellCheck={false}
                       value={answers[f.name] ?? ""} onChange={(e) => setAnswers({ ...answers, [f.name]: e.target.value })} />
                {fb && (fb.is_correct ? <CheckCircle2 className="shrink-0 text-cyan" aria-label="Correct" />
                                      : <XCircle className="shrink-0 text-sev-critical" aria-label="Not correct yet" />)}
              </div>
            </div>
          );
        })}
        <button className="btn-primary self-start" disabled={busy}>{busy ? "Checking…" : "Check my answer"}</button>
      </form>
      {err && <div className="mt-3"><ErrorState message={err} /></div>}
      {result && (
        <div role="status" className={`mt-3 rounded-lg p-3 text-sm ${result.is_correct ? "bg-cyan/10" : "bg-sev-medium/10"}`}>
          <b>{result.is_correct ? "Correct." : `Not quite: ${result.score}/${result.max_score}.`}</b>{" "}
          {result.is_correct ? result.explanation : "Fields marked with a cross need another look. Use the lab data to check."}
        </div>
      )}
      {!result && lab.submissions.some((s) => s.is_correct) && (
        <p className="mt-3 text-sm text-cyan">You have already solved this exercise. You can submit again to practise.</p>
      )}
    </>
  );
}

/** A complete lab exercise card: objective, authorised environment, expected result, safety, answer form. */
export function LabPanel({ slug }: { slug: string }) {
  const { data: lab } = useApi<Lab>(`labs/${slug}`);
  if (!lab) return <section className="panel"><Loading label="Loading exercise" /></section>;
  return (
    <section className="panel" aria-labelledby={`lab-${slug}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="sim-badge">Lab exercise · simulated data</span>
        <span className="text-xs text-faint">{lab.difficulty}</span>
      </div>
      <h2 id={`lab-${slug}`} className="mt-2 text-lg font-semibold">{lab.title}</h2>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted">Objective, environment and safety rules</summary>
        <dl className="mt-2 grid gap-x-4 gap-y-2 sm:grid-cols-[160px_1fr]">
          <dt className="text-faint">Objective</dt><dd>{lab.objective}</dd>
          <dt className="text-faint">Authorised environment</dt><dd>{lab.authorised_environment}</dd>
          <dt className="text-faint">Expected result</dt><dd>{lab.expected_result}</dd>
          <dt className="text-faint">Safety restrictions</dt><dd>{lab.safety_restrictions}</dd>
        </dl>
      </details>
      <div className="prose-lesson text-sm"><ReactMarkdown>{lab.instructions_md}</ReactMarkdown></div>
      <LabAnswerForm slug={slug} />
    </section>
  );
}
