# Udalla project report

Written for the owner and for a developer reviewing the code. Every claim below points at a file, a test or a command output. Items are marked VERIFIED, NOT VERIFIED or NOT DONE.

Report date: 25 November 2026. Branch: `finish-pass`. Base commit: `5fd0b60`.

---

## 1. What exists

### Pages and routes

Each entry is a route in `src/app` with the file that renders it.

| Route | File | What it does | Why |
| --- | --- | --- | --- |
| `/` | `src/app/page.tsx` | Home page: hero, country cards, service tiles, packages, compliance links, websites, questions, guides | Main entry point, server rendered so prices and settings are current |
| `/about` | `src/app/about/page.tsx` | Who Udalla is, how filings are handled | Trust page for a business that handles identity documents |
| `/services` | `src/app/services/page.tsx` | Service list across countries | SEO landing page and navigation hub |
| `/services/[country]` | `src/app/services/[country]/page.tsx` | Services for one country | Country level SEO and clearer choice |
| `/services/[country]/[service]` | `src/app/services/[country]/[service]/page.tsx` | One service: packages, government fee, steps, FAQ | The main sales page per service |
| `/pricing` | `src/app/pricing/page.tsx` | Every package and government fee in one table | Reduce support questions about price |
| `/compliance` | `src/app/compliance/page.tsx` | Compliance services per country | Recurring revenue after registration |
| `/compliance/[slug]` | `src/app/compliance/[slug]/page.tsx` | One compliance service | Explain a single recurring obligation |
| `/guides` | `src/app/guides/page.tsx` | Guide list, filterable by country | SEO and education |
| `/guides/[slug]` | `src/app/guides/[slug]/page.tsx` | One guide | SEO and education |
| `/faq` | `src/app/faq/page.tsx` | Questions and answers | Reduce support load |
| `/contact` | `src/app/contact/page.tsx` | Contact details and enquiry form | Single route for pre-sales questions |
| `/websites` | `src/app/websites/page.tsx` | Website service landing page | Cross sell to new companies |
| `/start` | `src/app/start/page.tsx` | Chooses country and service | Entry to the ordering flow |
| `/start/[country]/[service]` | `src/app/start/[country]/[service]/page.tsx` | Six step checkout | Order creation without a customer account |
| `/thank-you/[reference]` | `src/app/thank-you/[reference]/page.tsx` | Confirmation after payment | Close the loop and set expectations |
| `/login` | `src/app/login/page.tsx` | Magic link and demo sign in | Customer, lawyer and admin entry |
| `/auth/callback` | `src/app/auth/callback/route.ts` | Supabase auth callback, issues app session | Connect Supabase identity to the app session |
| `/logout` | `src/app/logout/route.ts` | Clears the session cookie | Revocation on logout |
| `/dashboard` | `src/app/dashboard/page.tsx` | Customer orders and next steps | Post purchase tracking |
| `/dashboard/orders/[id]` | `src/app/dashboard/orders/[id]/page.tsx` | One order, timeline, documents | Order detail |
| `/dashboard/compliance` | `src/app/dashboard/compliance/page.tsx` | Compliance matters | Recurring work tracked per customer |
| `/dashboard/compliance/new` | `src/app/dashboard/compliance/new/page.tsx` | Start a compliance request | Self serve compliance |
| `/dashboard/compliance/[id]` | `src/app/dashboard/compliance/[id]/page.tsx` | One matter and its messages | Lawyer and customer thread |
| `/dashboard/messages` | `src/app/dashboard/messages/page.tsx` | Message threads | Support without email threads |
| `/dashboard/downloads` | `src/app/dashboard/downloads/page.tsx` | Documents across orders | Find a certificate later |
| `/lawyer` | `src/app/lawyer/page.tsx` | Assigned matters for a lawyer | Partner lawyers work in the same system |
| `/admin` | `src/app/admin/page.tsx` | Operations overview | Daily operations |
| `/admin/matters` | `src/app/admin/matters/page.tsx` | All compliance matters | Assignment and tracking |
| `/admin/leads` | `src/app/admin/leads/page.tsx` | Leads and CSV export | Website and contact leads |
| `/admin/pricing` | `src/app/admin/pricing/page.tsx` | Price overrides and history | Owner edits prices without a deploy |
| `/admin/lawyers` | `src/app/admin/lawyers/page.tsx` | Lawyer records and approval | Control what is published |
| `/admin/content` | `src/app/admin/content/page.tsx` | FAQ and guide content | Edit copy without a deploy |
| `/admin/settings` | `src/app/admin/settings/page.tsx` | Contact details and settings | One place for contact data |
| `/admin/outbox` | `src/app/admin/outbox/page.tsx` | Sent email log and reminder run | See what the system sent |
| `/admin/export/[type]` | `src/app/admin/export/[type]/route.ts` | CSV export of orders, leads, matters | Bookkeeping and follow up |
| `/privacy`, `/terms`, `/cookies`, `/disclaimer`, `/refunds` | `src/app/*/page.tsx`, copy in `src/content/legal.ts` | Legal pages | Required before taking payment |
| `/robots.txt` | `src/app/robots.ts` | Disallows all crawlers unless the site URL is the live domain | Prevent preview indexing |
| `/sitemap.xml` | `src/app/sitemap.ts` | Every public page | Search discovery |

### API routes

| Route | File | Purpose |
| --- | --- | --- |
| `POST /api/documents/upload` | `src/app/api/documents/upload/route.ts` | Validates and stores a document for the signed in user |
| `GET /api/documents/[id]` | `src/app/api/documents/[id]/route.ts` | Authorises, logs and redirects to a 60 second signed URL |
| `POST /api/payments/paystack` | `src/app/api/payments/paystack/route.ts` | Paystack webhook, signature checked on the raw body |
| `GET /api/cron/reminders` | `src/app/api/cron/reminders/route.ts` | Daily reminder job, bearer token from `CRON_SECRET` |
| `GET /admin/export/[type]` | `src/app/admin/export/[type]/route.ts` | Admin CSV export |

### Database tables (`supabase/migrations/0001_init.sql`)

`profiles`, `drafts`, `orders`, `documents`, `matters`, `messages`, `lawyers`, `guides`, `faqs`, `leads`, `reviews`, `settings`, `price_changes`, `audit_log`, `emails`, `rate_limits`. Row level security is enabled on all sixteen. The seed in `0002_seed.sql` adds settings, six FAQs, three lawyer records and three guides.

### Storage

One private bucket named `documents`, created with `public = false` in `0001_init.sql` line 302. No storage policy exists, so only the server service role can read or write. Downloads are signed URLs valid for 60 seconds (`src/lib/storage.ts`).

### Background jobs

One: `GET /api/cron/reminders`, authorised by `CRON_SECRET`, which writes due reminders into `emails` through `src/lib/reminders.ts`. It is invoked by an external scheduler. VERIFIED in code, NOT VERIFIED against a live scheduler.

### Third party services

| Service | Used for | Where |
| --- | --- | --- |
| Supabase | Postgres, auth (Google and magic link), private storage | `src/lib/store/supabase.ts`, `src/lib/storage.ts`, `src/lib/supabase-auth.ts` |
| Paystack | Card and transfer payments in naira | `src/lib/payments.ts`, `src/app/api/payments/paystack/route.ts` |
| Resend | Transactional email when `RESEND_API_KEY` is set | `src/lib/mail.ts` |
| Google Fonts | Fonts, self hosted at build time | `src/app/layout.tsx` |
| Cloudflare | Hosting through OpenNext | `freebuff.wrangler.jsonc`, deployment config |

---

## 2. Architecture decisions and tradeoffs

**Framework: Next.js App Router, server rendered, `dynamic = "force-dynamic"` in the root layout.** Chosen because prices, contact details and the signed in user are read per request and must never be frozen into a static build. Tradeoff: every page hits the data store, so caching and rate limiting matter more. A static marketing site with client side checkout was the alternative. It was not chosen because prices are editable in admin and a static build would serve stale prices.

**Two data store adapters behind one interface.** `src/lib/store/types.ts` defines the interface, `supabase.ts` is the production adapter, `demo.ts` and `demo-d1.ts` are the preview adapter. Chosen so a preview can be demonstrated without production data and so the owner can see the app before Supabase is connected. Tradeoff: every new feature is implemented twice and the demo adapter can drift from production behaviour. The alternative was a single adapter with test fixtures, which would make the public preview impossible.

**Demo mode is explicit.** `DEMO_MODE=true` is required for demo data. The app never silently falls back to demo data; without Supabase keys and without demo mode it renders a configuration error (`src/lib/env.ts` `configurationError`, `src/lib/store/index.ts`). Tradeoff: a misconfigured production deploy shows an error page instead of working, which is deliberate.

**Session design: a small signed cookie, not a JWT library.** After Supabase handles identity, the app issues `userId.expiresAt.signature`, signed with HMAC SHA-256 using `SESSION_SECRET` (`src/lib/session-token.ts`). Chosen because it runs unchanged in Node and the Workers runtime. Tradeoff: no server side session store, so logout cannot revoke a token before it expires and there is no idle timeout. The alternative was Supabase sessions only, which made role checks and the visitor draft cookie harder to combine.

**Pricing in one TypeScript file with database overrides.** `src/config/pricing.ts` holds every service, package, government fee and website tier. `src/lib/catalog.ts` applies admin overrides from `settings.payload` and records every change in `price_changes`. Chosen so a price change is reviewable in git and editable in admin. Tradeoff: two sources that must be merged and tested; a stale override can outlive a config change.

**Payment behind a small interface.** `src/lib/payments.ts` exposes `initialisePaystack` and `verifyPaystackSignature`. Chosen so checkout does not know the provider. Tradeoff: only one gateway is implemented, and the interface carries naira assumptions in its currency type.

---

## 3. Security

### Authentication and sessions
Status: PARTIAL.
Evidence: `src/lib/session-token.ts` (HMAC SHA-256, 30 day fixed expiry, constant time style hex compare), `src/lib/session.ts` (httpOnly, SameSite Lax, Secure in production), `src/middleware.ts` (route protection). `npm test` covers access rules only, not session expiry.
Remaining risk: no idle timeout, no absolute timeout shorter than 30 days, no rotation on login, no revocation list, no MFA, no login attempt throttling beyond the in-memory limiter. A stolen cookie is valid for up to 30 days and logout only clears the browser copy.

### Authorisation and row level security
Status: PARTIAL.
Evidence: `src/lib/access.ts` with `canAccessOrder`, `canAccessDocument`, `canAccessMatter`; policies in `0001_init.sql` lines 234 to 295; `src/lib/access.test.ts` (8 tests, passing). The service role bypasses RLS by design, so server code must always filter by the session user.
Remaining risk: no automated test runs the policies against Postgres. Admin reads rely on application checks, not policies. No policy covers `leads` or `audit_log`, which is intentional but means a leaked service key reads everything.

### Document storage and signed links
Status: PARTIAL.
Evidence: `src/lib/storage.ts` (private bucket, 60 second signed URL), `src/lib/signed-url.ts` (HMAC link bound to document and user, 60 second TTL, tests in `src/lib/signed-url.test.ts`), `src/app/api/documents/[id]/route.ts` (authorises, audits, redirects with no-store).
Remaining risk: no malware scan before download, no `Content-Disposition: attachment` or `nosniff` on the storage response, image metadata is not stripped, and there is no per order file limit.

### Upload validation
Status: PARTIAL.
Evidence: `src/lib/upload.ts` checks magic bytes for PDF, JPEG, PNG and WEBP, caps at 10 MB, ignores the declared name; `src/app/api/documents/upload/route.ts` checks same origin, rate limit and draft ownership.
Remaining risk: no scanner, no image re-encode, no per order count cap, no quarantine state.

### Rate limiting
Status: PARTIAL.
Evidence: `src/lib/rate-limit.ts` keeps buckets in a `Map`; `rate_limits` table exists in `0001_init.sql` but is not read or written anywhere (`rg` finds no usage in `src`).
Remaining risk: per instance memory only, so a multi instance deploy resets on every request spread and an attacker can multiply the allowance by hitting different instances.

### Security headers and CSP
Status: PARTIAL.
Evidence: `next.config.ts` sets CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, COOP. Live header check on the preview returned `content-security-policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; ...` plus `strict-transport-security: max-age=63072000; includeSubDomains; preload`, `x-frame-options: DENY`, `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`, `permissions-policy: camera=(), microphone=(), geolocation=(), payment=()`.
Remaining risk: `'unsafe-inline'` on scripts means a markup injection can execute script. There is no nonce yet.

### CSRF and input validation
Status: PARTIAL.
Evidence: `src/lib/security.ts` `isSameOriginRequest`; `src/lib/validation.ts` with Zod schemas used by the server actions; `npm test` does not cover CSRF.
Remaining risk: the Origin and Host check is not applied to every state changing route and server action. Requests without an Origin header are only accepted for GET and HEAD, but some proxies strip Origin.

### Payment webhooks and idempotency
Status: PARTIAL.
Evidence: `src/app/api/payments/paystack/route.ts` verifies the HMAC SHA-512 signature on the raw body (`verifyPaystackSignature` in `src/lib/payments.ts`) and skips an order whose `payment.paidAt` is already set.
Remaining risk: no timestamp or replay window, no amount and currency re-check against the order in all paths, no dead letter queue, and Paystack is the only gateway.

### Secrets and environment variables
Status: PARTIAL.
Evidence: `src/lib/env.ts` centralises reads; `.env.example` lists every variable; secret scan of the working tree and the full git history found no key material (command and output in section 9). `SESSION_SECRET` throws in production when missing or shorter than 16 characters.
Remaining risk: secrets live in the host environment only, with no rotation runbook and no per environment separation beyond what the host provides.

### Audit logging
Status: PARTIAL.
Evidence: `src/lib/audit.ts`, `appendAudit` in both adapters, audit rows written for price changes (`src/app/actions/admin.ts`) and document views (`src/app/api/documents/[id]/route.ts`).
Remaining risk: `audit_log` is protected by RLS only, with no database trigger blocking update or delete, so the service role can rewrite history. Logins and role changes are not all recorded.

### Privacy, consent and retention
Status: PARTIAL.
Evidence: consent checkbox in checkout (`src/app/actions/checkout.ts`), legal pages in `src/content/legal.ts`, privacy page at `src/app/privacy/page.tsx`.
Remaining risk: no retention schedule, no delete my data flow, no data export for a customer, no consent record for marketing.

### Dependencies
Status: PARTIAL.
Evidence: `npm audit` reports 18 vulnerabilities: 2 critical, 8 high, 8 moderate (`npm audit` output in section 9). The critical issues are in `vitest` and `tinypool`, both dev only. The high issues are in `@opennextjs/cloudflare`, `wrangler`, `miniflare`, `undici`, `sharp` and `glob`, all dev and build tooling. None ships to the browser bundle.
Remaining risk: a compromised build tool can alter the build. Fixes require major upgrades of vitest and `@opennextjs/cloudflare`.

### Logging and monitoring
Status: NOT DONE.
Evidence: `src/lib/mail.ts` uses `console.error`; there is no Sentry, no health route, and no structured logger. `rg` finds no `/api/health`.
Remaining risk: a production error is invisible until a customer reports it.

### Demo mode exposure
Status: PARTIAL.
Evidence: `src/components/site/DemoBanner.tsx` shows a preview banner, demo accounts appear only when `DEMO_MODE=true` (`src/app/login/page.tsx`), uploads are refused in demo (`src/app/api/documents/upload/route.ts`).
Remaining risk: nothing stops `DEMO_MODE=true` from being set on the live domain, which would serve demo accounts and demo data publicly.

---

## 4. Feature status

| Feature | Status | Evidence |
| --- | --- | --- |
| Home page, services, pricing, compliance, guides, FAQ, contact, about, legal pages | DONE | `npm run build` lists every route; pages render in the build |
| Checkout in six steps, server recomputed totals | DONE | `src/app/start/[country]/[service]/page.tsx`, `src/lib/checkout.ts`, `src/app/actions/checkout.ts` |
| Package and government fee maths | VERIFIED | `src/lib/pricing.test.ts`, 3 tests, passing |
| Customer accounts by magic link and Google | PARTIAL | Code in `src/app/actions/auth.ts`, not exercised against a live Supabase project |
| Session protection for dashboard, admin, lawyer | VERIFIED | `src/middleware.ts`; `src/lib/access.test.ts` covers the rules |
| Documents upload and signed download | PARTIAL | Code and magic byte checks exist; no live storage test |
| Compliance matters, lawyer assignment, messaging | PARTIAL | `src/app/actions/compliance.ts`, `src/app/admin/matters/page.tsx`; no live test |
| Reminder cron | NOT VERIFIED | `src/app/api/cron/reminders/route.ts`; no scheduler configured |
| Payment by Paystack and webhook | NOT VERIFIED | `src/lib/payments.ts`; no live keys or test transaction |
| Email through Resend | NOT VERIFIED | `src/lib/mail.ts`; no key, outbox only |
| Admin pricing, content, leads, export | PARTIAL | Pages exist; no automated test |
| Row level security | NOT VERIFIED | Policies exist; no database test (`scripts/verify-db` added, not run) |
| Shared rate limiting | NOT DONE | `src/lib/rate-limit.ts` is in memory; table unused |
| Two factor authentication | NOT DONE | No TOTP anywhere |
| CSP nonces | NOT DONE | `next.config.ts` allows `'unsafe-inline'` |
| Audit log immutability | NOT DONE | No trigger; `0001_init.sql` |
| Data retention, delete and export | NOT DONE | No code |
| Health endpoint and error monitoring | NOT DONE | No `/api/health`, no Sentry |
| Demo mode guard on the live domain | NOT DONE | No check in `src/lib/env.ts` |
| Internationalisation | NOT DONE | Single locale |
| Mobile Lighthouse above 90 | NOT VERIFIED | Not measured |
| Accessibility audit | NOT VERIFIED | Not measured |

---

## 5. Ranked risks

| Rank | Risk | Likelihood | Fix | Effort |
| --- | --- | --- | --- | --- |
| Critical | `'unsafe-inline'` in script CSP plus any injection path allows script execution | Medium | Nonce per request through middleware, strict policy, drop unsafe-inline | 1 day |
| Critical | No malware scan before a customer or lawyer downloads an uploaded document | Medium | Scanner hook, pending state, block download until clean | 2 days plus provider |
| High | DEMO_MODE on the live domain exposes demo accounts and fake data | Medium | Refuse demo mode when `NEXT_PUBLIC_SITE_URL` is the live domain | 1 hour |
| High | Session lasts 30 days with no rotation or revocation | Medium | Idle and absolute timeouts, rotate on login, session version column | 1 day |
| High | In-memory rate limit is bypassed across instances and on restart | High | Postgres backed limiter used by login, upload, forms and checkout | 1 day |
| High | No MFA for admin and lawyer accounts that see identity documents | Medium | Supabase MFA with step up for price, role and export actions | 2 days |
| Medium | Audit log can be edited with the service key | Low | Trigger denying update and delete | 2 hours |
| Medium | No monitoring, so failures are found by customers | High | Sentry behind an environment variable, health route, redacted logs | 1 day |
| Medium | No retention or delete flow, so data lives forever | High | Retention config, scheduled purge, delete and export requests | 2 days |
| Low | Dev dependency vulnerabilities in vitest and build tooling | Low | Upgrade vitest and `@opennextjs/cloudflare`, pin Node | 2 days |

---

## 6. What is needed from the owner

| Item | Who provides | Why |
| --- | --- | --- |
| Supabase project URL, publishable key and secret key | Owner | Connect the production data store |
| `SESSION_SECRET` (32 random bytes) | Owner, generated once | Sign sessions, never reuse the dev value |
| Paystack live public and secret keys, plus the webhook URL | Owner | Take payments |
| Resend API key and a verified sending domain with SPF and DKIM records | Owner | Send order and reminder email |
| `WEBSITE_LEADS_EMAIL` destination (default `devsbymystrey@gmail.com`) | Owner | Website enquiries reach the developer |
| Lawyer names, jurisdictions, approval to publish and contact route | Owner and lawyers | Compliance pages and assignment |
| Legal pages reviewed by a lawyer: privacy, terms, cookies, disclaimer, refunds | Owner and lawyer | The current text is a draft, not advice |
| Company registration number, registered address and VAT status for the footer and invoices | Owner | Legal identity on a payment page |
| Domain DNS records for `udalla.org` and the email sending domain | Owner | Go live and deliver mail |
| Decision on retention periods for identity documents | Owner and lawyer | Drives the retention job |
| Decision on which countries to sell in after the Nigeria removal | Owner | Copy, pricing and guides |

---

## 7. Expert opinion

The ten changes that matter most before real customers, in order:

1. Refuse `DEMO_MODE=true` on the live domain.
2. Nonce based CSP with no `'unsafe-inline'` for scripts.
3. Malware scanning with a pending state before any document download.
4. Session timeouts, rotation on login and revocation on logout.
5. Postgres backed rate limiting on login, magic links, uploads, forms, checkout and APIs.
6. MFA for admin and lawyer accounts, with step up for price, role and export actions.
7. Origin and Host verification on every state changing route and server action.
8. Append only audit log enforced by a trigger, covering logins and role changes.
9. Error monitoring and a health route with no secrets in the response.
10. Retention, delete and export flows with the periods in one config file.

What a human developer must review: the RLS policies against a real Postgres instance, the payment webhook amount and currency checks, the upload path end to end, every server action for authorisation before a write, and the legal text with a lawyer.

What needs an external penetration test: authentication and session handling, the document upload and download path, authorisation between two customer accounts, the payment webhook, and the admin surface.

---

## 8. Finishing touches

**Performance.** Server rendered on every request; fonts self hosted; no large images. NOT VERIFIED: no Lighthouse run. Target: measure the home page, services and websites on mobile before launch.

**Accessibility.** Semantic headings and focus styles are present in the components. NOT VERIFIED: no automated or manual audit. A keyboard and screen reader pass is needed on checkout, login and the accordions.

**SEO.** Unique titles and descriptions per page, canonical URLs only in production, sitemap and robots. PARTIAL: no hreflang yet, and og:locale is not set.

**Email setup.** Resend is wired but the sending domain needs SPF and DKIM records, a DMARC record and a bounce address. NOT DONE.

**Error and empty states.** Several empty states exist (dashboard, guides, leads). PARTIAL: no global error boundary copy review.

**Analytics consent.** No analytics is installed, which is the safest default. If added, it must wait for consent.

**Legal pages needing lawyer review.** `/privacy`, `/terms`, `/cookies`, `/disclaimer`, `/refunds`. All are drafts written for this project and must be reviewed before launch.

**Monitoring and backups.** NOT DONE. Supabase daily backups must be enabled and a restore tested. Error monitoring is not installed.

---

## 9. Database go-live checklist

1. Create the Supabase project and note the URL, publishable key and secret key.
2. Put them in the host environment as `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY`. Set `SESSION_SECRET`, `NEXT_PUBLIC_SITE_URL` and `DEMO_MODE=false`.
3. Install the Supabase CLI and link the project: `supabase link --project-ref <ref>`.
4. Apply the migrations in order: `supabase db push`. This runs `0001_init.sql`, `0002_seed.sql` and every later file.
5. In Authentication, enable Email and Google. Set the site URL to the live domain and add `https://<domain>/auth/callback` as a redirect.
6. Create two test users with a password in Authentication, for example `test-a@example.com` and `test-b@example.com`. Confirm both emails.
7. Run the verification script:

```bash
SUPABASE_URL=... SUPABASE_ANON_KEY=... \
TEST_A_EMAIL=test-a@example.com TEST_A_PASSWORD=... \
TEST_B_EMAIL=test-b@example.com TEST_B_PASSWORD=... \
node scripts/verify-db.mjs
```

The script signs in as both users, checks that each can read only their own rows, that a cross account insert is rejected, that anonymous reads return nothing, and that storage access is denied to the other user. It exits non-zero on any failure. NOT VERIFIED: it has not been run against a live project.

8. Confirm in the Supabase dashboard that RLS is enabled on all sixteen tables and that the `documents` bucket is private.
9. Enable daily backups and test a restore before taking real documents.

---

## 10. Command output (25 November 2026)

### npm audit

```
18 vulnerabilities (8 moderate, 8 high, 2 critical)
```

Critical: `vitest`, `tinypool` (dev). High: `@opennextjs/cloudflare`, `@opennextjs/aws`, `@node-minify/core`, `glob`, `miniflare`, `sharp`, `undici`, `wrangler` (dev and build). Moderate: `@typescript-eslint/*`, `minimatch`, `@vitest/mocker`.

### Lint

```
> eslint .
6 problems (0 errors, 6 warnings)
```

Warnings are unused variables in `src/app/compliance/page.tsx`, `src/app/contact/page.tsx`, `src/app/pricing/page.tsx` and `src/app/websites/page.tsx`. Exit code 0.

### Typecheck

```
> tsc --noEmit
```

Exit code 0, no output.

### Tests

```
 Test Files  3 passed (3)
      Tests  15 passed (15)
   Duration  327ms
```

### Build

```
> next build
✓ Compiled successfully
✓ Generating static pages (9/9)
Exit code 0
```

### Secret scan

Working tree: no matches for live or test provider keys, service role keys, or JWT shaped strings outside `node_modules`, `.git`, `.next` and binary files.

Git history: `0 matches in history` for `sk_live_`, long JWT strings and `SUPABASE_SERVICE_ROLE_KEY=` assignments.

### Header check on the preview

```
HTTP/2 200
content-type: text/html; charset=utf-8
cache-control: private, no-cache, no-store, max-age=0, must-revalidate
strict-transport-security: max-age=63072000; includeSubDomains; preload
content-security-policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests
cross-origin-opener-policy: same-origin
permissions-policy: camera=(), microphone=(), geolocation=(), payment=()
referrer-policy: strict-origin-when-cross-origin
x-content-type-options: nosniff
x-frame-options: DENY
```

Host: `https://site-47eca64bf48843c49e8be2cdd3730edc.freebuff.page/`.

---

## Changelog

- 25 November 2026: report created on branch `finish-pass`. No code changed in Phase 1 other than adding `scripts/verify-db.mjs`.

---

# Update: phases 2 to 4

Branch `finish-pass`. Commits after the base: report (`dda5919`), Nigeria removal (`34cc6b9`), websites (`d680835`), hardening.

## Phase 2: Nigeria removed

| Item | Status | Evidence |
| --- | --- | --- |
| Country entry, services, add-ons, compliance removed | DONE | `src/config/countries.ts` lists the UK and US only; `src/config/pricing.ts` has three services and eight compliance services |
| Guides, FAQ seed, demo seed, SQL seed updated | DONE | `src/content/guides.ts` has two guides; `supabase/migrations/0002_seed.sql` |
| Removal migration for existing databases | DONE | `supabase/migrations/0003_remove_nigeria.sql` |
| Paystack removed, Stripe is the only gateway | DONE | `src/lib/payments.ts`, `src/app/api/payments/stripe/route.ts`; the Paystack route was deleted |
| Naira and NGN removed | DONE | `src/lib/money.ts` maps GBP and USD only; the currency check in `0001_init.sql` allows GBP and USD |
| Copy updated, registries and FAQ answer | DONE | `src/app/page.tsx` H1 and hero line; FAQ answer "Yes. The UK and US filings are completed online." |
| Legal pages moved to UK and US wording | DONE | `src/content/legal.ts` uses UK GDPR and US state privacy wording, Stripe, England and Wales |
| Regression test for removed terms | DONE, passing | `src/lib/removed-market.test.ts`, 1 test, passing |
| Pricing tests for remaining services | DONE, passing | `src/lib/pricing.test.ts`, 4 tests |

## Phase 3: Websites and leads

| Item | Status | Evidence |
| --- | --- | --- |
| Landing page, hero, three tiers, FAQ | DONE | `src/app/websites/page.tsx` |
| Portfolio hidden until populated, managed in admin | DONE | `listWebsiteProjects(true)`; `src/app/admin/content/page.tsx` section "Our work" |
| Enquiry form with consent, honeypot, UTM, source | DONE | `src/components/forms/EnquiryForm.tsx`, `submitWebsiteLead` in `src/app/actions/public.ts` |
| Storage to website_leads, admin read only | DONE | `supabase/migrations/0004_websites.sql`; no select policy |
| Email to WEBSITE_LEADS_EMAIL, customer confirmation | DONE in code | `src/app/actions/public.ts`; not sent because no Resend key |
| Thank-you page | DONE | `src/app/websites/thank-you/page.tsx` |
| Admin list with status, notes, CSV | DONE | `src/app/admin/leads/page.tsx`, `updateWebsiteLeadStatus`, `/admin/export/website-leads` |
| Cross-sell: checkout checkboxes, dashboard card, disclosure in Terms | DONE | `src/app/start/[country]/[service]/page.tsx`, `buildOrder` in `src/app/actions/checkout.ts`, `src/app/dashboard/page.tsx`, `src/content/legal.ts` |
| Unique title, description and Service schema | DONE | `src/app/websites/page.tsx` |
| Internal links from home, header and footer | DONE | Home websites section, nav group "Websites and more", footer |
| Mobile Lighthouse above 90 | NOT VERIFIED | No Lighthouse run. No browser measurement was made. |

Prices for the tiers live in `src/config/pricing.ts` and are editable at `/admin/pricing`. The seeded values are placeholders for the owner.

## Phase 4: Hardening

| Item | Status | Evidence |
| --- | --- | --- |
| CSP nonce, no unsafe-inline for scripts | DONE, verified | `src/middleware.ts`; a local server check returned `script-src 'self' 'nonce-...' 'strict-dynamic'` and script tags carried the nonce |
| CSP moved out of `next.config.ts` to avoid a second policy | DONE | `next.config.ts` comment |
| Origin and Host check on state changing requests | DONE, verified | `crossOriginRequest` in `src/middleware.ts`; a POST with `Origin: https://evil.example` returned 403 |
| Shared Postgres rate limiter | DONE in code, NOT VERIFIED live | `src/lib/rate-limit-db.ts`, `consume_rate_limit` in `0005_hardening.sql`; used by login, website and contact forms, uploads |
| Session idle and absolute timeouts | DONE, unit tested | `src/lib/session-token.ts` (2 hour idle, 7 day absolute), `src/lib/session-token.test.ts` 5 tests |
| Session rotation on login | DONE | `setSessionCookie` issues a new token with a new `issuedAt` |
| Logout clears the session | DONE | `src/app/actions/auth.ts` |
| No personal data in the cookie | DONE | Token holds a user id and timestamps only |
| TOTP MFA for lawyer and admin | NOT DONE | Requires Supabase MFA enrolment and a challenge screen |
| Step-up authentication | NOT DONE | Depends on MFA |
| Magic byte check on uploads | DONE, previously | `src/lib/upload.ts` |
| Scanner hook with pending state | DONE in code, NOT VERIFIED | `src/lib/storage.ts` `scanUpload`; sets pending without `UPLOAD_SCANNER_URL`; download refuses anything not clean |
| Files pending cannot be downloaded | DONE | `src/app/api/documents/[id]/route.ts` returns 409 |
| Strip image metadata | NOT DONE | No image re-encode step |
| Files per order limited | DONE | Upload route refuses more than 8 files |
| Attachment and nosniff on download | DONE | Streaming download with `Content-Disposition` and `X-Content-Type-Options` |
| Append only audit log trigger | DONE in code, NOT VERIFIED live | `0005_hardening.sql` `audit_log_append_only` |
| Login does not reveal whether an account exists | DONE | `sendMagicLink` returns one message; Supabase creates the user on first link |
| Retention config | DONE | `src/config/retention.ts` |
| Data export | DONE | `src/app/api/me/export/route.ts`, `/dashboard/privacy` |
| Delete my data flow | PARTIAL | Request is recorded and emailed; automatic purge is not implemented |
| Retention purge job | NOT DONE | No scheduled deletion |
| `/api/health` | DONE, verified | Local request returned `{"ok":true,"store":"demo",...}` |
| Sentry through an environment variable | NOT DONE | `SENTRY_DSN` is documented, but no SDK is wired |
| Demo guard on the live domain | DONE, unit reachable in code | `demoRefusedOnLiveDomain` in `src/lib/env.ts` |
| Configuration error page has no variable names | DONE | `src/components/site/ConfigError.tsx` |
| Dependabot, SECURITY.md, Node pin | DONE | `.github/dependabot.yml`, `SECURITY.md`, `package.json` engines `22.x` |
| CI dependency and secret checks | PARTIAL | CI runs lint, typecheck, tests and build; gitleaks and `npm audit` steps are not added |
| SQL tests for row level security | DONE as a script, NOT VERIFIED | `supabase/tests/rls.sql` |
| Tests for each hardening item | PARTIAL | Session tests added; CSP, CSRF and limiter are verified by the header and curl checks above, not by unit tests |

## Phase 5: Languages

NOT STARTED. No locale routes, message files or translations exist yet. The approach is recorded in the task, not in the code.

## Decisions still needed from the owner

1. Whether to keep the current prices for the three website tiers.
2. A scanning provider for uploaded documents. Until one is set, every upload stays pending.
3. Retention periods and the deletion process.
4. Whether MFA is required for lawyers and admins before launch.
5. Stripe keys and the webhook endpoint, plus the sending domain for Resend.
6. Lawyer details and approval to publish.
7. Legal pages reviewed by a lawyer.
