import type { GradedAnswer } from "../questions";
import type { SessionSummary } from "../stats";
import type { InstantiatedQuestion, PublicQuestion } from "../types";

export type Role = "student" | "admin";

export interface Profile {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  emailReminders: boolean;
  createdAt: string;
}

export interface DailySession {
  id: string;
  studentId: string;
  lessonDate: string;
  lessonIds: string[];
  completedSections: number[];
  questions: PublicQuestion[];
  submittedAt: string | null;
  score: number | null;
  /** Only present after submission. */
  results: GradedAnswer[] | null;
}

export type NotificationChannel = "email";
export type NotificationStatus = "pending" | "sent" | "failed" | "skipped";

export interface NotificationRecord {
  studentId: string;
  lessonDate: string;
  channel: NotificationChannel;
  status: NotificationStatus;
  detail: string | null;
  sentAt: string | null;
}

export class AlreadySubmittedError extends Error {
  constructor() {
    super("This assessment has already been submitted.");
  }
}

export interface Store {
  getProfile(id: string): Promise<Profile | null>;
  ensureProfile(input: { id: string; email: string; displayName: string }): Promise<Profile>;
  updateProfile(id: string, patch: { displayName?: string; emailReminders?: boolean }): Promise<void>;

  getSession(studentId: string, date: string): Promise<DailySession | null>;
  /** Idempotent: if a session already exists for the date, it is returned unchanged. */
  createSession(
    studentId: string,
    date: string,
    lessonIds: string[],
    questions: InstantiatedQuestion[],
  ): Promise<DailySession>;
  completeSection(studentId: string, date: string, section: number): Promise<void>;
  /** Grades against the stored key. Throws AlreadySubmittedError on a second submission. */
  submit(studentId: string, date: string, selections: (number | null)[]): Promise<DailySession>;

  listSummaries(studentId: string): Promise<SessionSummary[]>;
  listSeenQuestionIds(studentId: string): Promise<Set<string>>;

  listReminderRecipients(): Promise<Profile[]>;
  /** Claims the (student, date, channel) slot. Returns false if it was already claimed. */
  claimNotification(studentId: string, date: string, channel: NotificationChannel): Promise<boolean>;
  finishNotification(
    studentId: string,
    date: string,
    channel: NotificationChannel,
    status: Exclude<NotificationStatus, "pending">,
    detail?: string,
  ): Promise<void>;
  listNotifications(studentId: string, limit: number): Promise<NotificationRecord[]>;
}
