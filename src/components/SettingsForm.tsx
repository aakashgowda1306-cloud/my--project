"use client";

import { useActionState } from "react";
import { updateSettingsAction, type SettingsState } from "@/app/(app)/actions";

export function SettingsForm({ displayName, emailReminders }: { displayName: string; emailReminders: boolean }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(updateSettingsAction, {});
  return (
    <form action={action} className="space-y-5">
      <div>
        <label htmlFor="displayName" className="block text-sm font-medium">Display name</label>
        <input id="displayName" name="displayName" defaultValue={displayName} maxLength={80} required className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2" />
      </div>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="emailReminders" defaultChecked={emailReminders} className="mt-1 h-4 w-4 accent-[#1e3a5f]" />
        <span>
          <span className="block text-sm font-medium">Daily email reminder at 09:00 IST</span>
          <span className="block text-sm text-muted">A short email with a direct link to that day&apos;s lesson.</span>
        </span>
      </label>
      <div className="flex items-center gap-3">
        <button className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save settings"}</button>
        {state.ok && <span role="status" className="text-sm text-good">Saved.</span>}
        {state.error && <span role="alert" className="text-sm text-bad">{state.error}</span>}
      </div>
    </form>
  );
}
