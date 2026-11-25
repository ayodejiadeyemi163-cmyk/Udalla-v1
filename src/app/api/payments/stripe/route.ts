import { getStore } from "@/lib/store";
import { verifyStripeSignature } from "@/lib/payments";
import { noStoreHeaders } from "@/lib/security";
import { recordAudit } from "@/lib/audit";

/**
 * Stripe webhook. The signature is checked on the raw body, with a five minute
 * replay window. A paid order is skipped when payment.paidAt is already set.
 */
export async function POST(request: Request): Promise<Response> {
  const raw = await request.text();
  const signature = request.headers.get("stripe-signature");
  const valid = await verifyStripeSignature(raw, signature);
  if (!valid) {
    return new Response("Invalid signature", { status: 400, headers: noStoreHeaders() });
  }

  let event: {
    type?: string;
    data?: { object?: { client_reference_id?: string; payment_intent?: string } };
  };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("Invalid payload", { status: 400, headers: noStoreHeaders() });
  }

  if (event.type !== "checkout.session.completed") {
    return new Response("Ignored", { status: 200, headers: noStoreHeaders() });
  }

  const reference = event.data?.object?.client_reference_id;
  if (!reference) {
    return new Response("Missing reference", { status: 400, headers: noStoreHeaders() });
  }

  const store = getStore();
  const order = await store.getOrderByReference(reference);
  if (!order) {
    return new Response("Unknown order", { status: 404, headers: noStoreHeaders() });
  }
  if (order.payment?.paidAt) {
    return new Response("Already processed", { status: 200, headers: noStoreHeaders() });
  }

  const now = new Date().toISOString();
  await store.updateOrder(order.id, {
    payment: {
      provider: "stripe",
      reference: event.data?.object?.payment_intent ?? reference,
      paidAt: now,
    },
    timeline: [
      ...order.timeline,
      { status: "received", at: now, note: "Payment confirmed by Stripe" },
    ],
  });

  await recordAudit({
    actorId: order.userId ?? "guest",
    action: "payment.confirmed",
    target: order.id,
    meta: { provider: "stripe", reference },
  });

  return new Response("ok", { status: 200, headers: noStoreHeaders() });
}
