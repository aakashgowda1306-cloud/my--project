import Link from "next/link";
import { notFound } from "next/navigation";
import { DeptLabel } from "@/components/DeptBadge";
import { LessonBlocks } from "@/components/LessonBlocks";
import { getLesson } from "@/lib/content";
import { departmentOrThrow } from "@/lib/departments";

export async function generateMetadata({ params }: { params: Promise<{ lessonId: string }> }) {
  return { title: getLesson((await params).lessonId)?.title ?? "Lesson" };
}

export default async function LibraryLessonPage({ params }: { params: Promise<{ dept: string; lessonId: string }> }) {
  const { dept, lessonId } = await params;
  const lesson = getLesson(lessonId);
  if (!lesson || lesson.department !== dept) notFound();
  const d = departmentOrThrow(lesson.department);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/library/${d.id}`} className="text-sm text-navy hover:underline">← {d.name}</Link>
      <article className="card mt-4 overflow-hidden">
        <header className="border-b border-line p-6" style={{ borderTop: `4px solid ${d.accent}` }}>
          <DeptLabel id={lesson.department} />
          <h1 className="mt-2 text-3xl font-semibold">{lesson.title}</h1>
          <p className="mt-1 text-muted">{lesson.chapter} · {lesson.minutes} min read</p>
          <p className="mt-3">{lesson.summary}</p>
        </header>
        <div className="p-6">
          <LessonBlocks blocks={lesson.blocks} />
        </div>
      </article>
      <p className="mt-4 text-center text-xs text-muted">Practice questions for this topic appear in your daily assessments.</p>
    </div>
  );
}
