import Link from "next/link";
import { notFound } from "next/navigation";
import { DeptMark } from "@/components/DeptBadge";
import { chaptersOf } from "@/lib/content";
import { getDepartment } from "@/lib/departments";

export async function generateMetadata({ params }: { params: Promise<{ dept: string }> }) {
  return { title: getDepartment((await params).dept)?.name ?? "Library" };
}

export default async function DepartmentPage({ params }: { params: Promise<{ dept: string }> }) {
  const dept = getDepartment((await params).dept);
  if (!dept) notFound();
  return (
    <div>
      <Link href="/library" className="text-sm text-navy hover:underline">← All departments</Link>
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
            <h2 className="text-sm font-semibold uppercase tracking-wider" style={{ color: dept.accent }}>
              Chapter {ci + 1} · {c.chapter}
            </h2>
            <ul className="mt-3 grid gap-3 md:grid-cols-2">
              {c.lessons.map((l) => (
                <li key={l.id}>
                  <Link href={`/library/${dept.id}/${l.id}`} className="card block h-full p-5 hover:shadow-md">
                    <p className="font-serif text-lg font-semibold">{l.title}</p>
                    <p className="mt-1 text-sm text-muted">{l.summary}</p>
                    <p className="mt-3 text-xs text-muted">{l.minutes} min read</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
