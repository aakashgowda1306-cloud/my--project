import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { isSupabaseMode } from "./env";
import { createUserClient } from "./supabase/server";
import { getStore, type Profile } from "./store";

const DEMO_COOKIE = "gk_demo_session";

async function demoSecret(): Promise<string> {
  if (process.env.DEMO_SESSION_SECRET) return process.env.DEMO_SESSION_SECRET;
  const file = path.join(process.cwd(), ".data", "demo-secret");
  try {
    return (await fs.readFile(file, "utf8")).trim();
  } catch {
    const secret = randomBytes(32).toString("hex");
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, secret, { mode: 0o600 });
    return secret;
  }
}

function sign(value: string, secret: string) {
  return createHmac("sha256", secret).update(value).digest("hex");
}

async function readDemoUserId(): Promise<string | null> {
  const raw = (await cookies()).get(DEMO_COOKIE)?.value;
  if (!raw) return null;
  const [id, mac] = raw.split(".");
  if (!id || !mac) return null;
  const expected = Buffer.from(sign(id, await demoSecret()));
  const given = Buffer.from(mac);
  return expected.length === given.length && timingSafeEqual(expected, given) ? id : null;
}

export async function startDemoSession(email: string, displayName: string): Promise<void> {
  const id = `demo-${createHash("sha256").update(email.toLowerCase()).digest("hex").slice(0, 20)}`;
  await getStore().ensureProfile({ id, email, displayName });
  (await cookies()).set(DEMO_COOKIE, `${id}.${sign(id, await demoSecret())}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function endSession(): Promise<void> {
  if (isSupabaseMode()) {
    await (await createUserClient()).auth.signOut();
  } else {
    (await cookies()).delete(DEMO_COOKIE);
  }
}

/** The signed-in student's profile, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<Profile | null> => {
  const store = getStore();
  if (isSupabaseMode()) {
    const supabase = await createUserClient();
    const { data, error } = await supabase.auth.getUser(); // verifies the JWT with Supabase Auth
    if (error || !data.user) return null;
    const meta = data.user.user_metadata as { display_name?: string } | undefined;
    return (
      (await store.getProfile(data.user.id)) ??
      (await store.ensureProfile({
        id: data.user.id,
        email: data.user.email ?? "",
        displayName: meta?.display_name || (data.user.email ?? "Student").split("@")[0],
      }))
    );
  }
  const id = await readDemoUserId();
  return id ? store.getProfile(id) : null;
});

export async function requireUser(): Promise<Profile> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
