# Udalla cheat sheet

Ten facts the owner should be able to say from memory. Everything here is stated in full, with evidence, in `docs/FOUNDERS_GUIDE.md`.

1. **VERIFIED**: We sell three registrations and six compliance services. The registrations are a UK private limited company, a Delaware LLC and a Wyoming LLC. We also sell business websites (`src/config/pricing.ts`).

2. **VERIFIED**: We are not a law firm. Udalla's filing team prepares and submits the filing. Partner lawyers handle regulatory compliance, not the filing itself (`src/config/brand.ts`).

3. **VERIFIED**: Every price lives in one file, `src/config/pricing.ts`. The owner can change a price at `/admin/pricing` without a developer, and every change is written to a price history with the old and new figure.

4. **VERIFIED**: The customer pays package price plus add-ons plus the government fee at cost. The server recomputes the total every time, so a customer cannot edit the page to pay less (`src/lib/checkout.ts`).

5. **VERIFIED**: The customer path is `/start` with eleven screens, then payment, then `/dashboard`. The first five screens need no account and are held only in the customer's browser (`src/app/start/page.tsx`, `src/lib/onboarding/state.ts`).

6. **VERIFIED**: Customer records live in Supabase, which is a hosted database. Identity documents sit in a private bucket, reached only from our server, and a download link expires after 60 seconds (`src/lib/storage.ts`).

7. **VERIFIED**: A customer sees only their own orders, matters and documents. A lawyer sees only the matters assigned to them. An admin sees everything, and every document download is written to an audit log that cannot be edited (`src/lib/access.ts`, `supabase/migrations/0005_hardening.sql`).

8. **VERIFIED**: Nothing works for real customers until these are set on the host: the Supabase address and two keys, a session secret, the Stripe keys and webhook secret, and a mail key with a verified sending domain (`.env.example`, `src/lib/env.ts`, `src/lib/payments.ts`, `src/lib/mail.ts`).

9. **VERIFIED**: Five things are not finished. The new flow takes a test payment instead of a real one. No malware scanner is set up, so uploads stay pending. The reminder job would send nothing on live data. There is no error monitoring. There is no second factor on admin accounts.

10. **VERIFIED**: For a lawyer, the short version is this: identity documents are held in a private store, every access is logged, order records are kept for six years, deletion happens on request by hand, and the legal pages are drafts that have not been reviewed (`src/config/retention.ts`, `src/app/actions/privacy.ts`, `src/content/legal.ts`).
