"use client";

import { useActionState, useState } from "react";
import { demoSignInAction, signInAction, signUpAction, type LoginState } from "@/app/login/actions";

const input = "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 focus:border-navy";

function Feedback({ state }: { state: LoginState }) {
  if (state.error) return <p role="alert" className="text-sm text-bad">{state.error}</p>;
  if (state.message) return <p role="status" className="text-sm text-good">{state.message}</p>;
  return null;
}

export function SupabaseLogin({ next }: { next: string }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [inState, inAction, inPending] = useActionState<LoginState, FormData>(signInAction, {});
  const [upState, upAction, upPending] = useActionState<LoginState, FormData>(signUpAction, {});
  const signingUp = mode === "up";
  return (
    <div>
      <div className="mb-5 grid grid-cols-2 rounded-lg bg-paper p-1 text-sm font-medium" role="tablist">
        {(["in", "up"] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} type="button" onClick={() => setMode(m)} className={`rounded-md py-2 ${mode === m ? "bg-white shadow-sm" : "text-muted"}`}>
            {m === "in" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>
      <form action={signingUp ? upAction : inAction} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        {signingUp && (
          <label className="block text-sm font-medium">
            Full name
            <input name="displayName" required maxLength={80} autoComplete="name" className={input} />
          </label>
        )}
        <label className="block text-sm font-medium">
          Email
          <input name="email" type="email" required autoComplete="email" className={input} />
        </label>
        <label className="block text-sm font-medium">
          Password
          <input name="password" type="password" required minLength={8} autoComplete={signingUp ? "new-password" : "current-password"} className={input} />
        </label>
        <button className="btn btn-primary w-full" disabled={inPending || upPending}>
          {signingUp ? (upPending ? "Creating account…" : "Create account") : inPending ? "Signing in…" : "Sign in"}
        </button>
        <Feedback state={signingUp ? upState : inState} />
      </form>
    </div>
  );
}

export function DemoLogin({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(demoSignInAction, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
        Demo mode: Supabase is not configured, so accounts are stored locally on this server without passwords.
      </p>
      <label className="block text-sm font-medium">
        Full name
        <input name="displayName" required maxLength={80} autoComplete="name" className={input} />
      </label>
      <label className="block text-sm font-medium">
        Email
        <input name="email" type="email" required autoComplete="email" className={input} />
      </label>
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Signing in…" : "Enter GK Academy"}</button>
      <Feedback state={state} />
    </form>
  );
}
