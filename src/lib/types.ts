export type DepartmentId =
  | "science"
  | "history"
  | "advanced-math"
  | "everyday-math"
  | "business-math"
  | "python";

export type Difficulty = 1 | 2 | 3; // 1 = foundation, 2 = challenging (default), 3 = advanced

export interface Department {
  id: DepartmentId;
  name: string;
  short: string;
  monogram: string;
  description: string;
  accent: string; // hex colour used for charts and accents
  tint: string; // tailwind classes for tinted surfaces
  text: string; // tailwind class for accent text
}

export type CalculatorId =
  | "lorentz"
  | "carnot"
  | "wave"
  | "photon"
  | "compound-interest"
  | "breakeven"
  | "emi"
  | "successive-percent"
  | "derivative";

export type DiagramId = "tangent" | "em-spectrum" | "breakeven" | "unit-circle-complex";

export type Activity =
  | { kind: "calculator"; id: CalculatorId; title: string; description: string }
  | { kind: "flashcards"; title: string; cards: { front: string; back: string }[] }
  | { kind: "timeline"; title: string; events: { year: number; label: string }[] }
  | { kind: "python"; title: string; description: string; starter: string }
  | {
      kind: "selfcheck";
      prompt: string;
      options: string[];
      answerIndex: number;
      explanation: string;
    };

export type Block =
  | { type: "text"; heading?: string; body: string[] }
  | { type: "formula"; label: string; expr: string; note?: string }
  | { type: "example"; title: string; problem: string; steps: string[]; answer: string }
  | { type: "facts"; title?: string; items: string[] }
  | { type: "activity"; activity: Activity }
  | { type: "diagram"; id: DiagramId; caption: string }
  | { type: "takeaways"; items: string[] }
  | { type: "code"; title?: string; code: string; output?: string };

export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
}

export interface StaticQuestion {
  kind: "static";
  id: string;
  difficulty: Difficulty;
  prompt: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanation: string;
  /** Python source shown with the question; its printed output must equal the correct option. */
  code?: string;
  /** Optional independent numeric check used by the content validation suite. */
  verify?: () => boolean;
}

export interface GeneratedQuestion {
  /** Stable key describing the generated parameters (used for no-repeat tracking). */
  key: string;
  prompt: string;
  correct: string;
  distractors: [string, string, string];
  explanation: string;
  /** Python source shown with the question; its printed output must equal `correct`. */
  code?: string;
}

export interface QuestionTemplate {
  kind: "generated";
  id: string;
  difficulty: Difficulty;
  generate(rng: Rng): GeneratedQuestion;
}

export type QuestionSource = StaticQuestion | QuestionTemplate;

export interface Lesson {
  id: string; // globally unique, e.g. "science-01"
  department: DepartmentId;
  chapter: string;
  title: string;
  summary: string;
  minutes: number;
  blocks: Block[];
  questions: QuestionSource[];
}

/** A concrete question shown to a student. Never contains the answer. */
export interface PublicQuestion {
  position: number;
  questionId: string;
  department: DepartmentId;
  lessonId: string;
  difficulty: Difficulty;
  prompt: string;
  options: string[];
  code?: string;
}

/** Server-only answer key for a session question. */
export interface QuestionKey {
  position: number;
  answerIndex: number;
  explanation: string;
}

export interface InstantiatedQuestion extends PublicQuestion, Omit<QuestionKey, "position"> {}
