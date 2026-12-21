import Link from "next/link";
import { DeptMark } from "@/components/DeptBadge";
import { ScoreTrend } from "@/components/charts/ScoreTrend";
import { DepartmentAccuracy } from "@/components/charts/DepartmentAccuracy";
import { LearningCalendar } from "@/components/LearningCalendar";
import { requireUser } from "@/lib/auth";
import { lessonsForDate } from "@/lib/curriculum";
import { dateInIST, formatLongDate, formatShortDate } from "@/lib/date";
import { DEPARTMENTS, departmentOrThrow } from "@/lib/departments";
import { buildProgressReport } from "@/lib/stats";
import { getStore } from "@/lib/store";

export const metadata = { title: "Dashboard" };

const pct = (n: number | null) => (n === null ? "—" : `${Math.round(n * 100)}%`);
const LEVEL = ["", "Foundation", "Challenging", "Advanced"];

export default async function DashboardPage() {
  const user = await requireUser();
  const today = dateInIST();
  const store = getStore();
  const sessions = await store.listSummaries(user.id);
  const report = buildProgressReport(sessions, today);
  const todays = sessions.find((s) => s.lessonDate === today);
  const lessons = lessonsForDate(today);
  const unfinished = sessions.find((s) => s.lessonDate !== today && !s.submittedAt);
  const sectionsDone = todays?.completedSections.length ?? 0;

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">{formatLongDate(today)}</p>
          <h1 className="mt-1 text-3xl font-semibold">Good to see you, {user.displayName.split(" ")[0]}.</h1>
        </div>
        <div className="flex gap-6 text-center">
          <Stat label="Day streak" value={`${report.currentStreak}`} />
          <Stat label="Accuracy" value={pct(report.accuracy)} />
          <Stat label="Assessments" value={`${report.assessmentsCompleted}`} />
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-gold">Today&apos;s learning</p>
              <h2 className="mt-1 text-2xl font-semibold">Daily Textbook · {formatShortDate(today)}</h2>
            </div>
            <span className="text-sm text-muted">
              {todays?.submittedAt ? `Assessment scored ${todays.score}/${lessons.length}` : `${sectionsDone} of ${lessons.length} sections read`}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper">
            <div className="h-full rounded-full bg-navy transition-all" style={{ width: `${(sectionsDone / lessons.length) * 100}%` }} />
          </div>
          <ol className="mt-5 divide-y divide-line">
            {lessons.map((l, i) => (
              <li key={l.id} className="flex items-center gap-4 py-3">
                <DeptMark id={l.department} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted">{departmentOrThrow(l.department).name} · {l.chapter}</p>
                  <p className="truncate font-medium">{l.title}</p>
                </div>
                <span className="text-xs text-muted">{l.minutes} min</span>
                {todays?.completedSections.includes(i) && <span className="text-good" aria-label="completed">✓</span>}
              </li>
            ))}
          </ol>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href={`/lesson/${today}`} className="btn btn-primary">
              {sectionsDone === 0 ? "Start today's lesson" : sectionsDone < lessons.length ? "Continue reading" : "Review lesson"}
            </Link>
            <Link href={`/lesson/${today}/practice`} className="btn btn-ghost">
              {todays?.submittedAt ? "View results" : "Practice assessment"}
            </Link>
          </div>
          {unfinished && (
            <p className="mt-4 rounded-lg bg-paper p-3 text-sm">
              Continue reading: you have an unfinished lesson from{" "}
              <Link className="font-semibold text-navy underline" href={`/lesson/${unfinished.lessonDate}`}>
                {formatLongDate(unfinished.lessonDate)}
              </Link>
              .
            </p>
          )}
        </div>

        <div className="card p-6">
          <h2 className="text-lg font-semibold">Learning calendar</h2>
          <div className="mt-3">
            <LearningCalendar month={today.slice(0, 7)} sessions={sessions} today={today} />
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="text-lg font-semibold">Scores</h2>
          <p className="text-sm text-muted">Your last 14 assessments{report.averageScore !== null && ` · average ${report.averageScore.toFixed(1)} / ${lessons.length}`}</p>
          <div className="mt-4">
            <ScoreTrend max={lessons.length} data={report.scoreSeries.slice(-14).map((s) => ({ ...s, label: formatShortDate(s.date) }))} />
          </div>
        </div>
        <div className="card p-6">
          <h2 className="text-lg font-semibold">Accuracy by department</h2>
          <p className="text-sm text-muted">Question difficulty adapts to your recent performance in each department.</p>
          <div className="mt-4">
            <DepartmentAccuracy
              data={report.departments.map((d) => ({
                name: departmentOrThrow(d.department).short,
                accuracy: d.accuracy === null ? 0 : Math.round(d.accuracy * 100),
                answered: d.answered,
                color: departmentOrThrow(d.department).accent,
              }))}
            />
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-3">
        <div className="card p-6">
          <h2 className="text-lg font-semibold">Strengths</h2>
          {report.strengths.length ? (
            <ul className="mt-3 space-y-2">
              {report.strengths.map((d) => (
                <li key={d.department} className="flex items-center gap-3 text-sm">
                  <DeptMark id={d.department} size="sm" /> {d.name} <span className="ml-auto font-semibold text-good">{pct(d.accuracy)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">Reach 70% in a department (2+ answers) to list it here.</p>
          )}
          <h2 className="mt-6 text-lg font-semibold">Areas to improve</h2>
          {report.improvements.length ? (
            <ul className="mt-3 space-y-2">
              {report.improvements.map((d) => (
                <li key={d.department} className="flex items-center gap-3 text-sm">
                  <DeptMark id={d.department} size="sm" />
                  <Link className="hover:underline" href={`/library/${d.department}`}>{d.name}</Link>
                  <span className="ml-auto font-semibold text-bad">{pct(d.accuracy)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">Nothing flagged yet — keep going.</p>
          )}
        </div>

        <div className="card p-6">
          <h2 className="text-lg font-semibold">Current level</h2>
          <ul className="mt-3 space-y-2">
            {DEPARTMENTS.map((d) => (
              <li key={d.id} className="flex items-center gap-3 text-sm">
                <DeptMark id={d.id} size="sm" />
                <span className="flex-1">{d.short}</span>
                <span className="flex gap-0.5" aria-label={LEVEL[report.levels[d.id]]}>
                  {[1, 2, 3].map((n) => (
                    <span key={n} className={`h-2 w-5 rounded-sm ${n <= report.levels[d.id] ? "bg-navy" : "bg-line"}`} />
                  ))}
                </span>
                <span className="w-24 text-right text-xs text-muted">{LEVEL[report.levels[d.id]]}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted">Longest streak: {report.longestStreak} {report.longestStreak === 1 ? "day" : "days"} · {report.questionsAnswered} questions answered</p>
        </div>

        <div className="card p-6">
          <h2 className="text-lg font-semibold">Achievements</h2>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {report.achievements.map((a) => (
              <li
                key={a.id}
                title={a.description}
                className={`rounded-lg border p-3 text-xs ${a.earned ? "border-gold bg-amber-50" : "border-line bg-paper text-muted"}`}
              >
                <p className={`font-serif text-sm font-semibold ${a.earned ? "text-amber-900" : ""}`}>{a.earned ? "★ " : ""}{a.title}</p>
                <p className="mt-1 leading-snug">{a.description}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-serif text-3xl font-semibold text-navy">{value}</p>
      <p className="text-xs uppercase tracking-wider text-muted">{label}</p>
    </div>
  );
}
