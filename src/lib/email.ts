import "server-only";
import { lessonsForDate } from "./curriculum";
import { departmentOrThrow } from "./departments";
import { appUrl } from "./env";
import { formatLongDate } from "./date";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function reminderEmail(displayName: string, date: string) {
  const link = `${appUrl()}/lesson/${date}`;
  const lessons = lessonsForDate(date);
  const subject = `Your GK Academy lesson for ${formatLongDate(date)}`;
  const listText = lessons.map((l) => `• ${departmentOrThrow(l.department).short}: ${l.title}`).join("\n");
  const text = `Good morning ${displayName},\n\nToday's daily textbook is ready:\n${listText}\n\nOpen your lesson: ${link}\n\nRead the ${lessons.length} sections, then take the ${lessons.length}-question practice assessment.\n\n— GK Academy\nTo stop these emails, turn off reminders in Settings.`;
  const html = `<!doctype html><html><body style="margin:0;background:#f7f5ef;font-family:Georgia,serif;color:#1f2328">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #e4dfd3;border-radius:12px">
<tr><td style="padding:28px 32px;border-bottom:4px solid #1e3a5f">
<p style="margin:0;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#b08d3c">GK Academy · Daily Textbook</p>
<h1 style="margin:8px 0 0;font-size:22px">${esc(formatLongDate(date))}</h1></td></tr>
<tr><td style="padding:24px 32px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6">
<p>Good morning ${esc(displayName)},</p><p>Today's ${lessons.length} sections:</p>
<ul style="padding-left:18px">${lessons.map((l) => `<li><strong>${esc(departmentOrThrow(l.department).short)}:</strong> ${esc(l.title)}</li>`).join("")}</ul>
<p style="margin:28px 0"><a href="${esc(link)}" style="background:#1e3a5f;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Open today's lesson</a></p>
<p style="color:#5b6169;font-size:13px">Finish with the ${lessons.length}-question practice assessment — answers and explanations are revealed after you submit.</p>
</td></tr><tr><td style="padding:16px 32px;font-family:Arial,sans-serif;font-size:12px;color:#8a8f96">You can turn off reminders in Settings.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}

export type SendResult = { ok: true; id: string } | { ok: false; skipped: boolean; reason: string };

/** Sends via Resend's HTTP API. Uses an idempotency key so a retried cron run never double-sends. */
export async function sendEmail(to: string, msg: { subject: string; text: string; html: string }, idempotencyKey: string): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return { ok: false, skipped: true, reason: "Email provider not configured" };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
    body: JSON.stringify({ from, to: [to], subject: msg.subject, text: msg.text, html: msg.html }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return { ok: false, skipped: false, reason: `Provider responded ${res.status}` };
  const body = (await res.json().catch(() => ({}))) as { id?: string };
  return { ok: true, id: body.id ?? "" };
}
