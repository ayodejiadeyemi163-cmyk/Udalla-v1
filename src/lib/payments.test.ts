import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  amountAndCurrencyMatch,
  decideStripeEvent,
  verifyStripeSignature,
  type StripeCheckoutEvent,
} from "./payments";

const SECRET = "whsec_test_secret_for_webhook_tests";
const LIVE = "https://udalla.org";
const PREVIEW = "https://site-preview.freebuff.page";

const order = {
  total: 99,
  currency: "GBP",
  payment: { paidAt: "" },
};

function completedSession(overrides: Record<string, unknown> = {}): StripeCheckoutEvent {
  return {
    type: "checkout.session.completed",
    data: {
      object: {
        client_reference_id: "UD-ABC12345",
        payment_intent: "pi_123",
        amount_total: 9900,
        currency: "gbp",
        ...overrides,
      },
    },
  };
}

async function signature(body: string, timestamp: number, secret = SECRET): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${timestamp}.${body}`),
  );
  const hex = Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `t=${timestamp},v1=${hex}`;
}

describe("stripe webhook signature", () => {
  beforeEach(() => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("accepts a correctly signed body", async () => {
    const body = JSON.stringify(completedSession());
    const now = Math.floor(Date.now() / 1000);
    expect(await verifyStripeSignature(body, await signature(body, now))).toBe(true);
  });

  it("rejects a body that was changed after signing", async () => {
    const body = JSON.stringify(completedSession());
    const now = Math.floor(Date.now() / 1000);
    const header = await signature(body, now);
    const tampered = body.replace("9900", "1");
    expect(await verifyStripeSignature(tampered, header)).toBe(false);
  });

  it("rejects a signature from another secret", async () => {
    const body = JSON.stringify(completedSession());
    const now = Math.floor(Date.now() / 1000);
    const header = await signature(body, now, "whsec_other");
    expect(await verifyStripeSignature(body, header)).toBe(false);
  });

  it("rejects a stale signature outside the replay window", async () => {
    const body = JSON.stringify(completedSession());
    const old = Math.floor(Date.now() / 1000) - 3600;
    expect(await verifyStripeSignature(body, await signature(body, old))).toBe(false);
  });

  it("rejects a missing header or missing secret", async () => {
    const body = JSON.stringify(completedSession());
    expect(await verifyStripeSignature(body, null)).toBe(false);
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    const now = Math.floor(Date.now() / 1000);
    expect(await verifyStripeSignature(body, await signature(body, now))).toBe(false);
  });
});

describe("stripe event decision", () => {
  it("confirms an order only when amount and currency match", () => {
    const decision = decideStripeEvent(completedSession(), order);
    expect(decision).toEqual({
      action: "confirm",
      reference: "UD-ABC12345",
      paymentReference: "pi_123",
    });
  });

  it("rejects an amount that does not match the order total", () => {
    const decision = decideStripeEvent(completedSession({ amount_total: 100 }), order);
    expect(decision.action).toBe("reject");
    if (decision.action === "reject") {
      expect(decision.status).toBe(400);
      expect(decision.reason).toContain("amount");
    }
  });

  it("rejects a currency that does not match the order", () => {
    const decision = decideStripeEvent(completedSession({ currency: "usd" }), order);
    expect(decision.action).toBe("reject");
  });

  it("rejects a session with no amount at all", () => {
    const decision = decideStripeEvent(completedSession({ amount_total: undefined }), order);
    expect(decision.action).toBe("reject");
  });

  it("rejects a replay of an order that is already paid", () => {
    const decision = decideStripeEvent(completedSession(), {
      ...order,
      payment: { paidAt: "2026-01-01T00:00:00.000Z" },
    });
    expect(decision.action).toBe("reject");
    if (decision.action === "reject") {
      expect(decision.status).toBe(409);
      expect(decision.reason).toContain("replay");
    }
  });

  it("rejects an unknown reference instead of creating a payment", () => {
    expect(decideStripeEvent(completedSession(), null).action).toBe("reject");
  });

  it("ignores other event types", () => {
    const event: StripeCheckoutEvent = { type: "payment_intent.created", data: {} };
    expect(decideStripeEvent(event, order).action).toBe("ignore");
  });

  it("rejects a completed session with no reference", () => {
    const decision = decideStripeEvent(completedSession({ client_reference_id: undefined }), order);
    expect(decision.action).toBe("reject");
  });

  it("compares money in the smallest currency unit", () => {
    expect(
      amountAndCurrencyMatch(order, { amount_total: 9900, currency: "GBP" }),
    ).toBe(true);
    expect(amountAndCurrencyMatch(order, { amount_total: 99, currency: "GBP" })).toBe(false);
    expect(amountAndCurrencyMatch(order, { amount_total: 9900, currency: "USD" })).toBe(false);
    expect(amountAndCurrencyMatch(order, {})).toBe(false);
  });
});

describe("test gateway gate", async () => {
  const { testPaymentsAllowed } = await import("./env");

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is refused on the live domain even with demo mode on", () => {
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", LIVE);
    expect(testPaymentsAllowed()).toBe(false);
  });

  it("is refused on the live domain written with a trailing slash", () => {
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", `${LIVE}/`);
    expect(testPaymentsAllowed()).toBe(false);
  });

  it("is refused when demo mode is off, even on a preview", () => {
    vi.stubEnv("DEMO_MODE", "false");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", PREVIEW);
    expect(testPaymentsAllowed()).toBe(false);
  });

  it("is refused when DEMO_MODE is not set", () => {
    delete process.env.DEMO_MODE;
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", PREVIEW);
    expect(testPaymentsAllowed()).toBe(false);
  });

  it("is allowed on a preview with demo mode on", () => {
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", PREVIEW);
    expect(testPaymentsAllowed()).toBe(true);
  });
});
