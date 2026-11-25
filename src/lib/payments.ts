/**
 * Payment gateway abstraction.
 * Stripe is the only gateway. The interface stays small so a second provider
 * can be added behind it later without touching checkout.
 */

export interface PaymentInitInput {
  email: string;
  amount: number;
  currency: "GBP" | "USD";
  reference: string;
  callbackUrl: string;
}

export type PaymentInitResult =
  | { ok: true; redirectUrl: string; reference: string; provider: "stripe" }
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
