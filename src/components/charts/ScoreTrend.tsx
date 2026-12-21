"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function ScoreTrend({ data, max }: { data: { date: string; label: string; score: number }[]; max: number }) {
  if (data.length === 0) {
    return <p className="flex h-56 items-center justify-center text-sm text-muted">Complete your first assessment to see your score trend.</p>;
  }
  return (
    <div className="h-56" role="img" aria-label={`Score trend over the last ${data.length} assessments`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
          <CartesianGrid stroke="#ece7dc" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#5b6169" }} tickLine={false} axisLine={{ stroke: "#e4dfd3" }} />
          <YAxis domain={[0, max]} ticks={Array.from({ length: max + 1 }, (_, i) => i)} tick={{ fontSize: 11, fill: "#5b6169" }} tickLine={false} axisLine={false} />
          <Tooltip
            formatter={(v) => [`${v} / ${max}`, "Score"]}
            contentStyle={{ borderRadius: 8, borderColor: "#e4dfd3", fontSize: 12 }}
          />
          <Line type="monotone" dataKey="score" stroke="#1e3a5f" strokeWidth={2.5} dot={{ r: 3, fill: "#1e3a5f" }} activeDot={{ r: 5, fill: "#b08d3c" }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
