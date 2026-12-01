"use client";

import { useTransition } from "react";
import { completeSectionAction } from "@/app/(app)/actions";

export function SectionComplete({ date, section, done }: { date: string; section: number; done: boolean }) {
  const [pending, start] = useTransition();
  if (done) {
    return <span className="inline-flex items-center gap-2 text-sm font-semibold text-good">✓ Section completed</span>;
  }
  return (
    <button type="button" className="btn btn-primary" disabled={pending} onClick={() => start(() => completeSectionAction(date, section))}>
      {pending ? "Saving…" : "Mark section complete"}
    </button>
  );
}
