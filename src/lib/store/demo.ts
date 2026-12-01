import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { grade, splitKeys } from "../questions";
import type { InstantiatedQuestion, QuestionKey } from "../types";
import type { SessionSummary } from "../stats";
import {
  AlreadySubmittedError,
  type DailySession,
  type NotificationChannel,
  type NotificationRecord,
  type Profile,
  type Store,
} from "./types";

/**
 * Single-process JSON-file store for local demos and development without Supabase.
 * Not for production: it has no multi-instance locking and lives on local disk.
 */
interface DemoData {
  profiles: Profile[];
  sessions: (Omit<DailySession, "results"> & { keys: QuestionKey[]; results: DailySession["results"]; answersMeta: InstantiatedQuestion[] })[];
  notifications: NotificationRecord[];
}

const FILE = path.join(process.cwd(), ".data", "demo-store.json");
let queue: Promise<unknown> = Promise.resolve();

async function load(): Promise<DemoData> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as DemoData;
  } catch {
    return { profiles: [], sessions: [], notifications: [] };
  }
}

async function save(data: DemoData) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 1));
  await fs.rename(tmp, FILE);
}

/** Serialises read-modify-write cycles within this process. */
function tx<T>(fn: (data: DemoData) => T | Promise<T>, write = true): Promise<T> {
  const run = queue.then(async () => {
    const data = await load();
    const result = await fn(data);
    if (write) await save(data);
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

function publicView(s: DemoData["sessions"][number]): DailySession {
  const view: Partial<DemoData["sessions"][number]> = structuredClone(s);
  delete view.keys;
  delete view.answersMeta;
  return view as DailySession;
}

export const demoStore: Store = {
  getProfile: (id) => tx((d) => d.profiles.find((p) => p.id === id) ?? null, false),

  ensureProfile: (input) =>
    tx((d) => {
      const existing = d.profiles.find((p) => p.id === input.id);
      if (existing) return existing;
      const profile: Profile = {
        ...input,
        role: d.profiles.length === 0 ? "admin" : "student",
        emailReminders: true,
        createdAt: new Date().toISOString(),
      };
      d.profiles.push(profile);
      return profile;
    }),

  updateProfile: (id, patch) =>
    tx((d) => {
      const p = d.profiles.find((x) => x.id === id);
      if (!p) throw new Error("Profile not found");
      if (patch.displayName !== undefined) p.displayName = patch.displayName;
      if (patch.emailReminders !== undefined) p.emailReminders = patch.emailReminders;
    }),

  getSession: (studentId, date) =>
    tx((d) => {
      const s = d.sessions.find((x) => x.studentId === studentId && x.lessonDate === date);
      return s ? publicView(s) : null;
    }, false),

  createSession: (studentId, date, lessonIds, questions) =>
    tx((d) => {
      const existing = d.sessions.find((x) => x.studentId === studentId && x.lessonDate === date);
      if (existing) return publicView(existing);
      const seen = new Set(d.sessions.filter((x) => x.studentId === studentId).flatMap((x) => x.questions.map((q) => q.questionId)));
      if (questions.some((q) => seen.has(q.questionId))) throw new Error("Refusing to repeat a question");
      const { publicQuestions, keys } = splitKeys(questions);
      const row = {
        id: randomUUID(),
        studentId,
        lessonDate: date,
        lessonIds,
        completedSections: [],
        questions: publicQuestions,
        submittedAt: null,
        score: null,
        results: null,
        keys,
        answersMeta: questions,
      };
      d.sessions.push(row);
      return publicView(row);
    }),

  completeSection: (studentId, date, section) =>
    tx((d) => {
      const s = d.sessions.find((x) => x.studentId === studentId && x.lessonDate === date);
      if (!s) throw new Error("Session not found");
      if (!s.completedSections.includes(section)) s.completedSections = [...s.completedSections, section].sort();
    }),

  submit: (studentId, date, selections) =>
    tx((d) => {
      const s = d.sessions.find((x) => x.studentId === studentId && x.lessonDate === date);
      if (!s) throw new Error("Session not found");
      if (s.submittedAt) throw new AlreadySubmittedError();
      const { score, answers } = grade(s.keys, selections);
      s.submittedAt = new Date().toISOString();
      s.score = score;
      s.results = answers;
      return publicView(s);
    }),

  listSummaries: (studentId) =>
    tx(
      (d) =>
        d.sessions
          .filter((s) => s.studentId === studentId)
          .map(
            (s): SessionSummary => ({
              lessonDate: s.lessonDate,
              lessonIds: s.lessonIds,
              completedSections: s.completedSections,
              submittedAt: s.submittedAt,
              score: s.score,
              answers: (s.results ?? []).map((r) => ({
                department: s.questions[r.position].department,
                difficulty: s.questions[r.position].difficulty,
                isCorrect: r.isCorrect,
              })),
            }),
          )
          .sort((a, b) => b.lessonDate.localeCompare(a.lessonDate)),
      false,
    ),

  listSeenQuestionIds: (studentId) =>
    tx(
      (d) => new Set(d.sessions.filter((s) => s.studentId === studentId).flatMap((s) => s.questions.map((q) => q.questionId))),
      false,
    ),

  listReminderRecipients: () => tx((d) => d.profiles.filter((p) => p.emailReminders), false),

  claimNotification: (studentId, date, channel: NotificationChannel) =>
    tx((d) => {
      if (d.notifications.some((n) => n.studentId === studentId && n.lessonDate === date && n.channel === channel)) return false;
      d.notifications.push({ studentId, lessonDate: date, channel, status: "pending", detail: null, sentAt: null });
      return true;
    }),

  finishNotification: (studentId, date, channel, status, detail) =>
    tx((d) => {
      const n = d.notifications.find((x) => x.studentId === studentId && x.lessonDate === date && x.channel === channel);
      if (!n) return;
      n.status = status;
      n.detail = detail ?? null;
      n.sentAt = status === "sent" ? new Date().toISOString() : null;
    }),

  listNotifications: (studentId, limit) =>
    tx(
      (d) =>
        d.notifications
          .filter((n) => n.studentId === studentId)
          .sort((a, b) => b.lessonDate.localeCompare(a.lessonDate))
          .slice(0, limit),
      false,
    ),
};
