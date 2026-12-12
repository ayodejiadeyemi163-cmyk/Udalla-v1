# Go live

The steps below are in the order they must run. Nothing here was executed in
this environment: no live database, Stripe account, Resend account or scanner
was available, so each live step is NOT VERIFIED until you run it.

## 1. Hosting

- Host on Vercel. The cron schedule is in `vercel.json` and only runs on a
  deployed project.
- **Vercel Hobby does not permit commercial use and limits cron jobs.** Use the
  Pro plan for launch. The two crons run once a day each.
- The app is server rendered per request. Do not switch pages to static output.

## 2. Environment variables

Set these in Vercel, Preview and Production, and in GitHub secrets where noted.
Names only, values never in the repository.

| Variable | Required | Where | Notes |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Yes | Vercel | `https://udalla.org` in production |
| `SESSION_SECRET` | Yes | Vercel | 32 bytes hex. `openssl rand -hex 32` |
| `MFA_ENCRYPTION_KEY` | Yes | Vercel | 32 bytes hex or base64. Two factor refuses to start without it |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Vercel | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Vercel | Public key |
| `SUPABASE_SECRET_KEY` | Yes | Vercel, secret | Server only |
| `SUPABASE_STORAGE_BUCKET` | Optional | Vercel | Defaults to `documents` |
| `CRON_SECRET` | Yes | Vercel, secret | 32 bytes hex. Cron refuses to run without it |
| `STRIPE_SECRET_KEY` | Yes for card payments | Vercel, secret | Live key only in production |
| `STRIPE_WEBHOOK_SECRET` | Yes for card payments | Vercel, secret | From the endpoint you create |
| `RESEND_API_KEY` | Yes for email | Vercel, secret | Without it mail is only logged |
| `EMAIL_FROM` | Yes | Vercel | A verified Resend sender |
| `SUPPORT_EMAIL` | Yes | Vercel | Shown on the site |
| `CONTACT_PHONE` | Yes | Vercel | Shown on the site |
| `WHATSAPP_NUMBER` | Optional | Vercel | Digits only |
| `UPLOAD_SCANNER_URL` | Yes | Vercel, secret | Uploads stay pending without it |
| `UPLOAD_SCANNER_TOKEN` | Yes | Vercel, secret | Paired with the URL |
| `MANUAL_TRANSFER_ENABLED` | Optional | Vercel | Off unless set to `true` |
| `SWIFT_TRANSFER_ENABLED` | Optional | Vercel | Off. Placeholder adapter only |
| `SENTRY_DSN` | Optional | Vercel | Monitoring is off when unset |
| `RATE_LIMIT_WINDOW_SECONDS` | Optional | Vercel | Default 60 |
| `RATE_LIMIT_MAX_REQUESTS` | Optional | Vercel | Default 20 |
| `WEBSITE_LEADS_EMAIL` | Optional | Vercel | Where website enquiries are sent |
| `DEMO_MODE` | No | nowhere in production | Must stay off |
| `SUPABASE_DB_URL` | Yes for backups | GitHub secret | Direct connection string |
| `BACKUP_AGE_RECIPIENT` | Yes for backups | GitHub secret | Public age key |
| `R2_ACCOUNT_ID` | Yes for backups | GitHub secret | |
| `R2_ACCESS_KEY_ID` | Yes for backups | GitHub secret | |
| `R2_SECRET_ACCESS_KEY` | Yes for backups | GitHub secret | |
| `R2_BUCKET` | Yes for backups | GitHub secret | Private bucket |

Placeholders in `.env.example` that must be filled before launch:
`SUPPORT_EMAIL`, `CONTACT_PHONE`.

## 3. Supabase

1. Create the project in the region you want. Keep it on a paid plan before
   launch: a paused project takes the site down.
2. Open the SQL editor and run `supabase/all-migrations.sql`. It runs every
   migration in order, 0001 to 0009. For an existing database, run only the
   migrations it has not seen.
3. Confirm the `documents` bucket exists and is **private**. The migration sets
   `public = false` and adds no storage policy on purpose.
4. Enable the auth providers you want: email magic link and Google. Add the
   production callback URL.
5. Promote the first admin with `docs/FIRST_ADMIN.md`. There is no screen for it.
6. Sign in as that admin and complete two factor enrolment before anything else.

## 4. Stripe

1. Create the account and complete business verification.
2. Add the production webhook endpoint `https://udalla.org/api/payments/stripe`
   for `checkout.session.completed`.
3. Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.
4. Make one test mode payment before switching to live keys.
5. The app checks the signature, the amount and the currency, and refuses a
   replayed event. Never confirm an order from a browser redirect.

## 5. Resend

1. Create the account, verify `udalla.org`, and add the DNS records.
2. Set `RESEND_API_KEY` and `EMAIL_FROM`.
3. Send a test order email and a test deletion request email.

## 6. Cron

`vercel.json` runs `/api/cron/reminders` at 08:00 and `/api/cron/retention` at
03:30 UTC. Both require `CRON_SECRET`. Vercel sends the secret as a bearer
token when you add the cron with the dashboard setting, otherwise call the
endpoint yourself with the header.

## 7. Uploads and scanner

See `docs/SCANNER.md`. Until the scanner is reachable, every upload stays
pending and cannot be downloaded. Test both paths: scanner up (file becomes
downloadable) and scanner down (file stays pending).

PDF files are accepted. Their metadata is **not** stripped. Image metadata
(EXIF, XMP, GPS, ICC) is stripped before storage.

## 8. Retention and deletion

The values in `src/config/retention.ts` are **PROVISIONAL and NOT lawyer
reviewed**. Confirm each one with a lawyer before launch:

- order and filing records: 6 years after the last filing
- document access logs: 2 years
- enquiries: 24 months
- email outbox: 24 months
- anonymous drafts: 30 days
- deletion requests: handled within 30 days

After a completed deletion: order and payment records are kept for six years,
audit rows keep a pseudonym instead of the person, the profile email and name
are replaced, and drafts, leads and outbox rows tied to the person are deleted.

## 9. Backups

See `docs/RESTORE.md`. The daily dump is encrypted with an age key that only you
hold. **Keep a second copy of that private key in a password manager**: GitHub
secrets cannot be read back, and without the key no backup can be opened.

## 10. Brand and company details

- Brand: Udalla. Operated by Udalla Global Concepts. Domain: udalla.org.
- The footer and the legal pages show "Udalla is operated by Udalla Global
  Concepts" and "Udalla is not a law firm and does not give legal advice".
  **The second sentence is flagged for owner review.**
- Company address, registered state and registration number are OWNER_TO_FILL.
- If "Udalla" is a trading name, a trade name registration may be needed. This
  is **NOT lawyer reviewed**. Ask your lawyer.

## 11. Before you announce

1. `npm run build` passes locally.
2. `node scripts/smoke.mjs https://udalla.org` passes.
3. Two test accounts cannot see each other's orders, documents or matters.
4. One Stripe test payment completes and the order status changes.
5. Admin and lawyer sign in asks for a code, and a price change asks for a
   second code.
6. `npm run check:placeholders -- --strict` lists nothing, or you accept each
   listed item.
7. `node scripts/check-placeholders.mjs` is in your release checklist.
