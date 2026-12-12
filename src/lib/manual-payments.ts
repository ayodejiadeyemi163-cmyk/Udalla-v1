/**
 * Manual bank transfer. Off unless MANUAL_TRANSFER_ENABLED is exactly "true".
 *
 * The customer is shown the bank details and a unique reference. The order
 * stays awaiting payment until an admin confirms the money arrived, and that
 * confirmation needs a fresh two factor code.
 *
 * The bank details are OWNER_TO_FILL: they must come from the owner, never from
 * this file.
 */

export const MANUAL_BANK_DETAILS = {
  bankName: "OWNER_TO_FILL",
  accountName: "OWNER_TO_FILL",
  accountNumber: "OWNER_TO_FILL",
  routingNumber: "OWNER_TO_FILL",
  note: "Use the payment reference so we can match your transfer.",
} as const;

export function manualTransferEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.MANUAL_TRANSFER_ENABLED === "true";
}

export function swiftTransferEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.SWIFT_TRANSFER_ENABLED === "true";
}

/** A reference the customer types into their bank transfer. */
export function transferReference(orderReference: string): string {
  return `UD-${orderReference.replace(/[^A-Za-z0-9]/g, "").toUpperCase()}`;
}

export type TransferMatch = {
  status: "paid" | "short" | "over";
  difference: number;
};

/**
 * Compares the money received with the order total.
 * A short transfer is never completed automatically: the rule for it is the
 * owner's decision, so the admin screen refuses it until that rule exists.
 */
export function compareTransfer(amountReceived: number, orderTotal: number): TransferMatch {
  const difference = amountReceived - orderTotal;
  if (difference === 0) return { status: "paid", difference: 0 };
  return { status: difference < 0 ? "short" : "over", difference };
}

export function canConfirmTransfer(match: TransferMatch): boolean {
  return match.status !== "short";
}
