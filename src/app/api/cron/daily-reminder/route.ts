import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { dateInIST } from "@/lib/date";
import { reminderEmail, sendEmail } from "@/lib/email";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorised(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Triggered by Vercel Cron at 03:30 UTC = 09:00 Asia/Kolkata (see vercel.json).
 * Each (student, date) is claimed in the database first, so overlapping or retried runs never double-send.
 */
export async function GET(request: NextRequest) {
  if (!authorised(request)) return NextResponse.json({ error: "unauthorised" }, { status: 401 });

  const date = dateInIST();
  const store = getStore();
  const recipients = await store.listReminderRecipients();
  const tally = { date, recipients: recipients.length, sent: 0, skipped: 0, failed: 0, alreadyHandled: 0 };

  const BATCH = 10;
  for (let i = 0; i < recipients.length; i += BATCH) {
    await Promise.all(
      recipients.slice(i, i + BATCH).map(async (p) => {
        if (!(await store.claimNotification(p.id, date, "email"))) {
          tally.alreadyHandled++;
          return;
        }
        try {
          const result = await sendEmail(p.email, reminderEmail(p.displayName, date), `gk-reminder-${p.id}-${date}`);
          if (result.ok) {
            tally.sent++;
            await store.finishNotification(p.id, date, "email", "sent", result.id ? `id ${result.id}` : undefined);
          } else if (result.skipped) {
            tally.skipped++;
            await store.finishNotification(p.id, date, "email", "skipped", result.reason);
          } else {
            tally.failed++;
            await store.finishNotification(p.id, date, "email", "failed", result.reason);
          }
        } catch (e) {
          tally.failed++;
          console.error("reminder failed", { studentId: p.id, date, error: (e as Error).message });
          await store.finishNotification(p.id, date, "email", "failed", "Unexpected error while sending");
        }
      }),
    );
  }

  console.info("daily reminders", tally);
  return NextResponse.json(tally);
}
