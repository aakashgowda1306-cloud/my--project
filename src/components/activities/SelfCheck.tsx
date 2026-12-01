"use client";

import { useState } from "react";

export function SelfCheck(props: { prompt: string; options: string[]; answerIndex: number; explanation: string }) {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-gold">Quick check</p>
      <p className="mt-1 font-serif text-lg">{props.prompt}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {props.options.map((o, i) => {
          const state = picked === null ? "" : i === props.answerIndex ? "border-good bg-emerald-50" : i === picked ? "border-bad bg-rose-50" : "opacity-60";
          return (
            <button key={o} type="button" disabled={picked !== null} onClick={() => setPicked(i)} className={`rounded-lg border border-line bg-white px-3 py-2 text-left text-sm ${state}`}>
              {o}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <p role="status" className="mt-3 text-sm">
          <strong className={picked === props.answerIndex ? "text-good" : "text-bad"}>{picked === props.answerIndex ? "Correct. " : "Not quite. "}</strong>
          {props.explanation}
        </p>
      )}
    </div>
  );
}
