import { NextResponse, type NextRequest } from "next/server";
import { dateInIST } from "@/lib/date";

export const dynamic = "force-dynamic";

/** Stable link for reminders: always resolves to the current day's lesson (Asia/Kolkata). */
export function GET(request: NextRequest) {
  return NextResponse.redirect(new URL(`/lesson/${dateInIST()}`, request.url));
}
