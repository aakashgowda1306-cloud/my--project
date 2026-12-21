import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LessonBlocks } from "@/components/LessonBlocks";
import { DeptLabel, DeptMark } from "@/components/DeptBadge";
import { CodeView } from "@/components/CodeView";
import { ALL_LESSONS, chaptersOf, getLesson, LESSONS_BY_DEPARTMENT } from "@/lib/content";
import { buildDailyQuestions, lessonsForDate, lessonsFromIds } from "@/lib/curriculum";
import { addDays, CATCH_UP_DAYS, dateInIST, formatLongDate, formatShortDate, isOpenLessonDate } from "@/lib/date";
import { DEPARTMENTS, departmentOrThrow, getDepartment } from "@/lib/departments";
import { grade } from "@/lib/questions";
import { buildProgressReport, levelsFrom, type SessionSummary } from "@/lib/stats";
import { browserBackend, connect, type Backend, type Session } from "./storage";

/* ------------------------------------------------------------------ routing */

type Route =
  | { v: "dashboard" }
  | { v: "lesson"; date: string }
  | { v: "practice"; date: string }
  | { v: "library" }
  | { v: "dept"; id: string }
  | { v: "read"; id: string }
  | { v: "history" }
  | { v: "settings" };

function parseRoute(hash: string, today: string): Route {
  const h = hash.replace(/^#/, "");
  if (h === "today") return { v: "lesson", date: today };
  let m = /^lesson-(\d{4}-\d{2}-\d{2})$/.exec(h);
  if (m && isOpenLessonDate(m[1], today)) return { v: "lesson", date: m[1] };
  m = /^practice-(\d{4}-\d{2}-\d{2})$/.exec(h);
  if (m && isOpenLessonDate(m[1], today)) return { v: "practice", date: m[1] };
  if (h === "library") return { v: "library" };
  m = /^dept-([a-z-]+)$/.exec(h);
  if (m && getDepartment(m[1])) return { v: "dept", id: m[1] };
  m = /^read-([a-z0-9-]+)$/.exec(h);
  if (m && getLesson(m[1])) return { v: "read", id: m[1] };
  if (h === "history") return { v: "history" };
  if (h === "settings") return { v: "settings" };
  return { v: "dashboard" };
}

/* ------------------------------------------------------------------ app */

const toSummary = (s: Session): SessionSummary => ({
  lessonDate: s.date,
  lessonIds: s.lessonIds,
  completedSections: s.completedSections,
  submittedAt: s.submittedAt,
  score: s.score,
  answers: (s.results ?? []).map((r) => ({
    department: s.questions[r.position].department,
    difficulty: s.questions[r.position].difficulty,
    isCorrect: r.isCorrect,
  })),
});

export function App() {
  const today = useMemo(() => dateInIST(), []);
  const [route, setRoute] = useState<Route>(() => parseRoute(location.hash, today));
  const [backend, setBackend] = useState<Backend | null>(null);
  const [sessions, setSessions] = useState<Record<string, Session>>({});
  const [name, setName] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const sessionsRef = useRef(sessions);
  sessionsRef.current = sessions;

  useEffect(() => {
    const on = () => {
      setRoute(parseRoute(location.hash, today));
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, [today]);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => alive && setNotice("Saved progress is taking a while to load…"), 10_000);
    (async () => {
      const { backend: b, accountName } = await connect();
      let data: Awaited<ReturnType<Backend["loadAll"]>> = { profile: null, sessions: [] };
      try {
        data = await b.loadAll();
      } catch {
        setNotice("Your saved progress could not be loaded right now.");
      }
      if (!alive) return;
      clearTimeout(timer);
      setNotice((n) => (n.startsWith("Saved progress is taking") ? "" : n));
      setBackend(b);
      setName(data.profile?.displayName || accountName || "");
      setSessions(Object.fromEntries(data.sessions.map((s) => [s.date, s])));
      setLoading(false);
    })();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  const persist = useCallback(
    async (s: Session) => {
      setSessions((prev) => ({ ...prev, [s.date]: s }));
      if (!backend) return;
      try {
        await backend.saveSession(s);
      } catch {
        // e.g. a view-only viewer: keep going with this browser's storage
        if (backend.mode !== "account") return;
        setNotice("Your account can't save on this page, so progress is being kept in this browser instead.");
        const fallback = browserBackend();
        setBackend(fallback);
        for (const x of Object.values({ ...sessionsRef.current, [s.date]: s })) await fallback.saveSession(x);
      }
    },
    [backend],
  );

  const ensureSession = useCallback(
    (date: string): Session => {
      const existing = sessionsRef.current[date];
      if (existing) return existing;
      const all = Object.values(sessionsRef.current);
      const seen = new Set(all.flatMap((s) => s.questions.map((q) => q.questionId)));
      const { lessons, questions } = buildDailyQuestions({
        studentId: backend?.mode ?? "student",
        date,
        seen,
        levels: levelsFrom(all.map(toSummary)),
      });
      const s: Session = {
        date,
        lessonIds: lessons.map((l) => l.id),
        questions,
        completedSections: [],
        submittedAt: null,
        score: null,
        results: null,
      };
      sessionsRef.current = { ...sessionsRef.current, [date]: s };
      void persist(s);
      return s;
    },
    [backend, persist],
  );

  const saveName = async (n: string) => {
    setName(n);
    try {
      await backend?.saveProfile({ displayName: n });
    } catch {
      /* name stays for this visit */
    }
  };

  const resetProgress = async () => {
    const dates = Object.keys(sessionsRef.current);
    setSessions({});
    sessionsRef.current = {};
    try {
      await backend?.clearAll(dates);
    } catch {
      setNotice("Some saved sessions could not be removed.");
    }
  };

  const summaries = useMemo(() => Object.values(sessions).map(toSummary).sort((a, b) => b.lessonDate.localeCompare(a.lessonDate)), [sessions]);

  let view: React.ReactNode;
  if (loading) view = <Loading />;
  else if (route.v === "dashboard") view = <Dashboard today={today} name={name} sessions={sessions} summaries={summaries} />;
  else if (route.v === "lesson") view = <LessonView key={route.date} date={route.date} ensure={ensureSession} sessions={sessions} persist={persist} />;
  else if (route.v === "practice") view = <PracticeView key={route.date} date={route.date} ensure={ensureSession} sessions={sessions} persist={persist} />;
  else if (route.v === "library") view = <Library />;
  else if (route.v === "dept") view = <Department id={route.id} />;
  else if (route.v === "read") view = <ReadLesson id={route.id} />;
  else if (route.v === "history") view = <History today={today} sessions={sessions} summaries={summaries} />;
  else view = <Settings name={name} saveName={saveName} mode={backend?.mode ?? "browser"} reset={resetProgress} count={summaries.length} />;

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Header route={route} name={name} />
      {notice && (
        <div role="status" className="bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
          {notice}
        </div>
      )}
      <main className="mx-auto max-w-6xl px-4 py-8">{view}</main>
      <footer className="border-t border-line py-6 text-center text-xs text-muted">
        GK Academy · {backend?.mode === "account" ? "Progress is saved privately to your Claude account." : "Progress is saved in this browser."}
      </footer>
    </div>
  );
}

function Loading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-muted" role="status">
      Opening your textbook…
    </div>
  );
}

/* ------------------------------------------------------------------ header */

const NAV: { hash: string; label: string; match: Route["v"][] }[] = [
  { hash: "dashboard", label: "Dashboard", match: ["dashboard"] },
  { hash: "today", label: "Today's Lesson", match: ["lesson", "practice"] },
  { hash: "library", label: "Library", match: ["library", "dept", "read"] },
  { hash: "history", label: "History", match: ["history"] },
  { hash: "settings", label: "Settings", match: ["settings"] },
];

function Header({ route, name }: { route: Route; name: string }) {
  return (
    <header className="border-b border-line bg-paper">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <a href="#dashboard" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-navy font-serif text-lg font-bold text-white">
            G<span className="text-gold">K</span>
          </span>
          <span className="leading-tight">
            <span className="block font-serif text-lg font-semibold">GK Academy</span>
            <span className="block text-[13px] text-muted">Daily learning</span>
          </span>
        </a>
        <nav aria-label="Main" className="flex flex-wrap gap-1">
          {NAV.map((n) => {
            const active = n.match.includes(route.v);
            return (
              <a
                key={n.hash}
                href={`#${n.hash}`}
                aria-current={active ? "page" : undefined}
                className={`rounded-md px-3 py-2.5 text-sm font-medium ${active ? "bg-navy text-white" : "text-muted hover:bg-white hover:text-navy"}`}
              >
                {n.label}
              </a>
            );
          })}
        </nav>
        {name && <span className="hidden text-sm text-muted md:inline">{name}</span>}
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ dashboard */

const pct = (n: number | null) => (n === null ? "—" : `${Math.round(n * 100)}%`);
const LEVEL = ["", "Foundation", "Challenging", "Advanced"];

function Dashboard({ today, name, sessions, summaries }: { today: string; name: string; sessions: Record<string, Session>; summaries: SessionSummary[] }) {
  const report = buildProgressReport(summaries, today);
  const todays = sessions[today];
  const lessons = lessonsForDate(today);
  const done = todays?.completedSections.length ?? 0;
  const unfinished = summaries.find((s) => s.lessonDate !== today && !s.submittedAt && isOpenLessonDate(s.lessonDate, today));
  const series = report.scoreSeries.slice(-14);

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">{formatLongDate(today)}</p>
          <h1 className="mt-1 text-3xl font-semibold">{name ? `Good to see you, ${name.split(" ")[0]}.` : "Welcome to GK Academy."}</h1>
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
              <p className="text-sm font-semibold text-gold">Today&apos;s learning</p>
              <h2 className="mt-1 text-2xl font-semibold">Daily Textbook · {formatShortDate(today)}</h2>
            </div>
            <span className="text-sm text-muted">{todays?.submittedAt ? `Assessment scored ${todays.score}/${lessons.length}` : `${done} of ${lessons.length} sections read`}</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper">
            <div className="h-full rounded-full bg-navy" style={{ width: `${(done / lessons.length) * 100}%` }} />
          </div>
          <ol className="mt-4 divide-y divide-line">
            {lessons.map((l, i) => (
              <li key={l.id} className="flex items-center gap-4 py-3">
                <DeptMark id={l.department} />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-muted">{departmentOrThrow(l.department).name} · {l.chapter}</p>
                  <p className="truncate font-medium">{l.title}</p>
                </div>
                <span className="whitespace-nowrap text-[13px] text-muted">{l.minutes} min</span>
                {todays?.completedSections.includes(i) && <span className="text-good" aria-label="completed">✓</span>}
              </li>
            ))}
          </ol>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href={`#lesson-${today}`} className="btn btn-primary">{done === 0 ? "Start today's lesson" : done < lessons.length ? "Continue reading" : "Review lesson"}</a>
            <a href={`#practice-${today}`} className="btn btn-ghost">{todays?.submittedAt ? "View results" : "Practice assessment"}</a>
          </div>
          {unfinished && (
            <p className="mt-4 rounded-lg bg-paper p-3 text-sm">
              Unfinished lesson from{" "}
              <a className="font-semibold text-navy underline" href={`#lesson-${unfinished.lessonDate}`}>{formatLongDate(unfinished.lessonDate)}</a>.
            </p>
          )}
        </div>
        <div className="card p-6">
          <h2 className="text-lg font-semibold">Learning calendar</h2>
          <div className="mt-3"><Calendar month={today.slice(0, 7)} summaries={summaries} today={today} /></div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="text-lg font-semibold">Scores</h2>
          <p className="text-sm text-muted">{series.length === 1 ? "Your first assessment" : `Last ${series.length} assessments`}{report.averageScore !== null && ` · average ${report.averageScore.toFixed(1)} / ${lessons.length}`}</p>
          {series.length === 0 ? (
            <p className="flex h-44 items-center justify-center text-sm text-muted">Complete your first assessment to see your scores here.</p>
          ) : (
            <div className="mt-4 flex h-44 items-end gap-2" role="img" aria-label="Scores of recent assessments">
              {series.map((s) => (
                <div key={s.date} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-xs font-semibold tabular-nums text-navy">{s.score}</span>
                  <div className="w-full max-w-10 rounded-t bg-navy" style={{ height: `${Math.max(s.score / lessons.length, 0.03) * 100}%` }} />
                  <span className="whitespace-nowrap text-[11px] text-muted">{formatShortDate(s.date)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="card p-6">
          <h2 className="text-lg font-semibold">Accuracy by department</h2>
          <p className="text-sm text-muted">Question difficulty adapts to your recent answers in each department.</p>
          <ul className="mt-4 space-y-3">
            {report.departments.map((d) => {
              const dept = departmentOrThrow(d.department);
              return (
                <li key={d.department}>
                  <div className="flex justify-between text-sm">
                    <span>{dept.short}</span>
                    <span className="tabular-nums text-muted">{d.answered ? `${pct(d.accuracy)} of ${d.answered}` : "no answers yet"}</span>
                  </div>
                  <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-paper">
                    <div className="h-full rounded-full" style={{ width: `${(d.accuracy ?? 0) * 100}%`, background: dept.accent }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-3">
        <div className="card p-6">
          <h2 className="text-lg font-semibold">Strengths</h2>
          {report.strengths.length ? (
            <ul className="mt-3 space-y-2">{report.strengths.map((d) => <DeptRow key={d.department} id={d.department} right={pct(d.accuracy)} good />)}</ul>
          ) : (
            <p className="mt-2 text-sm text-muted">Reach 70% in a department (2+ answers) to see it here.</p>
          )}
          <h2 className="mt-6 text-lg font-semibold">Areas to improve</h2>
          {report.improvements.length ? (
            <ul className="mt-3 space-y-2">{report.improvements.map((d) => <DeptRow key={d.department} id={d.department} right={pct(d.accuracy)} link />)}</ul>
          ) : (
            <p className="mt-2 text-sm text-muted">Nothing flagged yet — keep going.</p>
          )}
        </div>
        <div className="card p-6">
          <h2 className="text-lg font-semibold">Current level</h2>
          <ul className="mt-3 space-y-2.5">
            {DEPARTMENTS.map((d) => (
              <li key={d.id} className="flex items-center gap-3 text-sm">
                <DeptMark id={d.id} size="sm" />
                <span className="flex-1">{d.short}</span>
                <span className="flex gap-0.5" aria-hidden>
                  {[1, 2, 3].map((n) => <span key={n} className={`h-2 w-5 rounded-sm ${n <= report.levels[d.id] ? "bg-navy" : "bg-line"}`} />)}
                </span>
                <span className="w-24 text-right text-[13px] text-muted">{LEVEL[report.levels[d.id]]}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[13px] text-muted">
            Longest streak: {report.longestStreak} {report.longestStreak === 1 ? "day" : "days"} · {report.questionsAnswered} questions answered
          </p>
        </div>
        <div className="card p-6">
          <h2 className="text-lg font-semibold">Achievements</h2>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {report.achievements.map((a) => (
              <li key={a.id} className={`rounded-lg border p-3 text-[13px] ${a.earned ? "border-gold bg-amber-50" : "border-line bg-paper text-muted"}`}>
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
      <p className="text-[13px] text-muted">{label}</p>
    </div>
  );
}

function DeptRow({ id, right, good, link }: { id: (typeof DEPARTMENTS)[number]["id"]; right: string; good?: boolean; link?: boolean }) {
  const d = departmentOrThrow(id);
  return (
    <li className="flex items-center gap-3 text-sm">
      <DeptMark id={id} size="sm" />
      {link ? <a className="hover:underline" href={`#dept-${id}`}>{d.name}</a> : <span>{d.name}</span>}
      <span className={`ml-auto font-semibold ${good ? "text-good" : "text-bad"}`}>{right}</span>
    </li>
  );
}

/* ------------------------------------------------------------------ calendar */

function Calendar({ month, summaries, today }: { month: string; summaries: SessionSummary[]; today: string }) {
  const first = `${month}-01`;
  const startDow = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  const by = new Map(summaries.map((s) => [s.lessonDate, s]));
  const title = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${first}T00:00:00Z`));
  const cells: (string | null)[] = [...Array(startDow).fill(null), ...Array.from({ length: days }, (_, i) => addDays(first, i))];
  return (
    <div>
      <p className="font-serif font-semibold">{title}</p>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[12px] text-muted">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((date, i) => {
          if (!date) return <span key={i} />;
          const s = by.get(date);
          const status = s?.submittedAt ? "done" : s ? "started" : "none";
          const cls = status === "done" ? "bg-navy text-white" : status === "started" ? "bg-amber-100 text-amber-900 ring-1 ring-gold" : date > today ? "text-line" : "bg-white text-muted";
          const label = `${formatLongDate(date)}: ${status === "done" ? `scored ${s?.score}/${s?.lessonIds.length}` : status === "started" ? "in progress" : date > today ? "upcoming" : "not started"}`;
          const cell = <span className={`flex aspect-square items-center justify-center rounded text-[13px] font-medium ${cls} ${date === today ? "outline-2 outline-gold" : ""}`}>{Number(date.slice(8))}</span>;
          return isOpenLessonDate(date, today) ? (
            <a key={date} href={`#lesson-${date}`} title={label} aria-label={label} className="hover:opacity-80">{cell}</a>
          ) : (
            <span key={date} title={label} aria-label={label}>{cell}</span>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-[12px] text-muted">
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-navy" /> Assessed</span>
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-amber-100 ring-1 ring-gold" /> In progress</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ lesson */

type SessionProps = { date: string; ensure: (d: string) => Session; sessions: Record<string, Session>; persist: (s: Session) => Promise<void> };

function useSession({ date, ensure, sessions }: SessionProps): Session {
  const [created] = useState(() => ensure(date));
  return sessions[date] ?? created;
}

function LessonView(props: SessionProps) {
  const session = useSession(props);
  const lessons = lessonsFromIds(session.lessonIds);
  const done = new Set(session.completedSections);
  const next = lessons.findIndex((_, i) => !done.has(i));
  const markDone = (i: number) => {
    if (done.has(i)) return;
    void props.persist({ ...session, completedSections: [...session.completedSections, i].sort() });
  };
  return (
    <div className="grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <p className="text-sm font-semibold text-gold">Daily Textbook</p>
        <h1 className="mt-1 text-xl font-semibold leading-snug">{formatLongDate(props.date)}</h1>
        <p className="mt-1 text-sm text-muted">{done.size} of {lessons.length} sections complete</p>
        <nav aria-label="Sections" className="mt-4 space-y-1">
          {lessons.map((l, i) => (
            <button key={l.id} type="button" onClick={() => document.getElementById(`section-${i + 1}`)?.scrollIntoView({ behavior: "smooth" })} className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-white">
              <DeptMark id={l.department} size="sm" />
              <span className="flex-1 truncate">{l.title}</span>
              {done.has(i) && <span className="text-good" aria-label="completed">✓</span>}
            </button>
          ))}
        </nav>
        <div className="mt-5 space-y-2">
          {next >= 0 && (
            <button type="button" className="btn btn-ghost w-full" onClick={() => document.getElementById(`section-${next + 1}`)?.scrollIntoView({ behavior: "smooth" })}>
              Continue reading
            </button>
          )}
          <a href={`#practice-${props.date}`} className="btn btn-primary w-full">{session.submittedAt ? `View results (${session.score}/${session.questions.length})` : "Practice assessment →"}</a>
        </div>
      </aside>
      <div className="space-y-10">
        {lessons.map((lesson, i) => {
          const dept = departmentOrThrow(lesson.department);
          return (
            <article key={lesson.id} id={`section-${i + 1}`} className="card scroll-mt-6 overflow-hidden">
              <header className="border-b border-line p-6" style={{ borderTop: `4px solid ${dept.accent}` }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <DeptLabel id={lesson.department} />
                  <span className="text-[13px] text-muted">Section {i + 1} of {lessons.length} · {lesson.chapter} · {lesson.minutes} min</span>
                </div>
                <h2 className="mt-2 text-2xl font-semibold">{lesson.title}</h2>
                <p className="mt-1 text-muted">{lesson.summary}</p>
              </header>
              <div className="p-6"><LessonBlocks blocks={lesson.blocks} /></div>
              <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-paper/60 px-6 py-4">
                <a href={`#read-${lesson.id}`} className="text-sm text-navy hover:underline">Open in {dept.short} library</a>
                {done.has(i) ? (
                  <span className="text-sm font-semibold text-good">✓ Section completed</span>
                ) : (
                  <button type="button" className="btn btn-primary" onClick={() => markDone(i)}>Mark section complete</button>
                )}
              </footer>
            </article>
          );
        })}
        <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <h2 className="text-xl font-semibold">Ready to test yourself?</h2>
            <p className="text-sm text-muted">{lessons.length} fresh questions, one per department. Answers and explanations appear after you submit.</p>
          </div>
          <a href={`#practice-${props.date}`} className="btn btn-primary">{session.submittedAt ? "View results" : "Start practice assessment"}</a>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ practice */

const LETTERS = ["A", "B", "C", "D"];

function PracticeView(props: SessionProps) {
  const session = useSession(props);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [confirming, setConfirming] = useState(false);
  const answered = Object.keys(answers).length;

  const submit = () => {
    if (session.submittedAt) return;
    const selections = session.questions.map((q) => answers[q.position] ?? null);
    const { score, answers: results } = grade(
      session.questions.map((q) => ({ position: q.position, answerIndex: q.answerIndex, explanation: q.explanation })),
      selections,
    );
    void props.persist({ ...session, submittedAt: new Date().toISOString(), score, results });
    setConfirming(false);
    window.scrollTo(0, 0);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <a href={`#lesson-${props.date}`} className="text-sm text-navy hover:underline">← Back to the textbook</a>
      <p className="mt-4 text-sm font-semibold text-gold">Practice assessment</p>
      <h1 className="mt-1 text-3xl font-semibold">{formatLongDate(props.date)}</h1>

      {!session.submittedAt || !session.results ? (
        <>
          <p className="mt-2 text-muted">{session.questions.length} questions, four options each. Your score, the correct answers and full explanations appear once you submit.</p>
          <div className="mt-6 space-y-6">
            {session.questions.map((q) => (
              <fieldset key={q.position} className="card p-6">
                <legend className="sr-only">Question {q.position + 1}</legend>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <DeptLabel id={q.department} />
                  <span className="text-[13px] text-muted">Question {q.position + 1} of {session.questions.length} · {LEVEL[q.difficulty]}</span>
                </div>
                <p className="mt-3 font-serif text-lg leading-relaxed">{q.prompt}</p>
                {q.code && <div className="mt-3"><CodeView code={q.code} /></div>}
                <div className="mt-4 grid gap-2">
                  {q.options.map((opt, i) => {
                    const checked = answers[q.position] === i;
                    return (
                      <label key={i} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-sm ${checked ? "border-navy bg-blue-50/60" : "border-line bg-white hover:border-navy/50"}`}>
                        <input type="radio" name={`q${q.position}`} checked={checked} onChange={() => setAnswers((a) => ({ ...a, [q.position]: i }))} className="sr-only" />
                        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${checked ? "border-navy bg-navy text-white" : "border-line text-muted"}`}>{LETTERS[i]}</span>
                        <span className="pt-0.5">{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
          <div className="sticky bottom-4 mt-6 rounded-xl border border-line bg-white p-4 shadow-sm">
            {confirming ? (
              <div className="flex flex-wrap items-center justify-between gap-3" role="alertdialog" aria-label="Confirm submission">
                <span className="text-sm">You&apos;ve answered {answered} of {session.questions.length}. Unanswered questions count as incorrect. Submit anyway?</span>
                <span className="flex gap-2">
                  <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)}>Keep answering</button>
                  <button type="button" className="btn btn-primary" onClick={submit}>Submit</button>
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-muted">{answered} of {session.questions.length} answered</span>
                <button type="button" className="btn btn-primary" onClick={() => (answered < session.questions.length ? setConfirming(true) : submit())}>Submit answers</button>
              </div>
            )}
          </div>
        </>
      ) : (
        <Results session={session} />
      )}
    </div>
  );
}

function Results({ session }: { session: Session }) {
  const score = session.score ?? 0;
  return (
    <section className="mt-6 space-y-6">
      <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <p className="text-sm text-muted">Your score</p>
          <p className="font-serif text-5xl font-semibold text-navy">{score}<span className="text-2xl text-muted"> / {session.questions.length}</span></p>
        </div>
        <p className="max-w-sm text-sm text-muted">
          {score === session.questions.length ? "A perfect paper. Difficulty steps up where you're consistently strong." : score >= 3 ? "Solid work. Review the explanations for the questions you missed." : "A tough paper. Re-read the related sections — difficulty adjusts to help you consolidate."}
        </p>
        <a href="#dashboard" className="btn btn-ghost">Back to dashboard</a>
      </div>
      {session.questions.map((q) => {
        const r = session.results!.find((x) => x.position === q.position)!;
        return (
          <article key={q.position} className={`card border-l-4 p-6 ${r.isCorrect ? "border-l-good" : "border-l-bad"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <DeptLabel id={q.department} />
              <span className={`text-sm font-semibold ${r.isCorrect ? "text-good" : "text-bad"}`}>{r.isCorrect ? "Correct" : r.selectedIndex === null ? "Not answered" : "Incorrect"}</span>
            </div>
            <p className="mt-3 font-serif text-lg leading-relaxed">{q.position + 1}. {q.prompt}</p>
            {q.code && <div className="mt-3"><CodeView code={q.code} /></div>}
            <ul className="mt-4 grid gap-2">
              {q.options.map((opt, i) => {
                const isAnswer = i === r.answerIndex;
                const isPicked = i === r.selectedIndex;
                return (
                  <li key={i} className={`flex flex-wrap items-start gap-3 rounded-lg border px-4 py-2.5 text-sm ${isAnswer ? "border-good bg-emerald-50" : isPicked ? "border-bad bg-rose-50" : "border-line text-muted"}`}>
                    <span className="font-semibold">{LETTERS[i]}.</span>
                    <span className="flex-1">{opt}</span>
                    {isAnswer && <span className="text-xs font-semibold text-good">Correct answer</span>}
                    {isPicked && !isAnswer && <span className="text-xs font-semibold text-bad">Your answer</span>}
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 rounded-lg bg-paper p-4 text-sm leading-relaxed"><span className="font-semibold text-navy">Explanation: </span>{r.explanation}</div>
          </article>
        );
      })}
    </section>
  );
}

/* ------------------------------------------------------------------ library */

function Library() {
  return (
    <div>
      <p className="text-sm font-semibold text-gold">Subject library</p>
      <h1 className="mt-1 text-3xl font-semibold">Six academic departments</h1>
      <p className="mt-2 max-w-2xl text-muted">Every lesson from the daily textbook, organised by department and chapter, to revise any time.</p>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {DEPARTMENTS.map((d) => (
          <a key={d.id} href={`#dept-${d.id}`} className="card group block p-6 hover:shadow-md" style={{ borderTop: `4px solid ${d.accent}` }}>
            <div className="flex items-center gap-4">
              <DeptMark id={d.id} size="lg" />
              <div>
                <h2 className="text-xl font-semibold group-hover:underline">{d.name}</h2>
                <p className="text-[13px] text-muted">{chaptersOf(d.id).length} chapters · {LESSONS_BY_DEPARTMENT[d.id].length} lessons</p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-muted">{d.description}</p>
          </a>
        ))}
      </div>
    </div>
  );
}

function Department({ id }: { id: string }) {
  const dept = getDepartment(id)!;
  return (
    <div>
      <a href="#library" className="text-sm text-navy hover:underline">← All departments</a>
      <div className="mt-4 flex items-center gap-4">
        <DeptMark id={dept.id} size="lg" />
        <div>
          <h1 className="text-3xl font-semibold">{dept.name}</h1>
          <p className="text-muted">{dept.description}</p>
        </div>
      </div>
      <div className="mt-8 space-y-8">
        {chaptersOf(dept.id).map((c, ci) => (
          <section key={c.chapter}>
            <h2 className="text-sm font-semibold" style={{ color: dept.accent }}>Chapter {ci + 1} · {c.chapter}</h2>
            <ul className="mt-3 grid gap-3 md:grid-cols-2">
              {c.lessons.map((l) => (
                <li key={l.id}>
                  <a href={`#read-${l.id}`} className="card block h-full p-5 hover:shadow-md">
                    <p className="font-serif text-lg font-semibold">{l.title}</p>
                    <p className="mt-1 text-sm text-muted">{l.summary}</p>
                    <p className="mt-3 text-[13px] text-muted">{l.minutes} min read</p>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function ReadLesson({ id }: { id: string }) {
  const lesson = getLesson(id)!;
  const d = departmentOrThrow(lesson.department);
  return (
    <div className="mx-auto max-w-3xl">
      <a href={`#dept-${d.id}`} className="text-sm text-navy hover:underline">← {d.name}</a>
      <article className="card mt-4 overflow-hidden">
        <header className="border-b border-line p-6" style={{ borderTop: `4px solid ${d.accent}` }}>
          <DeptLabel id={lesson.department} />
          <h1 className="mt-2 text-3xl font-semibold">{lesson.title}</h1>
          <p className="mt-1 text-muted">{lesson.chapter} · {lesson.minutes} min read</p>
          <p className="mt-3">{lesson.summary}</p>
        </header>
        <div className="p-6"><LessonBlocks blocks={lesson.blocks} /></div>
      </article>
    </div>
  );
}

/* ------------------------------------------------------------------ history */

function History({ today, summaries }: { today: string; sessions: Record<string, Session>; summaries: SessionSummary[] }) {
  const prevMonth = addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7);
  return (
    <div>
      <p className="text-sm font-semibold text-gold">Learning history</p>
      <h1 className="mt-1 text-3xl font-semibold">Previous sessions</h1>
      <div className="mt-6 grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="card space-y-6 p-5 lg:self-start">
          <Calendar month={today.slice(0, 7)} summaries={summaries} today={today} />
          <Calendar month={prevMonth} summaries={summaries} today={today} />
          <p className="text-[13px] text-muted">Lessons from the last {CATCH_UP_DAYS} days can still be opened and assessed.</p>
        </div>
        {summaries.length === 0 ? (
          <div className="card p-8 text-center">
            <p className="text-muted">No sessions yet.</p>
            <a href="#today" className="btn btn-primary mt-4">Start today&apos;s lesson</a>
          </div>
        ) : (
          <ul className="space-y-3">
            {summaries.map((s) => {
              const open = isOpenLessonDate(s.lessonDate, today);
              return (
                <li key={s.lessonDate} className="card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-serif text-lg font-semibold">{formatLongDate(s.lessonDate)}</p>
                      <p className="text-sm text-muted">{s.completedSections.length} of {s.lessonIds.length} sections read</p>
                    </div>
                    {s.submittedAt ? (
                      <p className="font-serif text-2xl font-semibold text-navy">{s.score}<span className="text-base text-muted"> / {s.lessonIds.length}</span></p>
                    ) : (
                      <p className="text-sm font-medium text-amber-800">Assessment not submitted</p>
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {lessonsFromIds(s.lessonIds).map((l, i) => (
                      <span key={l.id} className="flex items-center gap-1.5 rounded-full border border-line bg-paper py-1 pl-1 pr-3 text-[13px]">
                        <DeptMark id={l.department} size="sm" />
                        <span className="max-w-44 truncate">{l.title}</span>
                        {s.completedSections.includes(i) && <span className="text-good">✓</span>}
                      </span>
                    ))}
                  </div>
                  {open && (
                    <div className="mt-3 flex gap-4 text-sm">
                      <a className="text-navy hover:underline" href={`#lesson-${s.lessonDate}`}>Open lesson</a>
                      <a className="text-navy hover:underline" href={`#practice-${s.lessonDate}`}>{s.submittedAt ? "Review answers" : "Take assessment"}</a>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ settings */

declare const __PAGE_URL__: string;

function Settings({ name, saveName, mode, reset, count }: { name: string; saveName: (n: string) => Promise<void>; mode: string; reset: () => Promise<void>; count: number }) {
  const [draft, setDraft] = useState(name);
  const [saved, setSaved] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copied, setCopied] = useState(false);
  const link = __PAGE_URL__ ? `${__PAGE_URL__}#today` : "the GK Academy page link";
  const prompt = `Every day at 9:00 AM (Asia/Kolkata), remind me to complete today's GK Academy lesson and practice assessment. Include this link: ${link}`;
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <p className="text-sm font-semibold text-gold">Settings</p>
        <h1 className="mt-1 text-3xl font-semibold">Profile &amp; daily reminder</h1>
      </div>
      <section className="card p-6">
        <h2 className="text-lg font-semibold">Your name</h2>
        <form
          className="mt-3 flex flex-wrap gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const v = draft.trim().slice(0, 80);
            if (!v) return;
            await saveName(v);
            setSaved(true);
          }}
        >
          <label htmlFor="display-name" className="sr-only">Your name</label>
          <input id="display-name" value={draft} onChange={(e) => { setDraft(e.target.value); setSaved(false); }} maxLength={80} placeholder="Your name" className="min-h-11 flex-1 rounded-lg border border-line bg-white px-3 text-base" />
          <button className="btn btn-primary">Save</button>
          {saved && <span role="status" className="self-center text-sm text-good">Saved.</span>}
        </form>
        <p className="mt-3 text-sm text-muted">
          {mode === "account"
            ? "Your progress is saved privately to your Claude account, so it follows you across devices. Nobody else who opens this page can see it."
            : "Your progress is saved in this browser only. Opening the page signed in to Claude keeps it in your account instead."}
        </p>
      </section>
      <section className="card p-6">
        <h2 className="text-lg font-semibold">Daily 9:00 AM reminder in ChatGPT</h2>
        <p className="mt-1 text-sm text-muted">Paste this once into ChatGPT. It will create a scheduled task that reminds you every morning with a link to today&apos;s lesson.</p>
        <div className="relative mt-3">
          <pre className="whitespace-pre-wrap rounded-lg border border-line bg-paper p-4 pr-24 text-sm">{prompt}</pre>
          <button
            type="button"
            className="btn btn-ghost absolute right-2 top-2 px-3 py-1.5 text-xs"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(prompt);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </section>
      <section className="card p-6">
        <h2 className="text-lg font-semibold">Start over</h2>
        <p className="mt-1 text-sm text-muted">Deletes all {count} saved {count === 1 ? "session" : "sessions"}, scores and streaks. Lessons stay available.</p>
        {confirmReset ? (
          <div className="mt-3 flex flex-wrap items-center gap-3" role="alertdialog" aria-label="Confirm reset">
            <span className="text-sm text-bad">This can&apos;t be undone.</span>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmReset(false)}>Cancel</button>
            <button type="button" className="btn bg-bad text-white" onClick={async () => { await reset(); setConfirmReset(false); }}>Delete my progress</button>
          </div>
        ) : (
          <button type="button" className="btn btn-ghost mt-3" onClick={() => setConfirmReset(true)} disabled={count === 0}>Reset progress</button>
        )}
      </section>
      <p className="text-center text-[13px] text-muted">{ALL_LESSONS.length} lessons across 5 departments.</p>
    </div>
  );
}
