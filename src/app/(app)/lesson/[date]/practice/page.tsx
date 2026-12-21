import Link from "next/link";
import { notFound } from "next/navigation";
import { DeptLabel } from "@/components/DeptBadge";
import { PracticeForm } from "@/components/PracticeForm";
import { CodeView } from "@/components/CodeView";
import { requireUser } from "@/lib/auth";
import { formatLongDate, isOpenLessonDate } from "@/lib/date";
import { getOrCreateSession } from "@/lib/learning";

export const metadata = { title: "Practice assessment" };

const LETTERS = ["A", "B", "C", "D"];

export default async function PracticePage({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  if (!isOpenLessonDate(date)) notFound();
  const user = await requireUser();
  const session = await getOrCreateSession(user.id, date);

  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/lesson/${date}`} className="text-sm text-navy hover:underline">
        ← Back to the textbook
      </Link>
      <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-gold">Practice assessment</p>
      <h1 className="mt-1 text-3xl font-semibold">{formatLongDate(date)}</h1>

      {!session.submittedAt || !session.results ? (
        <>
          <p className="mt-2 text-muted">
            {session.questions.length} questions, four options each. Choose one answer per question. Your score, the correct answers and full explanations are revealed once you submit.
          </p>
          <div className="mt-6">
            <PracticeForm date={date} questions={session.questions} />
          </div>
        </>
      ) : (
        <section id="results" className="mt-6 space-y-6">
          <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <p className="text-sm text-muted">Your score</p>
              <p className="font-serif text-5xl font-semibold text-navy">
                {session.score}
                <span className="text-2xl text-muted"> / {session.questions.length}</span>
              </p>
            </div>
            <p className="max-w-sm text-sm text-muted">
              {session.score === session.questions.length
                ? "A perfect paper. Difficulty will step up in departments where you are consistently strong."
                : session.score! >= 3
                  ? "Solid work. Review the explanations below for the questions you missed."
                  : "A tough paper. Re-read the related sections — difficulty adjusts to help you consolidate."}
            </p>
            <Link href="/dashboard" className="btn btn-ghost">Back to dashboard</Link>
          </div>

          {session.questions.map((q) => {
            const r = session.results!.find((x) => x.position === q.position)!;
            return (
              <article key={q.position} className={`card border-l-4 p-6 ${r.isCorrect ? "border-l-good" : "border-l-bad"}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <DeptLabel id={q.department} />
                  <span className={`text-sm font-semibold ${r.isCorrect ? "text-good" : "text-bad"}`}>
                    {r.isCorrect ? "Correct" : r.selectedIndex === null ? "Not answered" : "Incorrect"}
                  </span>
                </div>
                <p className="mt-3 font-serif text-lg leading-relaxed">
                  {q.position + 1}. {q.prompt}
                </p>
                {q.code && <div className="mt-3"><CodeView code={q.code} /></div>}
                <ul className="mt-4 grid gap-2">
                  {q.options.map((opt, i) => {
                    const isAnswer = i === r.answerIndex;
                    const isPicked = i === r.selectedIndex;
                    return (
                      <li
                        key={i}
                        className={`flex items-start gap-3 rounded-lg border px-4 py-2.5 text-sm ${
                          isAnswer ? "border-good bg-emerald-50" : isPicked ? "border-bad bg-rose-50" : "border-line text-muted"
                        }`}
                      >
                        <span className="font-semibold">{LETTERS[i]}.</span>
                        <span className="flex-1">{opt}</span>
                        {isAnswer && <span className="text-xs font-semibold text-good">Correct answer</span>}
                        {isPicked && !isAnswer && <span className="text-xs font-semibold text-bad">Your answer</span>}
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-4 rounded-lg bg-paper p-4 text-sm leading-relaxed">
                  <span className="font-semibold text-navy">Explanation: </span>
                  {r.explanation}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
