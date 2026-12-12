import { NextResponse } from "next/server";

import { clientKey } from "@/lib/rate-limit";
import { limitFor } from "@/lib/rate-limits";
import { checkRateLimitShared } from "@/lib/rate-limit-db";
import { retentionStore } from "@/lib/retention-supabase";
import { runRetention } from "@/lib/retention";

/**
 * Retention cron. Purges expired drafts, leads, outbox rows and audit rows,
 * then processes open deletion requests. Protected by CRON_SECRET. The
 * schedule lives in vercel.json.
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

  const limit = await checkRateLimitShared(
    clientKey(request.headers, "cron-retention"),
    limitFor("cron"),
  );
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many runs" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const store = retentionStore();
  if (!store) {
    return NextResponse.json(
      { skipped: "Supabase is not configured" },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const report = await runRetention(store);
  return NextResponse.json(report, {
    headers: { "Cache-Control": "no-store" },
  });
}
