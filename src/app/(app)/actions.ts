"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { endSession, requireUser } from "@/lib/auth";
import { isOpenLessonDate } from "@/lib/date";
import { DEPARTMENT_COUNT } from "@/lib/departments";
import { getStore, AlreadySubmittedError } from "@/lib/store";

const dateSchema = z.string().refine((d) => isOpenLessonDate(d), "This lesson is not open.");

export async function completeSectionAction(date: string, section: number) {
  const user = await requireUser();
  const parsedDate = dateSchema.parse(date);
  const parsedSection = z.number().int().min(0).max(DEPARTMENT_COUNT - 1).parse(section);
  await getStore().completeSection(user.id, parsedDate, parsedSection);
  revalidatePath(`/lesson/${parsedDate}`);
  revalidatePath("/dashboard");
}

export type SubmitState = { error?: string };

export async function submitPracticeAction(_prev: SubmitState, form: FormData): Promise<SubmitState> {
  const user = await requireUser();
  const date = dateSchema.safeParse(form.get("date"));
  if (!date.success) return { error: "This assessment is no longer open." };

  const selections = Array.from({ length: DEPARTMENT_COUNT }, (_, i) => {
    const raw = form.get(`q${i}`);
    const n = raw === null ? NaN : Number(raw);
    return Number.isInteger(n) && n >= 0 && n <= 3 ? n : null;
  });

  try {
    const store = getStore();
    const session = await store.getSession(user.id, date.data);
    if (!session) return { error: "Open the lesson before attempting the assessment." };
    await store.submit(user.id, date.data, selections);
  } catch (e) {
    if (!(e instanceof AlreadySubmittedError)) {
      console.error("submit failed", { userId: user.id, date: date.data, error: (e as Error).message });
      return { error: "We couldn't save your answers. Please try again." };
    }
    // Already submitted (e.g. double click): fall through and show the saved results.
  }
  revalidatePath("/dashboard");
  revalidatePath("/history");
  redirect(`/lesson/${date.data}/practice#results`);
}

const settingsSchema = z.object({
  displayName: z.string().trim().min(1, "Please enter a name.").max(80),
  emailReminders: z.boolean(),
});

export type SettingsState = { error?: string; ok?: boolean };

export async function updateSettingsAction(_prev: SettingsState, form: FormData): Promise<SettingsState> {
  const user = await requireUser();
  const parsed = settingsSchema.safeParse({
    displayName: form.get("displayName"),
    emailReminders: form.get("emailReminders") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid settings." };
  await getStore().updateProfile(user.id, parsed.data);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function signOutAction() {
  await endSession();
  redirect("/login");
}
