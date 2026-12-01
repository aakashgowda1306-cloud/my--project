"use client";

import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function DepartmentAccuracy({ data }: { data: { name: string; accuracy: number; answered: number; color: string }[] }) {
  return (
    <div className="h-56" role="img" aria-label="Accuracy by department">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
          <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11, fill: "#5b6169" }} tickLine={false} axisLine={{ stroke: "#e4dfd3" }} />
          <YAxis type="category" dataKey="name" width={104} tick={{ fontSize: 11, fill: "#1f2328" }} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ fill: "#f7f5ef" }}
            formatter={(v, _n, p) => [`${v}% (${(p.payload as { answered: number }).answered} answered)`, "Accuracy"]}
            contentStyle={{ borderRadius: 8, borderColor: "#e4dfd3", fontSize: 12 }}
          />
          <Bar dataKey="accuracy" radius={[0, 4, 4, 0]} barSize={16}>
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} fillOpacity={d.answered ? 1 : 0.25} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
