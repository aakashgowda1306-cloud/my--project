import { CopyText } from "@/components/CopyText";
import { SettingsForm } from "@/components/SettingsForm";
import { requireUser } from "@/lib/auth";
import { appUrl, isSupabaseMode } from "@/lib/env";
import { getStore } from "@/lib/store";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const notifications = await getStore().listNotifications(user.id, 10);
  const emailConfigured = Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
  const todayLink = `${appUrl()}/today`;
  const chatgptPrompt = `Every day at 9:00 AM (Asia/Kolkata), remind me to complete today's GK Academy lesson and practice assessment. Include this link: ${todayLink}`;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-gold">Settings</p>
        <h1 className="mt-1 text-3xl font-semibold">Profile &amp; daily delivery</h1>
      </div>

      <section className="card p-6">
        <h2 className="text-lg font-semibold">Profile</h2>
        <p className="mt-1 text-sm text-muted">Signed in as {user.email}{user.role === "admin" ? " · administrator" : ""}</p>
        <div className="mt-4">
          <SettingsForm displayName={user.displayName} emailReminders={user.emailReminders} />
        </div>
        {!emailConfigured && (
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            Email sending is not configured on this server yet (RESEND_API_KEY and EMAIL_FROM). Reminders will be recorded as skipped until it is.
          </p>
        )}
        {!isSupabaseMode() && (
          <p className="mt-2 text-xs text-muted">Demo mode: the 09:00 scheduler runs only on a deployed instance.</p>
        )}
      </section>

      <section className="card p-6">
        <h2 className="text-lg font-semibold">ChatGPT reminder</h2>
        <p className="mt-1 text-sm text-muted">
          ChatGPT reminders are created inside ChatGPT itself, using its scheduled tasks feature — GK Academy cannot push messages into your ChatGPT account. Paste this prompt into ChatGPT once to set it up:
        </p>
        <div className="mt-3">
          <CopyText text={chatgptPrompt} />
        </div>
        <p className="mt-2 text-xs text-muted">The /today link always opens the current day&apos;s lesson.</p>
      </section>

      <section className="card p-6">
        <h2 className="text-lg font-semibold">Recent email deliveries</h2>
        {notifications.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No reminders have been sent yet.</p>
        ) : (
          <table className="mt-3 w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-muted">
              <tr><th className="py-2">Lesson date</th><th>Status</th><th>Detail</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {notifications.map((n) => (
                <tr key={`${n.lessonDate}-${n.channel}`}>
                  <td className="py-2">{n.lessonDate}</td>
                  <td className={n.status === "sent" ? "text-good" : n.status === "failed" ? "text-bad" : "text-muted"}>{n.status}</td>
                  <td className="text-muted">{n.detail ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
