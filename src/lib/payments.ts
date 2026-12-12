/**
 * Payment gateway abstraction.
 * Stripe is the only gateway. The interface stays small so a second provider
 * can be added behind it later without touching checkout.
 */

export interface StripeCheckoutEvent {
  type?: string;
  data?: {
    object?: {
      client_reference_id?: string;
      payment_intent?: string;
      amount_total?: number;
      currency?: string;
    };
  };
}

export interface OrderPaymentState {
  total: number;
  currency: string;
  payment?: { paidAt?: string };
}

export type StripeDecision =
  | { action: "ignore"; reason: string }
  | { action: "confirm"; reference: string; paymentReference: string }
  | { action: "reject"; status: number; reason: string };

/**
 * The amount the gateway must have charged for an order, in the smallest unit.
 * Exported so the webhook and the checkout call agree on one calculation.
 */
export function expectedStripeAmount(amount: number, currency: string): number {
  return stripeAmount(amount, currency);
}

/**
 * A payment confirms an order only when the gateway charged the same amount in
 * the same currency. A mismatch is rejected, never rounded or accepted.
 */
export function amountAndCurrencyMatch(
  order: OrderPaymentState,
  session: { amount_total?: number; currency?: string },
): boolean {
  if (typeof session.amount_total !== "number") return false;
  if (typeof session.currency !== "string") return false;
  if (session.currency.toLowerCase() !== order.currency.toLowerCase()) return false;
  return session.amount_total === expectedStripeAmount(order.total, order.currency);
}

/**
 * What the webhook does with a verified event. Signature checking happens in
 * the route before this runs, so nothing here can mark an order paid on an
 * unsigned request. A paid order that arrives again is a replay and is
 * rejected. A wrong amount or currency is rejected.
 */
export function decideStripeEvent(
  event: StripeCheckoutEvent,
  order: OrderPaymentState | null,
): StripeDecision {
  if (event.type !== "checkout.session.completed") {
    return { action: "ignore", reason: "event type is not a completed checkout" };
  }

  const session = event.data?.object ?? {};
  const reference = session.client_reference_id;
  if (!reference) {
    return { action: "reject", status: 400, reason: "missing reference" };
  }
  if (!order) {
    return { action: "reject", status: 404, reason: "unknown order" };
  }
  if (order.payment?.paidAt) {
    return { action: "reject", status: 409, reason: "replay of a paid order" };
  }
  if (!amountAndCurrencyMatch(order, session)) {
    return { action: "reject", status: 400, reason: "amount or currency mismatch" };
  }

  return {
    action: "confirm",
    reference,
    paymentReference: session.payment_intent ?? reference,
  };
}

export interface PaymentInitInput {
  email: string;
  amount: number;
  currency: "USD";
  reference: string;
  callbackUrl: string;
}

export type PaymentInitResult =
  | {
      ok: true;
      redirectUrl: string;
      reference: string;
      provider: "stripe" | "manual-transfer" | "swift-transfer";
    }
  | { ok: false; message: string };

export function stripeEnabled(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

const ZERO_DECIMAL = new Set(["jpy", "krw"]);

function stripeAmount(amount: number, currency: string): number {
  return ZERO_DECIMAL.has(currency.toLowerCase())
    ? Math.round(amount)
    : Math.round(amount * 100);
}

export async function initialiseStripeCheckout(
  input: PaymentInitInput,
): Promise<PaymentInitResult> {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) {
    return { ok: false, message: "Stripe keys are not configured." };
  }

  try {
    const body = new URLSearchParams({
      mode: "payment",
      "payment_method_types[0]": "card",
      customer_email: input.email,
      client_reference_id: input.reference,
      success_url: input.callbackUrl,
      cancel_url: input.callbackUrl,
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": input.currency.toLowerCase(),
      "line_items[0][price_data][unit_amount]": String(
        stripeAmount(input.amount, input.currency),
      ),
      "line_items[0][price_data][product_data][name]": `Udalla order ${input.reference}`,
      "metadata[reference]": input.reference,
    });

    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });

    if (!response.ok) {
      return { ok: false, message: "The payment provider rejected the request." };
    }

    const data = (await response.json()) as { url?: string; id?: string };
    if (!data.url) {
      return { ok: false, message: "The payment provider did not return a checkout link." };
    }

    return {
      ok: true,
      redirectUrl: data.url,
      reference: input.reference,
      provider: "stripe",
    };
  } catch {
    return { ok: false, message: "The payment provider could not be reached." };
  }
}

/**
 * Stripe signs the raw body as `t=<timestamp>.v1=<hex hmac sha256>`.
 * The signature covers `<timestamp>.<body>`. Replays outside the tolerance
 * window are rejected.
 */
export async function verifyStripeSignature(
  rawBody: string,
  header: string | null,
  toleranceSeconds = 300,
): Promise<boolean> {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !header) return false;

  const parts = header.split(",").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
  const signatures = parts
    .filter((part) => part.startsWith("v1="))
    .map((part) => part.slice(3));
  if (!timestamp || signatures.length === 0) return false;

  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > toleranceSeconds) return false;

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
    new TextEncoder().encode(`${timestamp}.${rawBody}`),
  );
  const expected = Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

  return signatures.some((signature) => signature === expected);
}
