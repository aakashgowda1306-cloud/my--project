"use client";

import { useState } from "react";

export function Flashcards({ title, cards }: { title: string; cards: { front: string; back: string }[] }) {
  const [flipped, setFlipped] = useState<Set<number>>(new Set());
  const toggle = (i: number) =>
    setFlipped((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <h4 className="font-serif text-lg font-semibold">{title}</h4>
        <span className="text-xs text-muted">{flipped.size}/{cards.length} revealed · tap a card to flip</span>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {cards.map((c, i) => {
          const open = flipped.has(i);
          return (
            <button
              key={c.front}
              type="button"
              onClick={() => toggle(i)}
              aria-pressed={open}
              className={`min-h-24 rounded-lg border p-4 text-left transition-colors ${
                open ? "border-navy bg-navy text-white" : "border-line bg-paper hover:border-navy"
              }`}
            >
              {open ? <span className="text-sm leading-relaxed">{c.back}</span> : <span className="font-serif text-lg font-semibold">{c.front}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
