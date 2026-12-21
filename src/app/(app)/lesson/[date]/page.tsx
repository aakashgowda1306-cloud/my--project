import Link from "next/link";
import { notFound } from "next/navigation";
import { DeptLabel, DeptMark } from "@/components/DeptBadge";
import { LessonBlocks } from "@/components/LessonBlocks";
import { SectionComplete } from "@/components/SectionComplete";
import { requireUser } from "@/lib/auth";
import { lessonsFromIds } from "@/lib/curriculum";
import { formatLongDate, isOpenLessonDate } from "@/lib/date";
import { departmentOrThrow } from "@/lib/departments";
import { getOrCreateSession } from "@/lib/learning";

export async function generateMetadata({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  return { title: `Daily Textbook · ${date}` };
}

export default async function LessonPage({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  if (!isOpenLessonDate(date)) notFound();
  const user = await requireUser();
  const session = await getOrCreateSession(user.id, date);
  const lessons = lessonsFromIds(session.lessonIds);
  const done = new Set(session.completedSections);
  const nextSection = lessons.findIndex((_, i) => !done.has(i));

  return (
    <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <p className="text-xs font-semibold uppercase tracking-wider text-gold">Daily Textbook</p>
        <h1 className="mt-1 text-xl font-semibold leading-snug">{formatLongDate(date)}</h1>
        <p className="mt-1 text-sm text-muted">{done.size} of {lessons.length} sections complete</p>
        <nav aria-label="Sections" className="mt-4 space-y-1">
          {lessons.map((l, i) => (
            <a key={l.id} href={`#section-${i + 1}`} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-white">
              <DeptMark id={l.department} size="sm" />
              <span className="flex-1 truncate">{l.title}</span>
              {done.has(i) && <span className="text-good" aria-label="completed">✓</span>}
            </a>
          ))}
        </nav>
        <div className="mt-6 space-y-2">
          {nextSection >= 0 && (
            <a href={`#section-${nextSection + 1}`} className="btn btn-ghost w-full">
              Continue reading
            </a>
          )}
          <Link href={`/lesson/${date}/practice`} className="btn btn-primary w-full">
            {session.submittedAt ? `View results (${session.score}/${session.questions.length})` : "Practice assessment →"}
          </Link>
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
                  <span className="text-xs text-muted">
                    Section {i + 1} of {lessons.length} · {lesson.chapter} · {lesson.minutes} min read
                  </span>
                </div>
                <h2 className="mt-2 text-2xl font-semibold">{lesson.title}</h2>
                <p className="mt-1 text-muted">{lesson.summary}</p>
              </header>
              <div className="p-6">
                <LessonBlocks blocks={lesson.blocks} />
              </div>
              <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-paper/60 px-6 py-4">
                <Link href={`/library/${lesson.department}/${lesson.id}`} className="text-sm text-navy hover:underline">
                  Open in {dept.short} library
                </Link>
                <SectionComplete date={date} section={i} done={done.has(i)} />
              </footer>
            </article>
          );
        })}
        <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <h2 className="text-xl font-semibold">Ready to test yourself?</h2>
            <p className="text-sm text-muted">Fresh questions, one from each department. Answers and explanations appear after you submit.</p>
          </div>
          <Link href={`/lesson/${date}/practice`} className="btn btn-primary">
            {session.submittedAt ? "View results" : "Start practice assessment"}
          </Link>
        </div>
      </div>
    </div>
  );
}
