/**
 * One place that lists the limit for every state changing endpoint.
 * Each entry is a bucket name used by clientKey and the shared limiter, so a
 * route can never quietly run without a limit.
 */

export interface RateLimitRule {
  limit: number;
  windowMs: number;
}

export const RATE_LIMITS = {
  "magic-link": { limit: 5, windowMs: 60_000 },
  "preview-sign-in": { limit: 5, windowMs: 60_000 },
  upload: { limit: 12, windowMs: 60_000 },
  enquiry: { limit: 8, windowMs: 60_000 },
  "website-lead": { limit: 6, windowMs: 60_000 },
  "onboarding-save": { limit: 20, windowMs: 60_000 },
  "checkout-step": { limit: 20, windowMs: 60_000 },
  "checkout-pay": { limit: 5, windowMs: 60_000 },
  cron: { limit: 10, windowMs: 60_000 },
} as const satisfies Record<string, RateLimitRule>;

export type RateLimitKey = keyof typeof RATE_LIMITS;

export function limitFor(key: RateLimitKey): RateLimitRule {
  return RATE_LIMITS[key];
}
