import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <p className="font-serif text-5xl font-semibold text-navy">404</p>
      <h1 className="mt-2 text-xl font-semibold">This page isn&apos;t in the syllabus</h1>
      <p className="mt-1 text-sm text-muted">Lessons can be opened for today and the previous 30 days.</p>
      <Link href="/dashboard" className="btn btn-primary mt-6">Go to dashboard</Link>
    </main>
  );
}
