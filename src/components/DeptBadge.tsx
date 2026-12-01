import { departmentOrThrow } from "@/lib/departments";
import type { DepartmentId } from "@/lib/types";

export function DeptMark({ id, size = "md" }: { id: DepartmentId; size?: "sm" | "md" | "lg" }) {
  const d = departmentOrThrow(id);
  const dims = size === "sm" ? "h-7 w-7 text-xs" : size === "lg" ? "h-12 w-12 text-lg" : "h-9 w-9 text-sm";
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-md font-serif font-semibold text-white ${dims}`}
      style={{ backgroundColor: d.accent }}
    >
      {d.monogram}
    </span>
  );
}

export function DeptLabel({ id }: { id: DepartmentId }) {
  const d = departmentOrThrow(id);
  return (
    <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: d.accent }}>
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: d.accent }} />
      {d.name}
    </span>
  );
}
