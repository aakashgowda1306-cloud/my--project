import "server-only";
import { buildDailyQuestions } from "./curriculum";
import { levelsFrom } from "./stats";
import { getStore, type DailySession } from "./store";

/** Returns the student's session for a date, creating it (with one never-seen question per department) on first open. */
export async function getOrCreateSession(studentId: string, date: string): Promise<DailySession> {
  const store = getStore();
  const existing = await store.getSession(studentId, date);
  if (existing) return existing;
  const [seen, summaries] = await Promise.all([store.listSeenQuestionIds(studentId), store.listSummaries(studentId)]);
  const { lessons, questions } = buildDailyQuestions({ studentId, date, seen, levels: levelsFrom(summaries) });
  return store.createSession(
    studentId,
    date,
    lessons.map((l) => l.id),
    questions,
  );
}
