# Payments

Stripe is the only live gateway. Manual bank transfer is an adapter behind a
flag. A second provider is a disabled placeholder until the owner decides.

Interface: `src/lib/payments/provider.ts`. Stripe: `src/lib/payments.ts`.

## Rules every adapter must follow

1. Never trust a browser redirect as proof of payment. A redirect only means the
   browser returned.
2. Confirm only through a signed server to server message, or a server side
   status check against the provider with a secret key.
3. Check the amount and the currency against the order. A mismatch is refused,
   never rounded.
4. Ignore a repeated event (replay). A paid order stays paid.
5. Keep test mode blocked in production.
6. Write an audit row for every payment status change, with the actor and the
   amount.

Stripe already follows these: raw body signature, timestamp tolerance, amount
and currency check, replay refusal (`decideStripeEvent`).

## Manual bank transfer

Flag: `MANUAL_TRANSFER_ENABLED`, off unless exactly `true`.

- Each order gets a reference, `UD-` plus the order reference.
- The customer sees the bank details on `/pay/manual/<reference>` and the order
  stays awaiting payment.
- An admin confirms on `/admin/payments`. Confirmation needs a step-up code and
  writes an audit row with the amount received and the admin.
- Bank details live in `src/lib/manual-payments.ts` as OWNER_TO_FILL. Supply the
  bank name, account name, account number and routing number.
- **Short transfer rule: NOT DECIDED.** A short transfer is refused for now. Tell
  us the rule (refuse, ask for the balance, or accept with a note) before launch.
- An over payment is accepted with a note in the timeline.

## Swift Transfer Online

Flag: `SWIFT_TRANSFER_ENABLED`, default false. The adapter never starts a
payment and returns "not available yet". No API was invented.

Before it can be built, Mr T must supply:

1. The exact product name and the operator's legal name.
2. Developer documentation and a sandbox account.
3. How it confirms a payment: webhook, signature scheme, or a status endpoint.
4. Supported currencies and countries.
5. Fees and settlement time.
6. Refund and chargeback handling.
7. The operator's licence or regulatory status.

## Choosing a gateway by company location

Stripe and Paystack onboard businesses only in some countries. **NOT VERIFIED**:
this document does not state which countries each provider supports, because
that list changes and must come from the provider's own page.

To decide, tell us where Udalla Global Concepts is registered and where it
banks. Then check the provider's own supported countries page before you apply.
