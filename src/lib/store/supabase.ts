import "server-only";
import { adminClient } from "../supabase/server";
import type { SessionSummary } from "../stats";
import type { DepartmentId, Difficulty, PublicQuestion } from "../types";
import { AlreadySubmittedError, type DailySession, type Profile, type Store } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */

function check<T>(res: { data: T; error: { message: string; code?: string } | null }): T {
  if (res.error) throw new Error(`Database error: ${res.error.message}`);
  return res.data;
}

function toProfile(row: any): Profile {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    emailReminders: row.email_reminders,
    createdAt: row.created_at,
  };
}

const SESSION_SELECT =
  "id, student_id, lesson_date, lesson_ids, completed_sections, submitted_at, score, " +
  "session_questions(position, question_id, department_id, lesson_id, difficulty, prompt, code, options), " +
  "attempt_answers(position, selected_index, answer_index, is_correct, explanation)";

function toSession(row: any): DailySession {
  const questions: PublicQuestion[] = [...(row.session_questions ?? [])]
    .sort((a: any, b: any) => a.position - b.position)
    .map((q: any) => ({
      position: q.position,
      questionId: q.question_id,
      department: q.department_id as DepartmentId,
      lessonId: q.lesson_id,
      difficulty: q.difficulty as Difficulty,
      prompt: q.prompt,
      ...(q.code ? { code: q.code } : {}),
      options: q.options,
    }));
  const answers = [...(row.attempt_answers ?? [])].sort((a: any, b: any) => a.position - b.position);
  return {
    id: row.id,
    studentId: row.student_id,
    lessonDate: row.lesson_date,
    lessonIds: row.lesson_ids,
    completedSections: row.completed_sections ?? [],
    questions,
    submittedAt: row.submitted_at,
    score: row.score,
    results: row.submitted_at
      ? answers.map((a: any) => ({
          position: a.position,
          selectedIndex: a.selected_index,
          answerIndex: a.answer_index,
          isCorrect: a.is_correct,
          explanation: a.explanation,
        }))
      : null,
  };
}

async function fetchSession(studentId: string, date: string): Promise<DailySession | null> {
  const row = check(
    await adminClient()
      .from("daily_sessions")
      .select(SESSION_SELECT)
      .eq("student_id", studentId)
      .eq("lesson_date", date)
      .maybeSingle(),
  );
  return row ? toSession(row) : null;
}

export const supabaseStore: Store = {
  async getProfile(id) {
    const row = check(await adminClient().from("profiles").select("*").eq("id", id).maybeSingle());
    return row ? toProfile(row) : null;
  },

  async ensureProfile({ id, email, displayName }) {
    // Normally created by the on_auth_user_created trigger; this is a safety net.
    const db = adminClient() as any;
    check(
      await db
        .from("profiles")
        .upsert({ id, email, display_name: displayName.slice(0, 80) || "Student" }, { onConflict: "id", ignoreDuplicates: true }),
    );
    const row = check(await db.from("profiles").select("*").eq("id", id).single());
    return toProfile(row);
  },

  async updateProfile(id, patch) {
    const update: Record<string, unknown> = {};
    if (patch.displayName !== undefined) update.display_name = patch.displayName;
    if (patch.emailReminders !== undefined) update.email_reminders = patch.emailReminders;
    check(await (adminClient() as any).from("profiles").update(update).eq("id", id));
  },

  getSession: fetchSession,

  async createSession(studentId, date, lessonIds, questions) {
    check(
      await (adminClient() as any).rpc("create_daily_session", {
        p_student_id: studentId,
        p_lesson_date: date,
        p_lesson_ids: lessonIds,
        p_questions: questions,
      }),
    );
    const session = await fetchSession(studentId, date);
    if (!session) throw new Error("Session was not created");
    return session;
  },

  async completeSection(studentId, date, section) {
    const session = await fetchSession(studentId, date);
    if (!session) throw new Error("Session not found");
    if (session.completedSections.includes(section)) return;
    const next = [...session.completedSections, section].sort();
    check(
      await (adminClient() as any)
        .from("daily_sessions")
        .update({ completed_sections: next })
        .eq("id", session.id),
    );
  },

  async submit(studentId, date, selections) {
    const res = await (adminClient() as any).rpc("submit_attempt", {
      p_student_id: studentId,
      p_lesson_date: date,
      p_selections: selections.map((s) => (s === null ? null : s)),
    });
    if (res.error) {
      if (res.error.message?.includes("already submitted")) throw new AlreadySubmittedError();
      throw new Error(`Database error: ${res.error.message}`);
    }
    const session = await fetchSession(studentId, date);
    if (!session) throw new Error("Session not found");
    return session;
  },

  async listSummaries(studentId) {
    const rows = check(
      await adminClient()
        .from("daily_sessions")
        .select(
          "lesson_date, lesson_ids, completed_sections, submitted_at, score, " +
            "session_questions(position, department_id, difficulty), attempt_answers(position, is_correct)",
        )
        .eq("student_id", studentId)
        .order("lesson_date", { ascending: false })
        .limit(400),
    ) as any[];
    return rows.map((r): SessionSummary => {
      const qs = new Map<number, any>((r.session_questions ?? []).map((q: any) => [q.position, q]));
      return {
        lessonDate: r.lesson_date,
        lessonIds: r.lesson_ids,
        completedSections: r.completed_sections ?? [],
        submittedAt: r.submitted_at,
        score: r.score,
        answers: (r.attempt_answers ?? []).map((a: any) => ({
          department: qs.get(a.position)?.department_id,
          difficulty: qs.get(a.position)?.difficulty,
          isCorrect: a.is_correct,
        })),
      };
    });
  },

  async listSeenQuestionIds(studentId) {
    const ids = new Set<string>();
    const pageSize = 1000;
    for (let from = 0; ; from += pageSize) {
      const rows = check(
        await adminClient()
          .from("session_questions")
          .select("question_id")
          .eq("student_id", studentId)
          .order("question_id")
          .range(from, from + pageSize - 1),
      ) as any[];
      for (const r of rows) ids.add(r.question_id);
      if (rows.length < pageSize) break;
    }
    return ids;
  },

  async listReminderRecipients() {
    const out: Profile[] = [];
    const pageSize = 1000;
    for (let from = 0; ; from += pageSize) {
      const rows = check(
        await adminClient()
          .from("profiles")
          .select("*")
          .eq("email_reminders", true)
          .order("id")
          .range(from, from + pageSize - 1),
      ) as any[];
      out.push(...rows.map(toProfile));
      if (rows.length < pageSize) break;
    }
    return out;
  },

  async claimNotification(studentId, date, channel) {
    const res = await (adminClient() as any)
      .from("notifications")
      .insert({ student_id: studentId, lesson_date: date, channel, status: "pending" });
    if (!res.error) return true;
    if (res.error.code === "23505") return false; // unique violation: already claimed
    throw new Error(`Database error: ${res.error.message}`);
  },

  async finishNotification(studentId, date, channel, status, detail) {
    check(
      await (adminClient() as any)
        .from("notifications")
        .update({ status, detail: detail ?? null, sent_at: status === "sent" ? new Date().toISOString() : null })
        .eq("student_id", studentId)
        .eq("lesson_date", date)
        .eq("channel", channel),
    );
  },

  async listNotifications(studentId, limit) {
    const rows = check(
      await adminClient()
        .from("notifications")
        .select("student_id, lesson_date, channel, status, detail, sent_at")
        .eq("student_id", studentId)
        .order("lesson_date", { ascending: false })
        .limit(limit),
    ) as any[];
    return rows.map((r) => ({
      studentId: r.student_id,
      lessonDate: r.lesson_date,
      channel: r.channel,
      status: r.status,
      detail: r.detail,
      sentAt: r.sent_at,
    }));
  },
};
