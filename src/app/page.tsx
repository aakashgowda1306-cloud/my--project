import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/Brand";
import { DeptMark } from "@/components/DeptBadge";
import { getCurrentUser } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/departments";

const STEPS = [
  ["Daily reminder", "At 09:00 IST you receive an email with a direct link to the day's lesson."],
  ["Interactive textbook", "Six sections — one per department — with explanations, worked examples, formulas, diagrams and activities."],
  ["Practice assessment", "Six fresh questions, one per department, with four options each. Never a repeat from your history."],
  ["Results & explanations", "Your score, the correct answers and full explanations, revealed after you submit."],
  ["Progress", "Scores, accuracy by department, streaks, achievements and adaptive difficulty."],
];

export default async function Home() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Brand />
        <Link href="/login" className="btn btn-primary">Sign in</Link>
      </header>

      <main className="mx-auto max-w-6xl px-4">
        <section className="grid items-center gap-10 py-14 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Interactive student learning platform</p>
            <h1 className="mt-3 text-4xl font-semibold leading-tight md:text-5xl">A rigorous daily textbook, six departments deep.</h1>
            <p className="mt-5 text-lg leading-relaxed text-muted">
              GK Academy delivers a structured lesson every morning — science, history, three branches of mathematics and Python programming — at advanced senior-school to introductory university level, then measures what you learned.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login" className="btn btn-primary px-6 py-3 text-base">Start learning</Link>
              <a href="#how" className="btn btn-ghost px-6 py-3 text-base">How it works</a>
            </div>
          </div>
          <div className="card p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Academic departments</p>
            <ul className="mt-4 space-y-4">
              {DEPARTMENTS.map((d) => (
                <li key={d.id} className="flex gap-4">
                  <DeptMark id={d.id} />
                  <div>
                    <p className="font-serif text-lg font-semibold">{d.name}</p>
                    <p className="text-sm text-muted">{d.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="how" className="border-t border-line py-14">
          <h2 className="text-3xl font-semibold">How a day at GK Academy works</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-5">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="card p-5">
                <p className="font-serif text-3xl font-semibold text-gold">{i + 1}</p>
                <p className="mt-2 font-semibold">{title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="border-t border-line py-8 text-center text-xs text-muted">GK Academy · Daily learning, measured.</footer>
    </div>
  );
}
