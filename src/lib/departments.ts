import type { Department, DepartmentId } from "./types";

export const DEPARTMENTS: Department[] = [
  {
    id: "science",
    name: "Science & Technology",
    short: "Science",
    monogram: "St",
    description:
      "Physics, biology and modern technology — from relativity and thermodynamics to gene editing and semiconductors.",
    accent: "#1d4e89",
    tint: "bg-blue-50 border-blue-200",
    text: "text-blue-900",
  },
  {
    id: "history",
    name: "History & World Knowledge",
    short: "History",
    monogram: "Hw",
    description:
      "Civilisations, empires, revolutions and the institutions that shape today's world, with an Indian and global lens.",
    accent: "#8a2c2c",
    tint: "bg-rose-50 border-rose-200",
    text: "text-rose-900",
  },
  {
    id: "advanced-math",
    name: "Advanced Mathematics",
    short: "Adv. Maths",
    monogram: "Am",
    description:
      "Calculus, linear algebra, probability, complex numbers and series at senior-school to first-year university level.",
    accent: "#4b3b8f",
    tint: "bg-violet-50 border-violet-200",
    text: "text-violet-900",
  },
  {
    id: "everyday-math",
    name: "Everyday Mathematics",
    short: "Everyday Maths",
    monogram: "Em",
    description:
      "Percentages, ratios, speed, work, data and measurement — the quantitative reasoning used every day and in aptitude tests.",
    accent: "#1f6b4f",
    tint: "bg-emerald-50 border-emerald-200",
    text: "text-emerald-900",
  },
  {
    id: "business-math",
    name: "Business & Commerce Mathematics",
    short: "Business Maths",
    monogram: "Bc",
    description:
      "Interest, discounts, GST, break-even, loans and depreciation — the arithmetic of commerce and personal finance.",
    accent: "#9a6a12",
    tint: "bg-amber-50 border-amber-200",
    text: "text-amber-900",
  },
  {
    id: "python",
    name: "Programming in Python",
    short: "Python",
    monogram: "Py",
    description:
      "Writing and reading real Python: types, strings, lists, functions, dictionaries, recursion and algorithms — with code you can run in the lesson.",
    accent: "#0f6b74",
    tint: "bg-cyan-50 border-cyan-200",
    text: "text-cyan-900",
  },
];

export const DEPARTMENT_COUNT = DEPARTMENTS.length;

export const DEPARTMENT_IDS = DEPARTMENTS.map((d) => d.id);

export function getDepartment(id: string): Department | undefined {
  return DEPARTMENTS.find((d) => d.id === id);
}

export function departmentOrThrow(id: DepartmentId): Department {
  const d = getDepartment(id);
  if (!d) throw new Error(`Unknown department ${id}`);
  return d;
}
