import "server-only";

import { supabaseSecretKey } from "@/lib/env";
import { checkRateLimit, type RateLimitOptions, type RateLimitResult } from "@/lib/rate-limit";

/**
 * Shared rate limiter. When Supabase is configured the counter lives in
 * Postgres through the consume_rate_limit function, so every server instance
 * sees the same window. Without Supabase the in memory limiter is used.
 *
 * Fails closed when the database cannot be reached: a short retry is safer
 * than an unlimited window on login and uploads.
 */
export async function checkRateLimitShared(
  key: string,
  options: RateLimitOptions = {},
): Promise<RateLimitResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = supabaseSecretKey();
  if (!url || !secret) return checkRateLimit(key, options);

  const limit = options.limit ?? Number(process.env.RATE_LIMIT_MAX_REQUESTS ?? 20);
  const windowSeconds =
    options.windowMs ?? Number(process.env.RATE_LIMIT_WINDOW_SECONDS ?? 60) * 1000;
  const window = Math.max(1, Math.round(windowSeconds / 1000));

  try {
    const response = await fetch(`${url}/rest/v1/rpc/consume_rate_limit`, {
      method: "POST",
      headers: {
        apikey: secret,
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_key: key,
        p_window_seconds: window,
        p_limit: limit,
      }),
      cache: "no-store",
    });
    if (!response.ok) {
      return { ok: false, remaining: 0, retryAfterSeconds: 30 };
    }
    const payload = (await response.json()) as
      | { allowed: boolean; remaining: number; retry_after: number }[]
      | { allowed: boolean; remaining: number; retry_after: number };
    const row = Array.isArray(payload) ? payload[0] : payload;
    if (!row) return { ok: false, remaining: 0, retryAfterSeconds: 30 };
    return {
      ok: row.allowed,
      remaining: row.remaining,
      retryAfterSeconds: row.retry_after,
    };
  } catch {
    return { ok: false, remaining: 0, retryAfterSeconds: 30 };
  }
}
