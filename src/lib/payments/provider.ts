/**
 * One payment interface. Stripe is the only live adapter.
 * Manual bank transfer is an adapter behind a flag and needs an admin to
 * confirm the money arrived. The Swift Transfer Online adapter is a disabled
 * placeholder: it never starts a payment and has no invented API.
 */

import {
  initialiseStripeCheckout,
  type PaymentInitResult,
} from "@/lib/payments";
import {
  manualTransferEnabled,
  swiftTransferEnabled,
  transferReference,
} from "@/lib/manual-payments";

export type PaymentMethod = "stripe" | "manual-transfer" | "swift-transfer";

export interface PaymentStartInput {
  email: string;
  amount: number;
  currency: "USD";
  reference: string;
  callbackUrl: string;
}

export interface PaymentProvider {
  method: PaymentMethod;
  label: string;
  enabled(): boolean;
  /** Starts a payment. Never marks an order paid. */
  start(input: PaymentStartInput): Promise<PaymentInitResult>;
}

const stripe: PaymentProvider = {
  method: "stripe",
  label: "Card",
  enabled: () => Boolean(process.env.STRIPE_SECRET_KEY),
  start: (input) => initialiseStripeCheckout(input),
};

const manual: PaymentProvider = {
  method: "manual-transfer",
  label: "Bank transfer",
  enabled: () => manualTransferEnabled(),
  async start(input) {
    // No gateway is called. The customer is sent to the bank details page and
    // the order waits for an admin to confirm the transfer.
    return {
      ok: true,
      redirectUrl: `/pay/manual/${input.reference}`,
      reference: transferReference(input.reference),
      provider: "manual-transfer",
    };
  },
};

const swift: PaymentProvider = {
  method: "swift-transfer",
  label: "Swift Transfer Online",
  enabled: () => swiftTransferEnabled(),
  async start() {
    // Placeholder only. The operator, the API and the confirmation scheme are
    // not known, so this adapter must not pretend to work. See docs/PAYMENTS.md.
    return { ok: false, message: "This payment method is not available yet." };
  },
};

export const paymentProviders: PaymentProvider[] = [stripe, manual, swift];

export function enabledPaymentProviders(): PaymentProvider[] {
  return paymentProviders.filter((provider) => provider.enabled());
}

export function providerFor(method: string): PaymentProvider | undefined {
  return paymentProviders.find((provider) => provider.method === method);
}
