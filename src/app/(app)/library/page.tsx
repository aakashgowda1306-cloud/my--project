import Link from "next/link";
import { DeptMark } from "@/components/DeptBadge";
import { LESSONS_BY_DEPARTMENT, chaptersOf } from "@/lib/content";
import { DEPARTMENTS } from "@/lib/departments";

export const metadata = { title: "Subject library" };

export default function LibraryPage() {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-gold">Subject library</p>
      <h1 className="mt-1 text-3xl font-semibold">Five academic departments</h1>
      <p className="mt-2 max-w-2xl text-muted">Every lesson from the daily textbook lives here, organised by department and chapter, so you can revise any topic at any time.</p>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {DEPARTMENTS.map((d) => (
          <Link key={d.id} href={`/library/${d.id}`} className="card group p-6 transition-shadow hover:shadow-md" style={{ borderTop: `4px solid ${d.accent}` }}>
            <div className="flex items-center gap-4">
              <DeptMark id={d.id} size="lg" />
              <div>
                <h2 className="text-xl font-semibold group-hover:underline">{d.name}</h2>
                <p className="text-xs text-muted">
                  {chaptersOf(d.id).length} chapters · {LESSONS_BY_DEPARTMENT[d.id].length} lessons
                </p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-muted">{d.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
