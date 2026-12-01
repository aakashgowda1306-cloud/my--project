"use client";

import { useMemo, useState } from "react";

const label = (y: number) => (y < 0 ? `c. ${-y} BCE` : `${y}`);

export function Timeline({ title, events }: { title: string; events: { year: number; label: string }[] }) {
  // Deterministic scramble (by a hash of each label) so server and client render identically.
  const initial = useMemo(() => {
    const h = (t: string) => [...t].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7);
    const scrambled = [...events].sort((a, b) => h(a.label) - h(b.label));
    const sorted = scrambled.every((e, i, arr) => i === 0 || arr[i - 1].year <= e.year);
    return sorted ? [...scrambled.slice(1), scrambled[0]] : scrambled;
  }, [events]);
  const [order, setOrder] = useState(initial);
  const [checked, setChecked] = useState(false);
  const correct = [...events].sort((a, b) => a.year - b.year);
  const isRight = order.every((e, i) => e.label === correct[i].label);

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    setOrder(next);
    setChecked(false);
  };

  return (
    <div>
      <h4 className="font-serif text-lg font-semibold">{title}</h4>
      <p className="mt-1 text-sm text-muted">Arrange from earliest (top) to latest using the arrows, then check.</p>
      <ol className="mt-4 space-y-2">
        {order.map((e, i) => {
          const ok = checked && e.label === correct[i].label;
          const bad = checked && !ok;
          return (
            <li
              key={e.label}
              className={`flex items-center gap-3 rounded-lg border bg-white px-3 py-2 ${ok ? "border-good" : bad ? "border-bad" : "border-line"}`}
            >
              <span className="w-6 text-sm font-semibold text-muted">{i + 1}.</span>
              <span className="flex-1 text-sm">
                {e.label}
                {checked && <span className={`ml-2 text-xs font-semibold ${ok ? "text-good" : "text-bad"}`}>{label(e.year)}</span>}
              </span>
              <span className="flex gap-1">
                <button type="button" className="btn-ghost rounded px-2 py-1 text-xs" onClick={() => move(i, -1)} aria-label={`Move "${e.label}" earlier`} disabled={i === 0}>↑</button>
                <button type="button" className="btn-ghost rounded px-2 py-1 text-xs" onClick={() => move(i, 1)} aria-label={`Move "${e.label}" later`} disabled={i === order.length - 1}>↓</button>
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 flex items-center gap-3">
        <button type="button" className="btn btn-primary" onClick={() => setChecked(true)}>Check order</button>
        {checked && (
          <span role="status" className={`text-sm font-medium ${isRight ? "text-good" : "text-bad"}`}>
            {isRight ? "Perfect chronology!" : "Not quite — dates are shown; keep rearranging."}
          </span>
        )}
      </div>
    </div>
  );
}
