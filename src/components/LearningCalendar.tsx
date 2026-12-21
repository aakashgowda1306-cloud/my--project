import Link from "next/link";
import { addDays, isOpenLessonDate } from "@/lib/date";
import type { SessionSummary } from "@/lib/stats";

/** Month grid showing each day's status. Days within the catch-up window link to their lesson. */
export function LearningCalendar({ month, sessions, today }: { month: string; sessions: SessionSummary[]; today: string }) {
  const first = `${month}-01`;
  const startDow = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday-first
  const daysInMonth = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  const byDate = new Map(sessions.map((s) => [s.lessonDate, s]));
  const title = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${first}T00:00:00Z`));

  const cells: (string | null)[] = [...Array(startDow).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => addDays(first, i))];

  return (
    <div>
      <p className="font-serif text-base font-semibold">{title}</p>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[11px] text-muted">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((date, i) => {
          if (!date) return <span key={i} />;
          const s = byDate.get(date);
          const status = s?.submittedAt ? "done" : s ? "started" : "none";
          const future = date > today;
          const cls =
            status === "done"
              ? "bg-navy text-white"
              : status === "started"
                ? "bg-amber-100 text-amber-900 ring-1 ring-gold"
                : future
                  ? "text-line"
                  : "bg-paper text-muted";
          const label = `${date}: ${status === "done" ? `assessment completed, score ${s?.score}/${s?.lessonIds.length}` : status === "started" ? "lesson started" : future ? "upcoming" : "no activity"}`;
          const inner = (
            <span className={`flex aspect-square items-center justify-center rounded text-xs font-medium ${cls} ${date === today ? "outline-2 outline-gold" : ""}`}>
              {Number(date.slice(8))}
            </span>
          );
          return isOpenLessonDate(date, today) ? (
            <Link key={date} href={`/lesson/${date}`} title={label} aria-label={label} className="hover:opacity-80">
              {inner}
            </Link>
          ) : (
            <span key={date} title={label} aria-label={label}>
              {inner}
            </span>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-muted">
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-navy" /> Assessed</span>
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-amber-100 ring-1 ring-gold" /> In progress</span>
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-paper ring-1 ring-line" /> Not started</span>
      </div>
    </div>
  );
}
