import { beforeEach, describe, expect, it } from "vitest";

import { RATE_LIMITS, limitFor } from "./rate-limits";
import { checkRateLimit, resetRateLimits } from "./rate-limit";

beforeEach(() => {
  resetRateLimits();
});

describe("rate limit registry", () => {
  it("covers every state changing endpoint", () => {
    expect(Object.keys(RATE_LIMITS).sort()).toEqual([
      "checkout-pay",
      "checkout-step",
      "cron",
      "enquiry",
      "magic-link",
      "onboarding-save",
      "preview-sign-in",
      "upload",
      "website-lead",
    ]);
  });

  it("gives every endpoint a positive limit and a finite window", () => {
    for (const [key, rule] of Object.entries(RATE_LIMITS)) {
      expect(rule.limit, key).toBeGreaterThan(0);
      expect(rule.windowMs, key).toBeGreaterThan(0);
      expect(limitFor(key as keyof typeof RATE_LIMITS)).toEqual(rule);
    }
  });

  it("keeps the payment and sign in buckets the tightest", () => {
    expect(limitFor("checkout-pay").limit).toBeLessThanOrEqual(5);
    expect(limitFor("magic-link").limit).toBeLessThanOrEqual(5);
    expect(limitFor("preview-sign-in").limit).toBeLessThanOrEqual(5);
    expect(limitFor("cron").limit).toBeLessThanOrEqual(10);
  });
});

describe("limiter behaviour", () => {
  it("allows the limit and blocks the next request in the same window", () => {
    const rule = limitFor("checkout-pay");
    for (let index = 0; index < rule.limit; index += 1) {
      expect(checkRateLimit("test:key", rule).ok).toBe(true);
    }
    const blocked = checkRateLimit("test:key", rule);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("counts each key separately", () => {
    const rule = limitFor("checkout-pay");
    for (let index = 0; index < rule.limit; index += 1) {
      checkRateLimit("first:key", rule);
    }
    expect(checkRateLimit("second:key", rule).ok).toBe(true);
  });
});
