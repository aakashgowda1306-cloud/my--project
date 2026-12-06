import type { InstantiatedQuestion } from "@/lib/types";
import type { GradedAnswer } from "@/lib/questions";

export interface Session {
  date: string;
  lessonIds: string[];
  questions: InstantiatedQuestion[];
  completedSections: number[];
  submittedAt: string | null;
  score: number | null;
  results: GradedAnswer[] | null;
}

export interface Profile {
  displayName: string;
}

export interface Backend {
  mode: "account" | "browser";
  loadAll(): Promise<{ profile: Profile | null; sessions: Session[] }>;
  saveSession(s: Session): Promise<void>;
  saveProfile(p: Profile): Promise<void>;
  clearAll(ids: string[]): Promise<void>;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Claude = { use(name: string): Promise<any> };

const LS_KEY = "gk-academy-v1";

export function browserBackend(): Backend {
  const read = () => {
    try {
      return JSON.parse(localStorage.getItem(LS_KEY) ?? "null") ?? { profile: null, sessions: {} };
    } catch {
      return { profile: null, sessions: {} };
    }
  };
  const write = (v: unknown) => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(v));
    } catch {
      /* storage unavailable: progress lasts for this visit only */
    }
  };
  return {
    mode: "browser",
    async loadAll() {
      const v = read();
      return { profile: v.profile, sessions: Object.values(v.sessions) as Session[] };
    },
    async saveSession(s) {
      const v = read();
      v.sessions[s.date] = s;
      write(v);
    },
    async saveProfile(p) {
      const v = read();
      v.profile = p;
      write(v);
    },
    async clearAll() {
      write({ profile: read().profile, sessions: {} });
    },
  };
}

/** Each viewer's own private subtree: data/users/<id>/profile and data/users/<id>/s-YYYY-MM-DD. */
function accountBackend(db: any, uid: string): Backend {
  const col = db.collection(`data/users/${uid}`);
  const chains = new Map<string, Promise<void>>();
  // One write at a time per document.
  const queued = (id: string, body: Record<string, unknown>) => {
    const prev = chains.get(id) ?? Promise.resolve();
    const next = prev.catch(() => undefined).then(() => col.doc(id).set(body));
    chains.set(id, next);
    return next;
  };
  return {
    mode: "account",
    async loadAll() {
      const snap = await col.get();
      let profile: Profile | null = null;
      const sessions: Session[] = [];
      for (const d of snap.docs) {
        const data = d.data();
        if (!data) continue;
        if (d.id === "profile") profile = { displayName: String(data.displayName ?? "") };
        else if (d.id.startsWith("s-")) sessions.push(structuredClone(data) as unknown as Session);
      }
      return { profile, sessions };
    },
    saveSession: (s) => queued(`s-${s.date}`, s as unknown as Record<string, unknown>),
    saveProfile: (p) => queued("profile", { ...p }),
    async clearAll(dates) {
      for (const d of dates) await col.doc(`s-${d}`).delete();
    },
  };
}

/** Uses the viewer's private account storage when available, else this browser's storage. */
export async function connect(): Promise<{ backend: Backend; accountName: string }> {
  const claude = (globalThis as unknown as { claude?: Claude }).claude;
  if (!claude?.use) return { backend: browserBackend(), accountName: "" };
  try {
    const [db, user] = await Promise.all([claude.use("db"), claude.use("user")]);
    const uid = user ? await user.id() : null;
    let accountName = "";
    try {
      accountName = (user && (await user.me())?.name) || "";
    } catch {
      /* name is optional */
    }
    if (db && uid) {
      const backend = accountBackend(db, uid);
      try {
        await backend.loadAll(); // probe that this viewer can read their own space
        return { backend, accountName };
      } catch {
        /* fall through */
      }
    }
    return { backend: browserBackend(), accountName };
  } catch {
    return { backend: browserBackend(), accountName: "" };
  }
}
