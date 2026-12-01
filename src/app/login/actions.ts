"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { startDemoSession } from "@/lib/auth";
import { appUrl, isSupabaseMode } from "@/lib/env";
import { createUserClient } from "@/lib/supabase/server";

export type LoginState = { error?: string; message?: string };

const credentials = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

export async function signInAction(_prev: LoginState, form: FormData): Promise<LoginState> {
  if (!isSupabaseMode()) return { error: "Supabase is not configured." };
  const parsed = credentials.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createUserClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Incorrect email or password." };
  redirect(safeNext(form.get("next")));
}

export async function signUpAction(_prev: LoginState, form: FormData): Promise<LoginState> {
  if (!isSupabaseMode()) return { error: "Supabase is not configured." };
  const parsed = credentials
    .extend({ displayName: z.string().trim().min(1, "Enter your name.").max(80) })
    .safeParse({ email: form.get("email"), password: form.get("password"), displayName: form.get("displayName") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createUserClient();
  const origin = (await headers()).get("origin") ?? appUrl();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { display_name: parsed.data.displayName }, emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) return { error: error.message };
  if (!data.session) return { message: "Check your inbox to confirm your email address, then sign in." };
  redirect("/dashboard");
}

const demo = z.object({
  displayName: z.string().trim().min(1, "Enter your name.").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
});

export async function demoSignInAction(_prev: LoginState, form: FormData): Promise<LoginState> {
  if (isSupabaseMode()) return { error: "Demo sign-in is disabled when Supabase is configured." };
  const parsed = demo.safeParse({ displayName: form.get("displayName"), email: form.get("email") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await startDemoSession(parsed.data.email, parsed.data.displayName);
  redirect(safeNext(form.get("next")));
}

/** Only allow same-site relative redirects. */
function safeNext(value: FormDataEntryValue | null): string {
  const v = typeof value === "string" ? value : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : "/dashboard";
}
