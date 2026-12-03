import { NextResponse } from "next/server";
import { clientKey } from "@/lib/rate-limit";
import { limitFor } from "@/lib/rate-limits";
import { checkRateLimitShared } from "@/lib/rate-limit-db";
import { runReminders } from "@/lib/reminders";

/**
 * Reminder cron. Protect with CRON_SECRET: send it as a bearer token or as
 * the secret query parameter. Nothing runs without it.
 */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  }

  const header = request.headers.get("authorization");
  const url = new URL(request.url);
  const provided = header?.replace(/^Bearer\s+/i, "") ?? url.searchParams.get("secret");

  if (provided !== secret) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  const limit = await checkRateLimitShared(clientKey(request.headers, "cron"), limitFor("cron"));
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many runs" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const sent = await runReminders();
  return NextResponse.json({ sent }, { headers: { "Cache-Control": "no-store" } });
}
