import { getStore } from "@/lib/store";
import {
  decideStripeEvent,
  verifyStripeSignature,
  type StripeCheckoutEvent,
} from "@/lib/payments";
import { noStoreHeaders } from "@/lib/security";
import { recordAudit } from "@/lib/audit";

/**
 * Stripe webhook.
 *
 * Order of operations matters. The signature is checked against the raw body
 * before anything is parsed or written, so an unsigned request can never mark
 * an order paid. After that the event must name a known order, must not be a
 * replay of an order that is already paid, and must carry the same amount and
 * the same currency as the order total. Anything else is rejected and the
 * order is left untouched.
 */
export async function POST(request: Request): Promise<Response> {
  const raw = await request.text();
  const signature = request.headers.get("stripe-signature");

  const valid = await verifyStripeSignature(raw, signature);
  if (!valid) {
    return new Response("Invalid signature", { status: 400, headers: noStoreHeaders() });
  }

  let event: StripeCheckoutEvent;
  try {
    event = JSON.parse(raw) as StripeCheckoutEvent;
  } catch {
    return new Response("Invalid payload", { status: 400, headers: noStoreHeaders() });
  }

  const store = getStore();
  const reference = event.data?.object?.client_reference_id;
  const order = reference ? await store.getOrderByReference(reference) : null;
  const decision = decideStripeEvent(event, order);

  if (decision.action === "ignore") {
    return new Response("Ignored", { status: 200, headers: noStoreHeaders() });
  }

  if (decision.action === "reject") {
    if (order) {
      await recordAudit({
        actorId: order.userId ?? "guest",
        action: decision.status === 409 ? "payment.replay_rejected" : "payment.rejected",
        target: order.id,
        meta: { provider: "stripe", reference: reference ?? "", reason: decision.reason },
      });
    }
    return new Response(decision.reason, {
      status: decision.status,
      headers: noStoreHeaders(),
    });
  }

  if (!order) {
    // decideStripeEvent never confirms a missing order. This keeps the type
    // narrowed for the write below.
    return new Response("Unknown order", { status: 404, headers: noStoreHeaders() });
  }

  const now = new Date().toISOString();
  await store.updateOrder(order.id, {
    payment: {
      provider: "stripe",
      reference: decision.paymentReference,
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
    meta: { provider: "stripe", reference: decision.reference },
  });

  return new Response("ok", { status: 200, headers: noStoreHeaders() });
}
