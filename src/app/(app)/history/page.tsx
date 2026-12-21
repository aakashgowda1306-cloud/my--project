import Link from "next/link";
import { DeptMark } from "@/components/DeptBadge";
import { LearningCalendar } from "@/components/LearningCalendar";
import { requireUser } from "@/lib/auth";
import { lessonsFromIds } from "@/lib/curriculum";
import { addDays, dateInIST, formatLongDate, isOpenLessonDate } from "@/lib/date";
import { getStore } from "@/lib/store";

export const metadata = { title: "Learning history" };

export default async function HistoryPage() {
  const user = await requireUser();
  const today = dateInIST();
  const sessions = await getStore().listSummaries(user.id);
  const prevMonth = addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7);

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-gold">Learning history</p>
      <h1 className="mt-1 text-3xl font-semibold">Previous sessions</h1>
      <div className="mt-6 grid gap-8 lg:grid-cols-[280px_1fr]">
        <div className="card space-y-6 p-5 lg:self-start">
          <LearningCalendar month={today.slice(0, 7)} sessions={sessions} today={today} />
          <LearningCalendar month={prevMonth} sessions={sessions} today={today} />
          <p className="text-xs text-muted">Lessons from the last 30 days can still be opened and assessed.</p>
        </div>
        <div>
          {sessions.length === 0 ? (
            <div className="card p-8 text-center">
              <p className="text-muted">No sessions yet.</p>
              <Link href="/today" className="btn btn-primary mt-4">Start today&apos;s lesson</Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {sessions.map((s) => {
                const lessons = lessonsFromIds(s.lessonIds);
                const open = isOpenLessonDate(s.lessonDate, today);
                return (
                  <li key={s.lessonDate} className="card p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-serif text-lg font-semibold">{formatLongDate(s.lessonDate)}</p>
                        <p className="text-sm text-muted">{s.completedSections.length} of {s.lessonIds.length} sections read</p>
                      </div>
                      <div className="text-right">
                        {s.submittedAt ? (
                          <p className="font-serif text-2xl font-semibold text-navy">{s.score}<span className="text-base text-muted"> / {s.lessonIds.length}</span></p>
                        ) : (
                          <p className="text-sm font-medium text-amber-800">Assessment not submitted</p>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {lessons.map((l, i) => {
                        const answer = s.answers.find((a) => a.department === l.department);
                        return (
                          <span key={l.id} className="flex items-center gap-1.5 rounded-full border border-line bg-paper py-1 pl-1 pr-3 text-xs">
                            <DeptMark id={l.department} size="sm" />
                            <span className="max-w-44 truncate">{l.title}</span>
                            {s.completedSections.includes(i) && <span className="text-good">✓</span>}
                            {answer && <span className={answer.isCorrect ? "text-good" : "text-bad"}>{answer.isCorrect ? "●" : "○"}</span>}
                          </span>
                        );
                      })}
                    </div>
                    {open && (
                      <div className="mt-3 flex gap-3 text-sm">
                        <Link className="text-navy hover:underline" href={`/lesson/${s.lessonDate}`}>Open lesson</Link>
                        <Link className="text-navy hover:underline" href={`/lesson/${s.lessonDate}/practice`}>
                          {s.submittedAt ? "Review answers" : "Take assessment"}
                        </Link>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
