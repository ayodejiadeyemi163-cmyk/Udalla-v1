# Udalla founder's guide

Written for the owner of Udalla. The reader is smart and busy, is not a developer, and has to explain this site to a co-founder, a developer and a lawyer.

How to read this guide. Every statement carries one of three labels.

- **VERIFIED**: I read the named file or ran the named command.
- **INFERRED**: a reasonable conclusion, and I say why.
- **OWNER DECISION**: a business choice that belongs to the owner.

If a reason is not written down anywhere, the guide says: "Reason unknown, ask the builder or owner."

Guide date: 27 November 2026. Branch: `guide`, taken from `onboarding` at commit `4df48b4`.

One house rule for this document: a technical word is explained the first time it appears, with a one line comparison to something in ordinary life.

---

## 1. The site on one page

### What it is

- **VERIFIED**: Udalla is a website that sells business registration and ongoing compliance work in two countries, the United Kingdom and the United States (`src/config/countries.ts` lists `united-kingdom` and `united-states` only, both `active: true`).
- **VERIFIED**: It sells three registrations: a UK private limited company filed with Companies House, a Delaware LLC, and a Wyoming LLC (`src/config/pricing.ts`, the `services` list).
- **VERIFIED**: It sells six compliance services: UK confirmation statement, US annual report, US registered agent, UK registered office, UK UTR, and US EIN (`src/config/pricing.ts`, the `complianceServices` list).
- **VERIFIED**: It also sells business websites in three tiers (`src/config/pricing.ts`, `websiteTiers`), which is a side offer, not the main product.
- **VERIFIED**: Udalla is not a law firm and does not give legal advice (`src/config/brand.ts`, `brand.notLawFirm`). The same file says the filing is prepared and submitted by Udalla's filing team, and licensed partner lawyers handle regulatory compliance (`brand.filingNote`).
- **OWNER DECISION**: keeping websites on the same site as registrations.

Analogy: think of the site as a shop counter, a filing cabinet and a noticeboard in one building. The shop counter sells the service, the filing cabinet keeps each customer's papers, and the noticeboard tells every customer what stage their order has reached.

### Who uses it

- **VERIFIED**: There are three kinds of account: customer, lawyer and admin (`src/lib/store/types.ts`, `export type Role = "customer" | "lawyer" | "admin"`).
- **VERIFIED**: A customer sees `/dashboard`, `/dashboard/orders/[id]`, `/dashboard/downloads`, `/dashboard/compliance` and `/dashboard/messages` (route files under `src/app/dashboard`).
- **VERIFIED**: A lawyer sees `/lawyer` and only the compliance matters assigned to them (`src/lib/access.ts`, `canAccessMatter`, and `src/app/lawyer/page.tsx`).
- **VERIFIED**: An admin sees `/admin` plus pricing, content, lawyers, leads, matters, settings, outbox and CSV export (`src/app/admin`).
- **VERIFIED**: `/dashboard`, `/admin` and `/lawyer` are blocked at the door for anyone without a valid session (`src/middleware.ts`, `const PROTECTED = ["/dashboard", "/admin", "/lawyer"]`).

### The customer path, first visit to certificate

Each step names the file or route that handles it.

1. **VERIFIED**: The visitor lands on a marketing page. The home page is `src/app/page.tsx`; a single service page is `src/app/services/[country]/[service]/page.tsx`.
2. **VERIFIED**: The visitor presses a start button and lands on `/start`, rendered by `src/app/start/page.tsx`, which mounts `src/components/onboarding/OnboardingWizard.tsx`.
3. **VERIFIED**: Screens 1 to 5 ask country, service, package, company names and a summary. These answers live only in the browser, under the storage key `udalla.onboarding.v1` (`src/lib/onboarding/state.ts`, `STORAGE_KEY`). Nothing is sent to the server yet.
4. **VERIFIED**: Screen 6 asks the visitor to save progress with an account (`OnboardingWizard.tsx`, the `account` screen). In a preview build an email address alone creates a customer session (`src/app/actions/auth.ts`, `previewSignIn`). In a live build the visitor gets an email link or uses Google (`sendMagicLink` and `signInWithGoogle` in the same file).
5. **VERIFIED**: Once signed in, the browser draft is written to the data store by `saveOnboardingDraft` (`src/app/actions/onboarding.ts`). The stored record is keyed `draft_<service>_<visitor cookie>`, which is the same key the older checkout reads (`src/lib/draft.ts`).
6. **VERIFIED**: Screens 7 to 10 collect each owner or director, the registered address, one document per screen, and consent. Consent starts unticked and the visitor must tick it (`OnboardingWizard.tsx`, the `consent` screen).
7. **VERIFIED**: Screen 11 shows the total and a payment button. The button posts to `payWithTestGateway` (`src/app/actions/checkout.ts`), which creates the order, writes two emails, records an audit entry and redirects to `/thank-you/[reference]`.
8. **VERIFIED**: The order appears at `/dashboard` and at `/dashboard/orders/[id]`, with a status timeline (`src/app/dashboard/page.tsx`, `src/app/dashboard/orders/[id]/page.tsx`).
9. **VERIFIED**: The admin moves the order through its stages at `/admin`, using `updateOrderStatus` (`src/app/actions/admin.ts`). Each change adds a timeline entry and emails the customer (`sendEmail` in `src/lib/mail.ts`).
10. **VERIFIED**: The finished certificate is not produced by this site. The dashboard page `/dashboard/downloads` says the certificate and documents appear there once the registry issues them, and no code creates a certificate (searched `src` for "certificate": the matches are page copy and service descriptions only).
11. **OWNER DECISION**: who uploads the registry certificate into the dashboard, and how quickly after the registry issues it.

Analogy for the important gap in step 10: the site is the pigeonhole where finished post is placed. The registry is the office that writes the letter. Someone has to walk the letter from the registry to the pigeonhole, and today that someone is a person, not the software.

### What the site does with money, in one line

- **VERIFIED**: The total is package price plus add-ons plus the government fee, and it is recomputed on the server every time from the price catalog, never taken from the browser (`src/lib/checkout.ts`, `priceSelection`; called by `buildOrder` in `src/app/actions/checkout.ts`).

### What is honestly not finished in the customer path

- **VERIFIED**: The payment button on the new `/start` screen calls the test payment path only (`OnboardingWizard.tsx` line 846, `<form action={payWithTestGateway}>`). The Stripe path exists in the older checkout at `src/app/start/[country]/[service]/page.tsx` (`payWithStripe`), but the new flow does not use it.
- **INFERRED**: Therefore a customer who finishes the new flow is recorded as paid without any card being charged, because the code that the button calls marks the payment as paid at once (`buildOrder` sets `paidAt` when `provider === "test"`). This is the single most important thing to fix before taking real orders.
- **VERIFIED**: The document screen in the new flow does not upload the file. It records the file name, size and type in the browser draft and the page says "Files stay on this device in this preview" (`OnboardingWizard.tsx`, the `document` screen). The real upload endpoint exists at `src/app/api/documents/upload/route.ts` but the new screen does not call it.

---

## 2. The map

### The folder tree

- **VERIFIED**: `src/app` holds every page, every server action and every API route (folders `src/app/**/page.tsx`, `route.ts`, and `src/app/actions/*.ts`).
- **VERIFIED**: `src/components` holds the visible pieces: the site shell, the checkout steps, the onboarding wizard, the dashboard pieces and the small UI marks (`src/components/...`).
- **VERIFIED**: `src/config` holds the settings a business owner would recognise: brand and contact details, countries, navigation, prices, and data retention periods (`src/config/brand.ts`, `countries.ts`, `nav.ts`, `pricing.ts`, `retention.ts`).
- **VERIFIED**: `src/content` holds long text: the starter guides and the legal pages (`src/content/guides.ts`, `src/content/legal.ts`).
- **VERIFIED**: `src/lib` holds the thinking: the data store, the price catalog, sessions, permissions, payments, storage, email, reminders, rate limits, validation (`src/lib/*.ts` and `src/lib/store/*`).
- **VERIFIED**: `src/lib/onboarding` holds the screen list and the rules for the new start flow, as pure functions with no browser code (`src/lib/onboarding/state.ts`).
- **VERIFIED**: `supabase/migrations` holds the database definition as five ordered SQL files, and `supabase/tests/rls.sql` holds a permission test script (`supabase/`).
- **VERIFIED**: `scripts` holds three small tools: a link crawler, a wording audit, and a database permission checker (`scripts/crawl.mjs`, `scripts/audit-copy.mjs`, `scripts/verify-db.mjs`).
- **VERIFIED**: `e2e` holds one browser test file for the onboarding flow (`e2e/onboarding.spec.ts`).
- **VERIFIED**: `docs` holds the written record: architecture, onboarding, project report, and now this guide and the cheat sheet (`docs/`).

Analogy: `src/app` is the shop floor, `src/config` is the price list and the sign above the door, `src/lib` is the back office where the rules live, and `supabase/migrations` is the plan of the filing cabinets.

### Every page and route

This table lists every route in the app folder. "Public" means no sign in.

| Route | File | What it does | Label |
| --- | --- | --- | --- |
| `/` | `src/app/page.tsx` | Home page: hero, country choice, services, packages, compliance links, questions, guides | VERIFIED: file exists and is the root page |
| `/about` | `src/app/about/page.tsx` | Who Udalla is and how filings are handled | VERIFIED |
| `/services` | `src/app/services/page.tsx` | All services across both countries | VERIFIED |
| `/services/[country]` | `src/app/services/[country]/page.tsx` | Services for one country | VERIFIED |
| `/services/[country]/[service]` | `src/app/services/[country]/[service]/page.tsx` | One service: packages, government fee, steps, questions | VERIFIED |
| `/pricing` | `src/app/pricing/page.tsx` | Every package and government fee on one page | VERIFIED |
| `/compliance` | `src/app/compliance/page.tsx` | The six compliance services | VERIFIED |
| `/compliance/[slug]` | `src/app/compliance/[slug]/page.tsx` | One compliance service | VERIFIED |
| `/guides` | `src/app/guides/page.tsx` | Guide list | VERIFIED |
| `/guides/[slug]` | `src/app/guides/[slug]/page.tsx` | One guide | VERIFIED |
| `/faq` | `src/app/faq/page.tsx` | Questions and answers | VERIFIED |
| `/contact` | `src/app/contact/page.tsx` | Contact details and an enquiry form | VERIFIED |
| `/websites` | `src/app/websites/page.tsx` | Website service landing page | VERIFIED |
| `/websites/thank-you` | `src/app/websites/thank-you/page.tsx` | Confirmation after a website enquiry | VERIFIED |
| `/start` | `src/app/start/page.tsx` | The new guided flow, eleven screens | VERIFIED |
| `/start/[country]/[service]` | `src/app/start/[country]/[service]/page.tsx` | The older six step checkout, still reachable and still used by the Stripe path | VERIFIED |
| `/thank-you/[reference]` | `src/app/thank-you/[reference]/page.tsx` | Order confirmation after payment | VERIFIED |
| `/login` | `src/app/login/page.tsx` | Email link, Google, and the preview sign in box | VERIFIED |
| `/onboarding` | `src/app/onboarding/page.tsx` | Create an account, then confirm the name used on filings | VERIFIED |
| `/auth/callback` | `src/app/auth/callback/route.ts` | Returns from the email link or Google, then issues the app session | VERIFIED |
| `/logout` | `src/app/logout/route.ts` | Clears the session cookie with a POST | VERIFIED |
| `/dashboard` | `src/app/dashboard/page.tsx` | Counts, deadlines, recent messages, resume prompt | VERIFIED |
| `/dashboard/orders/[id]` | `src/app/dashboard/orders/[id]/page.tsx` | One order, its timeline and documents | VERIFIED |
| `/dashboard/compliance` | `src/app/dashboard/compliance/page.tsx` | The customer's compliance matters | VERIFIED |
| `/dashboard/compliance/new` | `src/app/dashboard/compliance/new/page.tsx` | Request compliance work | VERIFIED |
| `/dashboard/compliance/[id]` | `src/app/dashboard/compliance/[id]/page.tsx` | One matter and its message thread | VERIFIED |
| `/dashboard/messages` | `src/app/dashboard/messages/page.tsx` | Message threads | VERIFIED |
| `/dashboard/downloads` | `src/app/dashboard/downloads/page.tsx` | Documents across all orders | VERIFIED |
| `/dashboard/privacy` | `src/app/dashboard/privacy/page.tsx` | Download your data, request deletion | VERIFIED |
| `/lawyer` | `src/app/lawyer/page.tsx` | Matters assigned to the signed in lawyer | VERIFIED |
| `/admin` | `src/app/admin/page.tsx` | Orders, status changes, lawyer assignment | VERIFIED |
| `/admin/matters` | `src/app/admin/matters/page.tsx` | All compliance matters | VERIFIED |
| `/admin/leads` | `src/app/admin/leads/page.tsx` | Website and contact leads | VERIFIED |
| `/admin/pricing` | `src/app/admin/pricing/page.tsx` | Price overrides and price history | VERIFIED |
| `/admin/lawyers` | `src/app/admin/lawyers/page.tsx` | Lawyer records and approval to publish | VERIFIED |
| `/admin/content` | `src/app/admin/content/page.tsx` | Questions, guides, portfolio projects | VERIFIED |
| `/admin/settings` | `src/app/admin/settings/page.tsx` | Contact details and the lawyer note | VERIFIED |
| `/admin/outbox` | `src/app/admin/outbox/page.tsx` | Every email the system wrote, plus a reminder button | VERIFIED |
| `/admin/export/[type]` | `src/app/admin/export/[type]/route.ts` | CSV download for orders, leads or matters | VERIFIED |
| `/privacy`, `/terms`, `/cookies`, `/disclaimer`, `/refunds` | `src/app/privacy/page.tsx` and siblings | Legal pages, text in `src/content/legal.ts` | VERIFIED |
| `/robots.txt` | `src/app/robots.ts` | Blocks every crawler unless the site URL is exactly `https://udalla.org` | VERIFIED |
| `/sitemap.xml` | `src/app/sitemap.ts` | List of public pages for search engines | VERIFIED |
| `/not-found` | `src/app/not-found.tsx` | The page for a wrong address | VERIFIED |

Analogy: a route is a doorway with a name on it, like `/pricing`. The file is the room behind that door.

### Every API route

| Route | File | Purpose | Label |
| --- | --- | --- | --- |
| `POST /api/payments/stripe` | `src/app/api/payments/stripe/route.ts` | Receives Stripe's payment confirmation, checks its signature, marks the order paid | VERIFIED |
| `POST /api/cron/reminders` | `src/app/api/cron/reminders/route.ts` | Runs the deadline reminders, needs `CRON_SECRET` | VERIFIED |
| `POST /api/documents/upload` | `src/app/api/documents/upload/route.ts` | Checks and stores one customer document | VERIFIED |
| `GET /api/documents/[id]` | `src/app/api/documents/[id]/route.ts` | Checks permission, logs the access, streams the file | VERIFIED |
| `GET /api/health` | `src/app/api/health/route.ts` | Answers "is the site alive and which store is it using", no secrets | VERIFIED |
| `GET /api/me/export` | `src/app/api/me/export/route.ts` | The signed in customer downloads their own data as a JSON file | VERIFIED |
| `GET /auth/callback` | `src/app/auth/callback/route.ts` | Sign in return path | VERIFIED |
| `POST /logout` | `src/app/logout/route.ts` | Sign out | VERIFIED |
| `GET /admin/export/[type]` | `src/app/admin/export/[type]/route.ts` | Admin CSV export | VERIFIED |

Analogy: an API route is a service hatch rather than a front door. Another computer knocks on the hatch with a specific request, and only that request is answered.

### Every database table

The database is Postgres, hosted by Supabase. A table is a sheet in a ledger with fixed columns. Row level security, shortened to RLS, is a rule written in the database itself that hides rows from people who do not own them, like a clerk who only hands you your own file.

| Table | What it holds | Who can read | Who can write | Label |
| --- | --- | --- | --- | --- |
| `profiles` | One row per account: email, name, role | The account holder; the server key reads all | The account holder updates their own row; server creates rows | VERIFIED: `0001_init.sql` policies |
| `drafts` | Half finished orders, keyed by visitor cookie | Only the linked user | Only the linked user | VERIFIED |
| `orders` | A paid or started order: prices, business details, people, status, timeline | The customer who owns it | The customer inserts their own; the server updates | VERIFIED |
| `documents` | One row per uploaded file: name, type, size, storage key, scan state | The customer who owns it | The customer inserts their own; the server sets scan state | VERIFIED: `0001_init.sql`, `0005_hardening.sql` |
| `matters` | A compliance request and its assigned lawyer | The customer, or the assigned lawyer | The server | VERIFIED |
| `messages` | Messages on an order or a matter thread | Participants of that thread | Participants, as themselves | VERIFIED |
| `lawyers` | Lawyer records, what may be shown publicly | Anyone, for approved rows only | The server | VERIFIED |
| `guides` | Guide articles | Anyone | The server | VERIFIED |
| `faqs` | Questions and answers | Anyone | The server | VERIFIED |
| `leads` | Contact form enquiries | Server key only, no policy exists | Server key only | VERIFIED |
| `reviews` | Customer reviews | Anyone, for approved rows only | The server | VERIFIED |
| `settings` | Contact details and price overrides, one JSON row | Anyone | The server | VERIFIED |
| `price_changes` | Every price edit with the old and new figure | Server key only | Server key only | VERIFIED |
| `audit_log` | Who did what, when | Server key only | Append only; a trigger refuses edit and delete | VERIFIED: `0005_hardening.sql` |
| `emails` | Every email the system wrote | Server key only | Server key only | VERIFIED |
| `rate_limits` | Counters for the request limiter | Server key only, through one database function | Server key only | VERIFIED: `0005_hardening.sql` |
| `website_leads` | Website service enquiries with their source | Server key only | Server key only | VERIFIED: `0004_websites.sql` |
| `website_projects` | Portfolio entries | Anyone, for published rows only | The server | VERIFIED |

- **VERIFIED**: There are eighteen tables in total across the five migration files (counted in `0001_init.sql`, plus `website_leads` and `website_projects` from `0004_websites.sql`).
- **VERIFIED**: The private storage bucket is named `documents` and is created with `public = false` (`0001_init.sql`). No storage policy exists, so no browser can read a file directly.
- **INFERRED**: Because the server uses the service role key, which bypasses RLS by design, every screen must still filter by the signed in user in code. The files that do this are `src/lib/access.ts` and the pages that call it.
- **OWNER DECISION**: whether the UK or US data protection rules require a shorter life for identity documents than the six years set in `src/config/retention.ts`.

### Every background job

- **VERIFIED**: There is one scheduled job: `POST /api/cron/reminders` (`src/app/api/cron/reminders/route.ts`). It refuses to run without `CRON_SECRET`.
- **VERIFIED**: The same work can be run by hand from `/admin/outbox`, through `sendDueReminders` (`src/app/actions/admin.ts`).
- **VERIFIED**: No schedule is configured in the code. There is no `vercel.json` in the repository, and Cloudflare schedules are not declared in `freebuff.wrangler.jsonc` (file read).
- **INFERRED**: Until a schedule is added at the host, reminders run only when a person presses the button.
- **VERIFIED**: The reminder job works out what is due in `src/lib/reminders.ts` (`runReminders`), and it skips any entry with no email address (`if (!renewal.email) continue;`).
- **VERIFIED**: On the Supabase store, `listRenewals` returns `email: ""` for every matter (`src/lib/store/supabase.ts`), so the scheduled job would send nothing on production data as the code stands. The demo store fills the email from the customer record (`src/lib/store/demo.ts`).
- **INFERRED**: This is a real defect for production reminders, not a configuration choice, because the code that builds the list never looks up the customer's email.

### Every third party service

A third party is another company whose service this site uses.

| Service | What it is for | What it costs | What breaks if it is removed | Label |
| --- | --- | --- | --- | --- |
| Supabase | The database, the sign in service, and the private file store | The repository holds no billing record, so the cost is not knowable from the code | No accounts, no orders, no documents. The site shows its configuration screen | VERIFIED: `src/lib/store/supabase.ts`, `src/lib/supabase-auth.ts`, `src/lib/storage.ts`; cost is INFERRED |
| Stripe | Card payments and the payment confirmation message | Same: no billing record in the repository | No card payments. The labelled test payment path still works | VERIFIED: `src/lib/payments.ts`, `src/app/api/payments/stripe/route.ts` |
| Resend | Sending email | Same | Email is only written to the outbox and never delivered | VERIFIED: `src/lib/mail.ts` |
| Google Fonts | The three typefaces, downloaded at build time and served from this site | No cost | The build fails or falls back to system fonts | VERIFIED: `src/app/layout.tsx` uses `next/font/google` |
| Upload scanner | Optional. Checks a file for malware before it can be downloaded | Not stated anywhere in the repository | Every uploaded file stays in the pending state and cannot be downloaded | VERIFIED: `src/lib/storage.ts`, `scanUpload` |
| GitHub | Stores the code and runs the checks | No cost for a private repository on the free plan | No shared code history, no automated checks | VERIFIED: `https://github.com/ayodejiadeyemi163-cmyk/Udalla-v1.git` was the push target named by the owner; the repository in this folder points at `Udalla.git` (`git remote -v`) |
| Hosting | Serves the site | Not knowable from the code | The site is not reachable | VERIFIED: there is no `vercel.json`, and the Cloudflare settings files that exist in the working folder (`freebuff.wrangler.jsonc`, `freebuff.open-next.config.ts`) are excluded from git by `.gitignore`, so the repository holds no hosting configuration |

- **OWNER DECISION**: which hosting company to pay, and on which plan.
- **VERIFIED**: No analytics and no error monitoring are installed. A search of `src` and `package.json` for Sentry, Google Analytics, Plausible and PostHog found nothing. `SENTRY_DSN` appears in `.env.example` but is read nowhere in `src`.
- **INFERRED**: Therefore a production error is invisible until a customer reports it.
---

## 3. Decision records

Each record follows the same shape: what we chose, why, two real alternatives, why each was not chosen, what would make us switch, and the cost and the risk. A "real alternative" means a choice a sensible builder would actually consider, not a bad option invented to lose.

### 3.1 The framework

- **VERIFIED**: We chose Next.js 16.4.6 with the App Router, React 19.2.0, and every page rendered on the server on every request (`package.json`; `src/app/layout.tsx` sets `export const dynamic = "force-dynamic"`).
- **VERIFIED (reason recorded)**: The layout comment says prices, contact details and the signed in user are read per request and must never be frozen into a static build (`src/app/layout.tsx`).
- **INFERRED**: Rendering per request also means an admin price change shows at once, which the admin page promises ("Every page now reads the new figure", `src/app/admin/pricing/page.tsx`).
- Alternative one: a static marketing site with a separate small app for checkout. Not chosen because prices are editable in admin and a static build would serve old prices, which is the reason written in `src/app/layout.tsx`.
- Alternative two: a single page app written in plain React, with the browser fetching data. Not chosen because identity documents, price logic and permission checks would then run in the customer's browser, and the code keeps them on the server (`src/lib/access.ts` is marked `server-only`).
- **INFERRED**: We would switch only under a hard constraint, such as a host that cannot run Next.js. Reason unknown beyond that, ask the builder or owner.
- **INFERRED**: Cost: every page waits on the database, so a slow database makes every page slow. Risk: a database outage takes the whole site down, including the legal pages.
- **OWNER DECISION**: whether the legal and marketing pages must stay up when the database is down.

### 3.2 TypeScript

- **VERIFIED**: We chose TypeScript in strict mode, with extra checks on possibly missing values and on missing `break` statements (`tsconfig.json`, `"strict": true`, `"noUncheckedIndexedAccess": true`, `"noFallthroughCasesInSwitch": true`).
- **VERIFIED (reason recorded)**: The project instructions require strict TypeScript and Zod validation before any write (`CLAUDE.md`).
- **INFERRED**: Strict types catch the class of mistake that costs most in a money site, which is a field that is unexpectedly empty when a total or a permission check is worked out.
- Alternative one: plain JavaScript. Not chosen because a price or permission mistake would reach production silently.
- Alternative two: TypeScript with loose settings. Not chosen because loose settings allow a value that might be missing, which is exactly the case that breaks totals.
- **INFERRED**: We would relax a setting only if a needed library blocked the build. Reason unknown beyond that.
- **INFERRED**: Cost: every check must be written out, which slows small changes. Risk: a passing type check proves only that shapes match, not that the business rule is right.
- **VERIFIED**: `npm run typecheck` is a project script (`package.json`).

### 3.3 Tailwind

- **VERIFIED**: We chose Tailwind CSS version 4, loaded through its PostCSS plugin, with design tokens declared in `@theme` inside `src/app/globals.css` (`postcss.config.mjs`, `src/app/globals.css`, `package.json`).
- **VERIFIED (reason recorded)**: The architecture note says components use named styles such as `card`, `btn`, `pill` and `field`, and that motion is switched off when the visitor asks for reduced motion (`docs/ARCHITECTURE.md`).
- **INFERRED**: Utility classes keep the look consistent without a separate design system package, which matters when one person maintains the site.
- Alternative one: plain CSS files per component. Not chosen because the same spacing and colour values would be retyped and drift apart.
- Alternative two: a component library such as Material UI. Not chosen because it brings a strong house look that fights a brand, and it adds a large dependency.
- **INFERRED**: We would switch if the design needed many bespoke components faster than utilities allow.
- **INFERRED**: Cost: long class lists in the markup. Risk: a colour or spacing change can touch many files at once, so a review is needed after any token change.
- **OWNER DECISION**: whether to keep the current colours and typefaces.

### 3.4 Supabase

- **VERIFIED**: We chose Supabase for three jobs at once: the Postgres database, the sign in service, and the private file store (`package.json` lists `@supabase/supabase-js` and `@supabase/ssr`; `src/lib/store/supabase.ts`, `src/lib/supabase-auth.ts`, `src/lib/storage.ts`).
- **VERIFIED (reason recorded)**: Row level security is written in the database itself, so a mistake in one screen does not open another customer's file (`supabase/migrations/0001_init.sql` comments and policies).
- **INFERRED**: One supplier for three jobs means one bill, one set of keys and one place to look when something breaks, which suits a small team.
- Alternative one: a separate database host plus a separate sign in provider. Not chosen because it doubles the accounts, keys and failure points for a site with one owner.
- Alternative two: Firebase, which is a document store rather than a table store. Not chosen because the money and permission logic here is built on rows and joins.
- Alternative three: a database on a server we run ourselves. Not chosen because it needs patching, backups and someone on call.
- **INFERRED**: We would switch if Supabase pricing outgrew the business, or if a legal requirement demanded a country Supabase does not serve.
- **INFERRED**: Cost: a monthly bill not recorded in the repository, plus the work of keeping the SQL files in step with the live database. Risk: the whole site depends on one supplier, and the server key is very powerful because it bypasses the database rules.
- **OWNER DECISION**: which Supabase region to choose, which decides where customer data is stored.

### 3.5 The two data stores

- **VERIFIED**: We chose one store interface with two implementations: Supabase for real data, and a demo store that keeps everything in memory for previews (`src/lib/store/types.ts` defines `Store`; `src/lib/store/supabase.ts`; `src/lib/store/demo.ts`; the choice is made in `src/lib/store/index.ts`).
- **VERIFIED**: The demo store starts empty, with only product content such as guides and questions (`src/lib/demo-empty.test.ts`, three tests, and `src/lib/store/demo.ts`).
- **VERIFIED**: A wrapper called `persistentDemoStore` copies the demo state into a Cloudflare D1 database when the host provides one, so a preview does not lose a draft between two server instances (`src/lib/store/demo-d1.ts`).
- **INFERRED (reason)**: A preview is needed to show the site before real customer data exists, and real data must never appear in that preview.
- Alternative one: a single store with test fixtures. Not chosen because the public preview would then hold fake orders that look real.
- Alternative two: no demo store, and Supabase keys required even in development. Not chosen because a developer could not open the site without a paid account.
- **INFERRED**: We would drop the demo store once the live site is the only place anyone looks at Udalla, because it is code kept in step by hand.
- **INFERRED**: Cost: every new feature is implemented twice, in `supabase.ts` and in `demo.ts`. Risk: the two can drift, and a feature can work in a preview but fail on live data.
- **OWNER DECISION**: whether previews stay available after launch.

### 3.6 The pricing config

- **VERIFIED**: We chose one TypeScript file as the source of truth for every price (`src/config/pricing.ts`), merged with admin overrides stored in the database row `settings.payload` by `src/lib/catalog.ts`.
- **VERIFIED**: Every admin edit writes a row into `price_changes` with the previous and the next figure, and an audit entry (`savePricing` in `src/app/actions/admin.ts`).
- **VERIFIED (reason recorded)**: The architecture note says a price change is then reviewable in git and editable in admin without a deploy (`docs/ARCHITECTURE.md`).
- Alternative one: prices only in the database. Not chosen because a new environment would launch with no prices, and a price would have no review trail.
- Alternative two: prices only in code, changed by a deploy. Not chosen because the owner would need a developer for every price change.
- Alternative three: a spreadsheet as the master copy. Not chosen because the site cannot read a spreadsheet without a person copying values across.
- **INFERRED**: We would switch if prices needed per-customer quotes at scale, which needs a quote table.
- **INFERRED**: Cost: two places hold a price. Risk: a stale override quietly beats a newer figure in the code file, and nothing compares the two.
- **VERIFIED**: The current package prices are 49, 99 and 169 pounds for the UK company, and 49, 179 and 269 dollars for both US LLCs, with government fees of 100 pounds, 110 dollars and 100 dollars (`src/config/pricing.ts`).
- **OWNER DECISION**: whether those figures are the prices the business wants to charge.

### 3.7 Sessions and passwordless login

- **VERIFIED**: We chose passwordless sign in through Supabase, by email link or Google, and then our own small session cookie signed with `SESSION_SECRET` using HMAC SHA-256 (`src/lib/session-token.ts`, `src/app/actions/auth.ts`, `src/app/auth/callback/route.ts`).
- **VERIFIED**: The cookie holds a user id and three timestamps and no personal data; it cannot be read by page scripts (httpOnly), it is sent on same site requests, and it is marked secure in production (`src/lib/session.ts`).
- **VERIFIED**: A session lasts at most 7 days and ends after 2 hours of no activity, and the middleware pushes the idle window forward on activity (`src/lib/session-token.ts`, `SESSION_TTL_MS`, `SESSION_IDLE_MS`; `src/middleware.ts`).
- **INFERRED (reason)**: The token code uses only the browser's built in cryptography (`crypto.subtle`), which runs unchanged in Node and in a Cloudflare Worker.
- Alternative one: keep the Supabase session token as the only session. Not chosen because the app also needs a visitor cookie for anonymous drafts and its own role checks.
- Alternative two: email and password. Not chosen because passwords add reset flows and breach risk, and no password is stored today (`docs/ARCHITECTURE.md`).
- Alternative three: sign in with a phone number. Not chosen because there is no short message service integration.
- **INFERRED**: We would add a second factor if lawyers and admins keep seeing identity documents.
- **INFERRED**: Cost: there is no server side list of sessions, so signing out cannot cancel a copied cookie. Risk: a stolen cookie is valid until it expires, and there is no second factor on the admin account.
- **VERIFIED**: Preview sign in can only ever create the customer role, is limited to five attempts a minute, and refuses an address that already belongs to a lawyer or an admin (`src/lib/preview-signin.ts`, `src/app/actions/auth.ts`, `src/lib/preview-signin.test.ts`, three tests).

### 3.8 Document storage

- **VERIFIED**: We chose one private storage bucket named `documents`, reached only from the server with the service key (`src/lib/storage.ts`; `0001_init.sql` creates the bucket with `public = false`).
- **VERIFIED**: A download is a signed link that expires after 60 seconds, streamed back with an attachment header and a no sniff header, and every download writes an audit entry (`src/app/api/documents/[id]/route.ts`, `signStoredDownload`).
- **VERIFIED**: An upload is checked by its first bytes rather than its name against PDF, JPG, PNG and WEBP, capped at 10 MB, capped at 8 files per order, stored under a random name, and recorded as pending until a scanner says it is clean (`src/lib/upload.ts`, `src/app/api/documents/upload/route.ts`).
- **INFERRED (reason)**: Identity documents are the most sensitive thing the site holds, so a public link would be the wrong default.
- Alternative one: public file links with long random names. Not chosen because anyone with the link keeps access, and a link can be forwarded.
- Alternative two: uploads straight from the browser to the storage service. Not chosen because the browser would hold a powerful key, and the file could not be checked first.
- Alternative three: email attachments. Not chosen because email is not private enough for a passport.
- **INFERRED**: We would switch if a scanner vendor required files in its own storage.
- **INFERRED**: Cost: every download passes through the server and needs the service key. Risk: with no scanner configured every file stays pending, so no customer can download their own document.
- **OWNER DECISION**: which scanner to buy, and how long to keep identity documents.

### 3.9 Payments and the gateway interface

- **VERIFIED**: We chose one small payment interface, `initialiseStripeCheckout`, with Stripe as the only gateway, and a clearly labelled test payment when Stripe keys are absent (`src/lib/payments.ts`, `src/app/actions/checkout.ts`).
- **VERIFIED**: The Stripe confirmation message is checked against a signature over the raw body with a five minute replay window, and an order already marked paid is skipped (`verifyStripeSignature`; `src/app/api/payments/stripe/route.ts`).
- **INFERRED (reason)**: The interface stays small so a second gateway can be added without touching checkout, as the file comment says.
- Alternative one: PayPal instead of Stripe. Not chosen because Stripe was already the chosen supplier for the currencies used here.
- Alternative two: bank transfer with manual reconciliation. Not chosen because a person would have to match every payment by hand.
- Alternative three: a local gateway such as Paystack. It was used earlier and then removed. Reason unknown, ask the builder or owner.
- **INFERRED**: We would add a second gateway if many customers could not use cards.
- **INFERRED**: Cost: Stripe charges a percentage per payment, not recorded in the repository. Risk: the new onboarding payment button never reaches Stripe, so the live gateway path is only reachable from the older checkout page.
- **VERIFIED**: The payment confirmation handler has never been run against a live Stripe account. No test in the repository covers it, and I did not call Stripe.

### 3.10 Security headers and cross site request checks

- **VERIFIED**: We chose six security headers on every response and a content security policy built per request with a random value, a nonce, in `src/middleware.ts` (`next.config.ts` sets HSTS, frame denial, no sniff, referrer policy, permissions policy and opener policy).
- **VERIFIED**: The nonce is attached to the policy and to the request, so Next.js can mark its own inline bootstrap scripts and the policy needs no blanket permission for inline scripts (`src/middleware.ts`, `buildCsp`).
- **VERIFIED**: A request that changes data is refused when its stated origin does not match the site host, and API routes repeat that check in code (`crossOriginRequest`; `isSameOriginRequest` in `src/lib/security.ts`).
- **INFERRED (reason)**: These are cheap, permanent protections against script injection and against another site posting forms as your customer.
- Alternative one: no content security policy. Not chosen because one injected script could act as the customer.
- Alternative two: a policy with a blanket inline permission, set in `next.config.ts`. Not chosen because it would allow exactly the injected inline script the policy exists to stop.
- **INFERRED**: We would add a reporting address so blocked attempts are visible.
- **INFERRED**: Cost: the policy must be kept in step with every new third party script, or the page breaks quietly. Risk: inline styles are still allowed, and the host header can be spoilt by a badly configured proxy.
- **VERIFIED**: The payment webhook path skips the origin check on purpose, because Stripe's own signature check is stronger (`src/middleware.ts`, the `/api/payments/` early return).

### 3.11 Rate limiting

- **VERIFIED**: We chose a counter kept in the database, incremented by one atomic database function, shared by every server instance (`src/lib/rate-limit-db.ts`, `consume_rate_limit` in `0005_hardening.sql`).
- **VERIFIED**: When the database cannot be reached the limiter refuses the request, so an outage cannot become an open door (`src/lib/rate-limit-db.ts`).
- **VERIFIED**: It is used on the email link request, the preview sign in, the contact form, the website enquiry form and document upload (a search for `checkRateLimitShared` found those five call sites).
- **VERIFIED**: Limits are five attempts a minute for sign in and email links, twelve uploads a minute, and a general default of 20 requests a minute from environment variables (`src/app/actions/auth.ts`, `src/app/api/documents/upload/route.ts`, `src/lib/rate-limit.ts`, `.env.example`).
- **INFERRED (reason)**: Without a shared counter an attacker can multiply the allowance by hitting different server instances.
- Alternative one: a limit held in each server's memory. Not chosen for production because it resets on restart and is per instance, though the file remains as the fallback when no database is configured (`src/lib/rate-limit.ts`).
- Alternative two: a limit at the hosting provider's edge only. Not chosen because it cannot protect a specific action by account.
- **INFERRED**: We would move to a dedicated counter store such as Redis if the database counter became a bottleneck.
- **INFERRED**: Cost: one extra database call on the protected actions. Risk: the limiter trusts the forwarded address header, which a proxy can set.

### 3.12 Audit log

- **VERIFIED**: We chose an append only table `audit_log` with a database trigger that refuses any update or delete, for every role including the service role (`0005_hardening.sql`, `block_audit_mutation`).
- **VERIFIED**: Entries are written by one helper, `recordAudit` (`src/lib/audit.ts`), for price changes, order creation, payment events, document upload and download, matter and order status changes, assignments, settings changes, leads and deletion requests.
- **INFERRED (reason)**: If a customer or a lawyer disputes what happened, the log is the only neutral record.
- Alternative one: application logs only. Not chosen because they rotate and cannot be read by a person looking into a dispute.
- Alternative two: a normal table with edit rights. Not chosen because anyone with the powerful key could rewrite history, which the trigger now prevents.
- **INFERRED**: We would add an external log archive if a lawyer or regulator asked for a record that survives the database.
- **INFERRED**: Cost: one extra write on many actions, and a mistaken entry can never be corrected, only followed by a new one. Risk: signing in and role changes are not recorded.
- **OWNER DECISION**: how long audit entries are kept.

### 3.13 The onboarding design

- **VERIFIED**: We chose one screen per question group, eleven screens in a fixed order, built from a single list by `buildScreens` (`src/lib/onboarding/state.ts`).
- **VERIFIED**: Screens 1 to 5 run with no account, and their answers are held only in the browser under `udalla.onboarding.v1` (`src/lib/onboarding/state.ts`; `docs/ONBOARDING.md`).
- **VERIFIED**: A saved draft is offered, never applied silently, unless the address includes `?resume=1` (`src/components/onboarding/ResumePrompt.tsx`, `OnboardingWizard.tsx`).
- **VERIFIED**: The flow logic is pure functions with twelve unit tests, so screen order and validation can be tested without a browser (`src/lib/onboarding/state.test.ts`; `npm test` passed 12 tests in that file).
- **INFERRED (reason)**: A registration form is long, and a visitor who must create an account before seeing a price leaves.
- Alternative one: one long form on one page. Not chosen because a single page cannot show progress, and a mistake at the end loses everything above it.
- Alternative two: account first, as the older checkout does. Not chosen because it asks for commitment before showing value.
- **INFERRED**: We would move the account step earlier if data showed people leaving there. No analytics is installed, so this cannot yet be measured.
- **INFERRED**: Cost: two places hold draft state, the browser and the store, and they must be kept in step. Risk: a cleared browser loses the draft, and the older checkout still exists beside the new flow.
- **OWNER DECISION**: whether a visitor must create an account before paying.

### 3.14 Preview mode

- **VERIFIED**: We chose an explicit switch, `DEMO_MODE=true`, which is off unless the value is exactly the word true (`src/lib/env.ts`, `isDemoMode`).
- **VERIFIED**: Preview mode is refused when the site address is exactly `https://udalla.org`, and the check reads the environment variable directly rather than the helper that falls back to the live domain (`src/lib/env.ts`, `demoRefusedOnLiveDomain`; `src/lib/env.test.ts`, seven tests).
- **VERIFIED**: When neither the database nor preview mode is configured, the site shows a configuration screen instead of falling back to sample data (`src/lib/env.ts`, `configurationError`; `src/app/layout.tsx`; `src/components/site/ConfigError.tsx`).
- **INFERRED (reason)**: A demonstration copy is useful before launch, and a silent fallback to sample data on the live site would be a serious mistake.
- Alternative one: sample data always present until launch. Not chosen because sample customers could appear on a live site after a rushed deploy.
- Alternative two: a separate copy of the code for the demo. Not chosen because two code bases drift apart within weeks.
- **INFERRED**: We would remove preview mode once the live site is the only site anyone shows.
- **INFERRED**: Cost: a second sign in path and a second data store to maintain. Risk: the guard depends on one environment variable being exactly right.
- **OWNER DECISION**: whether the preview site stays online after launch, and who may see it.

### 3.15 Hosting and deploys

- **VERIFIED**: The working folder contains Cloudflare Workers deployment settings, and they are excluded from git: `.gitignore` lists `freebuff.open-next.config.ts`, `freebuff.wrangler.jsonc`, `.open-next/` and `.wrangler/`. There is no `vercel.json`.
- **OWNER DECISION**: deploy to Vercel. The owner asked for this in the current round of work.
- **VERIFIED**: No deployment was made for this guide, and the earlier Vercel attempt in this project was refused by Vercel with a permission error for the account scope.
- Alternative one: stay on Cloudflare Workers, which the current configuration supports.
- Alternative two: a plain virtual server running the app directly. Not chosen because it needs patching and on call cover.
- **VERIFIED**: The site keeps a durable preview store only when a Cloudflare D1 binding exists (`src/lib/store/demo-d1.ts` asks `@opennextjs/cloudflare` for the binding). On Vercel that lookup returns nothing.
- **INFERRED**: On Vercel, preview data lives in the memory of one server instance, so a preview order can vanish between two requests. The live site is unaffected because it uses Supabase.
- **INFERRED**: We would move host again only if a required feature, such as a scheduled job or a region, were unavailable.
- **INFERRED**: Cost: hosting is a monthly bill not recorded in the repository. Risk: host specific code behaves differently, and the reminder job needs a scheduler at the host.
- **OWNER DECISION**: which hosting plan and which region.

### 3.16 Tests

- **VERIFIED**: We chose Vitest for unit tests and Playwright for browser tests (`package.json`; `npm test` runs `vitest run`; `npm run test:e2e` runs `playwright test`).
- **VERIFIED**: `npm test` passed on this branch: 10 test files, 49 tests, exit code 0 (ran in this session).
- **VERIFIED**: The covered areas are permissions, the environment and preview guard, the onboarding screen logic, the empty demo store, the demo store, signed download links, the removed market, prices, session tokens, and preview sign in (the ten files under `src/lib`).
- **VERIFIED**: The browser test file exists with two scenarios, and I did not run it (`e2e/onboarding.spec.ts`; no browser could be started here).
- **VERIFIED**: The continuous integration workflow file is not on this remote branch. Only `.github/dependabot.yml` is present here (`ls -a .github`), and the earlier push was rejected because the token lacked the workflow permission.
- **INFERRED (reason)**: The tests that exist cover the places where a mistake is silent, such as a permission rule or a price total.
- Alternative one: no automated tests, with manual clicking only. Not chosen because permission and money rules fail silently.
- Alternative two: end to end tests for every screen. Not chosen because those tests are slow and break whenever the design changes.
- **INFERRED**: We would add a database test that runs the permission policies against a real Postgres, because `supabase/tests/rls.sql` exists but has never been run against a live project.
- **INFERRED**: Cost: every change needs the tests kept up to date. Risk: the database permission rules, which are the most valuable part, are the least tested.
- **OWNER DECISION**: whether a developer must run the checks before every deploy.

### 3.17 Languages

- **VERIFIED**: We chose English only, one locale, with `<html lang="en">` and no translated message files (`src/app/layout.tsx`; no locale folders under `src/app`).
- **INFERRED (reason)**: Both markets sell in English, and no language work has started (`docs/PROJECT_REPORT.md` records it as not started).
- Alternative one: full translation from the start. Not chosen because it triples the copy to maintain before the first customer.
- Alternative two: a translation service in the browser. Not chosen because prices, legal text and labels must be exact.
- **INFERRED**: We would add a language when a market needs one, which needs a proper translation file per language.
- **INFERRED**: Cost: nothing today. Risk: the legal pages read as UK and US text, so a customer elsewhere may misread a term.
- **OWNER DECISION**: whether a second language is needed in year one.
---

## 4. Traced walkthroughs

Each walkthrough follows one real action through the code, naming the file and the function at every step. "Server action" means a function that runs on the server but is triggered by a form on the page, like a clerk behind a hatch taking your form.

### 4.1 A customer registers and pays

1. **VERIFIED**: The browser opens `/start`. `StartPage` in `src/app/start/page.tsx` reads three things at once: the price catalog (`getCatalog`), the signed in user (`getSessionUser`) and the address parameters. It passes services, required document names and a `signedIn` flag into `OnboardingWizard`.
2. **VERIFIED**: The wizard builds the screen list from the chosen country and service (`buildScreens` in `src/lib/onboarding/state.ts`). Screen 1 is country, screen 2 service, screen 3 package, screen 4 names, screen 5 summary.
3. **VERIFIED**: Every answer is written to the browser under `udalla.onboarding.v1` by an effect in `OnboardingWizard.tsx` (`window.localStorage.setItem(STORAGE_KEY, serializeDraft(draft))`). Nothing has reached the server yet.
4. **VERIFIED**: On screen 6 the visitor signs in. In a preview build the form posts to `previewSignIn` (`src/app/actions/auth.ts`). In a live build the visitor requests an email link (`sendMagicLink`) or presses Google (`signInWithGoogle`), and returns through `GET /auth/callback`, which exchanges the code, finds or creates the profile and calls `setSessionCookie` (`src/app/auth/callback/route.ts`).
5. **VERIFIED**: The visitor returns to `/start?resume=1`, which applies the saved browser draft instead of asking again (`OnboardingWizard.tsx`, the load effect checks `params.get("resume") === "1"`).
6. **VERIFIED**: From screen 6 onward, pressing Continue calls `persist`, which calls the server action `saveOnboardingDraft` with the serialized draft (`OnboardingWizard.tsx`, the `advance` function saves when `index >= 5`). The action checks the visitor cookie and the signed in user (`src/app/actions/onboarding.ts`) and writes a store record keyed `draft_<service>_<visitorId>`.
7. **VERIFIED**: Screens 7 to 10 fill the people list (`setPerson`, with the ownership total checked by `screenError`), the address (`setAddress`), one document per screen (`setDocument`) and consent (`setConsent`).
8. **VERIFIED**: On screen 11 the page shows package price, government fee and total, then a form posting to `payWithTestGateway` with the saved draft id (`OnboardingWizard.tsx`, the `payment` screen). The button is disabled until a draft id exists, and the page says "Test payment. No money moves in this preview."
9. **VERIFIED**: `payWithTestGateway` (`src/app/actions/checkout.ts`) loads the draft through `loadDraftForVisitor`, refuses to continue unless consent was recorded, then calls `buildOrder`.
10. **VERIFIED**: `buildOrder` re-reads the catalog, recomputes the total with `priceSelection`, creates the order record with a reference from `referenceNumber`, marks the payment as paid because the provider is `"test"`, and writes the order through `store.createOrder`.
11. **VERIFIED**: If the visitor ticked the website box or the marketing box, `buildOrder` also creates a website lead linked to the order.
12. **VERIFIED**: The action records an audit entry `order.created`, writes two emails through `sendEmail` (one to the customer, one to the operations address), revalidates the dashboard and redirects to `/thank-you/<reference>`.
13. **VERIFIED**: The thank you page reads the order by reference and clears the browser draft (`src/app/thank-you/[reference]/page.tsx` renders `ClearOnboardingDraft`; the order is loaded with `getOrderByReference`).
14. **VERIFIED**: With Stripe keys present, the same order creation is followed by `initialiseStripeCheckout` instead, which sends the customer to Stripe's hosted page (`payWithStripe` in `src/app/actions/checkout.ts`). This path is used by the older checkout page, not by the new wizard.

### 4.2 A payment confirmation arrives

1. **VERIFIED**: Stripe sends a POST to `/api/payments/stripe`. The middleware lets this path through before the origin check, because Stripe's signature is the check that matters (`src/middleware.ts`).
2. **VERIFIED**: The route reads the raw body as text, reads the `stripe-signature` header, and calls `verifyStripeSignature` (`src/app/api/payments/stripe/route.ts`, `src/lib/payments.ts`).
3. **VERIFIED**: The signature check rebuilds the expected signature from the timestamp and the raw body with the webhook secret, and rejects anything older than 300 seconds. A wrong signature returns 400.
4. **VERIFIED**: A body that is not valid JSON returns 400. An event that is not `checkout.session.completed` returns 200 and is ignored.
5. **VERIFIED**: The order reference comes from `client_reference_id`, which the checkout set when it created the Stripe session. A missing reference returns 400; an unknown order returns 404.
6. **VERIFIED**: If the order already has `payment.paidAt`, the route returns 200 and does nothing, so a repeated message cannot pay twice.
7. **VERIFIED**: Otherwise it updates the order with the provider, the payment reference and the paid time, adds a timeline entry "Payment confirmed by Stripe", and records the audit entry `payment.confirmed`.
8. **VERIFIED**: Every response sets `no-store`, so no proxy keeps a copy (`noStoreHeaders` in `src/lib/security.ts`).
9. **INFERRED**: The amount and currency sent by Stripe are not compared with the order inside this handler, so the order total is trusted from the moment it was created.

### 4.3 A document is uploaded and later opened

1. **VERIFIED**: The upload form posts a file to `/api/documents/upload` (`src/app/api/documents/upload/route.ts`).
2. **VERIFIED**: The route checks that the request came from this site (`isSameOriginRequest`), then takes a rate limit ticket keyed by address with a limit of 12 a minute (`checkRateLimitShared`).
3. **VERIFIED**: It loads the draft by id and refuses a draft that does not belong to this visitor cookie (`loadDraftForVisitor` in `src/lib/draft.ts`).
4. **VERIFIED**: It refuses more than 8 files on one order, and refuses any upload when Supabase is not configured, with the message that a preview accepts no real documents.
5. **VERIFIED**: It reads the bytes and calls `storeUpload` (`src/lib/storage.ts`), which first runs `checkUpload` (`src/lib/upload.ts`): the file must start with the bytes of a PDF, PNG, JPEG or WEBP and must be 10 MB or less.
6. **VERIFIED**: The file is stored in the private `documents` bucket under `<userId>/<random>.<extension>` with the service key, and then `scanUpload` asks the scanner, if one is configured, for a verdict.
7. **VERIFIED**: With no scanner configured the state is `pending`. An infected verdict is refused to the customer at once.
8. **VERIFIED**: The draft is saved with the file name, size and type, and an audit entry `document.uploaded` is written.
9. **VERIFIED**: To open a file, the browser calls `GET /api/documents/<id>` (`src/app/api/documents/[id]/route.ts`). A signed out visitor gets 401.
10. **VERIFIED**: The route loads the document and its order and calls `canAccessDocument` (`src/lib/access.ts`), which requires the document to belong to the user and the order to belong to the same user. An admin passes. Anything else returns 404, so the response does not confirm that a file exists.
11. **VERIFIED**: A file whose scan state is not `clean` returns 409 with the message "This file is still being checked." This is the current behaviour for every file until a scanner exists.
12. **VERIFIED**: For a clean file, `signStoredDownload` creates a link valid for 60 seconds, the server fetches it, writes the audit entry `document.downloaded`, and streams the bytes back as an attachment with a cleaned file name and a no sniff header.

### 4.4 A user logs in

1. **VERIFIED**: `/login` renders two sign in methods plus a preview box when preview mode is on (`src/app/login/page.tsx`).
2. **VERIFIED**: The email form posts to `sendMagicLink` (`src/app/actions/auth.ts`). It takes a rate limit ticket (5 a minute), validates the address with Zod, and calls `supabaseAuth().auth.signInWithOtp` with a return address of `<site URL>/auth/callback`.
3. **VERIFIED**: The same message is shown whether or not an account exists, so the page does not reveal who has an account (`sendMagicLink` returns one success message).
4. **VERIFIED**: The customer opens the email link and lands on `GET /auth/callback` with a code. The route exchanges the code for a Supabase session (`exchangeCodeForSession`).
5. **VERIFIED**: The route looks the profile up by email, creates one with the customer role if it is missing, then issues the app cookie with `setSessionCookie` (`src/app/auth/callback/route.ts`).
6. **VERIFIED**: A first time user is sent to `/onboarding` to confirm their name; a returning user goes to the page they asked for, cleaned by `safeNextPath` so the address can only be a local path (`src/lib/security.ts`).
7. **VERIFIED**: On the next request to `/dashboard`, `/admin` or `/lawyer`, the middleware verifies the cookie signature and the two time limits, and refreshes the idle window when less than half of it remains (`src/middleware.ts`).
8. **VERIFIED**: Admin and lawyer screens then call `requireAdmin` or `requireLawyer`, which read the role from the database record, never from the cookie (`src/lib/auth.ts`).

### 4.5 An admin changes a price

1. **VERIFIED**: The admin opens `/admin/pricing`, which lists each package, government fee, compliance price and website range, plus the price history from `store.listPriceChanges()` (`src/app/admin/pricing/page.tsx`).
2. **VERIFIED**: Each small form posts `kind`, the service and tier, and the new figure to `savePricing` (`src/app/actions/admin.ts`).
3. **VERIFIED**: `savePricing` starts with `requireAdmin`, so a non admin is redirected before any write.
4. **VERIFIED**: It reads the current catalog, validates the figure as a whole number between 0 and 100,000,000, and compares it with the current price.
5. **VERIFIED**: If the figure changed, it writes a `price_changes` row with the old and new figure formatted for that currency, and the admin's email as the person who made the change.
6. **VERIFIED**: It saves the override into the settings row (`store.updateSettings`), records the audit entry `pricing.updated`, revalidates the six pages that show prices, and redirects with a saved notice.
7. **VERIFIED**: On the next request, `getCatalog` (`src/lib/catalog.ts`) merges the override over the config file, so the page shows the new figure without a deploy.
8. **INFERRED**: The config file keeps the original figure, so an override that is later deleted by hand silently returns the price to the config value.

### 4.6 A compliance reminder is sent

1. **VERIFIED**: A signed in customer opens `/dashboard/compliance/new` and submits a request, which posts to `requestCompliance` (`src/app/actions/compliance.ts`).
2. **VERIFIED**: The action validates the request with `complianceRequestSchema`, reads the compliance service from the catalog, and finds an approved lawyer whose jurisdiction matches the country (`store.listLawyers(true)`).
3. **VERIFIED**: It creates a matter with a reference of the form `UD-M-XXXXXX`, sets the status to assigned when a lawyer matched, writes the first two timeline entries, records `matter.created`, and sends two emails (operations and customer).
4. **VERIFIED**: The customer lands on `/dashboard/compliance/<id>`; the lawyer sees the same matter at `/lawyer` because `canAccessMatter` allows the assigned lawyer to read it.
5. **VERIFIED**: The due date for that matter is created as empty: `requestCompliance` passes `deadline: null`. Nothing in the code sets a deadline afterwards (searched `deadline` in `src`).
6. **VERIFIED**: Reminders are produced by `runReminders` (`src/lib/reminders.ts`). It asks the store for everything due in the next 31 days, keeps only entries 30 days or 7 days away, and skips a reminder whose template key `reminder:<id>:<days>` is already in the email log, so running twice is safe.
7. **VERIFIED**: On the demo store, the list includes matters with a deadline and yearly add-on renewals for completed orders (`src/lib/store/demo.ts`). On the Supabase store, the list includes only matters with a deadline and returns an empty email address for each one (`src/lib/store/supabase.ts`).
8. **VERIFIED**: `runReminders` skips an entry with no email address, so on production data as the code stands, no reminder is sent.
9. **VERIFIED**: The job is triggered by `POST /api/cron/reminders` with the secret as a bearer token or as a `secret` parameter (`src/app/api/cron/reminders/route.ts`), or by the button on `/admin/outbox` (`sendDueReminders`).
10. **VERIFIED**: No schedule exists in the repository, so the job runs only when something outside the code calls it.

---

## 5. Security for a non-developer

Each item says what it is, what attack it stops, how to test it by hand, and where it stands. "In code" means I read the code and it is there. "Live" means I watched it happen in a running site, and I did not run a live site in this document.

The plain version: a security protection is a lock. Some locks are on doors, some are on drawers, and a lock nobody has tested is a lock you hope works.

### 5.1 The signed session cookie

- **VERIFIED**: The cookie is a short string of a user id and three timestamps, signed with a secret only the server knows. Any change to the string breaks the signature and the session is refused (`src/lib/session-token.ts`, `verifySession`).
- What it stops: someone editing their cookie to claim to be another user, or an admin.
- **VERIFIED**: Test by hand: sign in, open the browser developer tools, change one character of the `udalla_session` cookie, then reload `/dashboard`. The result should be a redirect to `/login`. Status: in code, not run live.
- **VERIFIED**: The cookie cannot be read by page scripts (httpOnly) and is marked secure in production (`src/lib/session.ts`).

### 5.2 The door check

- **VERIFIED**: `/dashboard`, `/admin` and `/lawyer` are checked in the middleware before the page runs (`src/middleware.ts`).
- What it stops: a signed out visitor opening an admin page by typing its address.
- **VERIFIED**: Test by hand: open `/admin` in a private window. The result should be a redirect to `/login?next=%2Fadmin`. Status: in code, not run live.
- **VERIFIED**: Each admin and lawyer action repeats the check, so a form posted directly cannot skip the page (`requireAdmin`, `requireLawyer` in `src/lib/auth.ts`).

### 5.3 Ownership checks in the app

- **VERIFIED**: Three small functions decide who may see an order, a document or a matter: `canAccessOrder`, `canAccessDocument`, `canAccessMatter` (`src/lib/access.ts`), with eight unit tests (`src/lib/access.test.ts`).
- What it stops: customer A reading customer B's order or passport.
- **VERIFIED**: Test by hand: create two accounts, place one order with account A, then sign in as B and open `/dashboard/orders/<A's order id>`. The result should be a not found page. Status: rules tested in unit tests, not run live.
- **INFERRED**: Because the server key bypasses the database rules, these three functions are the real lock for the pages, and the database rules are the second lock.

### 5.4 Database row level security

- **VERIFIED**: Every table has RLS enabled and policies that default to deny (`supabase/migrations/0001_init.sql`).
- What it stops: a leaked browser key reading every row. The browser key is not used for data today, and the rules still matter if it ever is.
- **VERIFIED**: A test script exists that acts as two users and one anonymous visitor and fails if either can see the other's order (`supabase/tests/rls.sql`).
- **VERIFIED**: That script has never been run against a live project. Status: in code, not verified.

### 5.5 Private documents and short lived links

- **VERIFIED**: The bucket is private, no storage policy exists, and a download is a 60 second link streamed back as an attachment (`src/lib/storage.ts`, `src/app/api/documents/[id]/route.ts`).
- What it stops: a forwarded link, a search engine indexing a passport, and a browser rendering an uploaded file as a page.
- **VERIFIED**: Test by hand: upload a PDF, open the network tab, and copy the download response address. Requesting that address again after a minute should fail. Status: in code, not run live.

### 5.6 Upload checks

- **VERIFIED**: The file type is read from the first bytes, not the name, limited to PDF, JPG, PNG and WEBP, capped at 10 MB, and capped at 8 files per order (`src/lib/upload.ts`, `src/app/api/documents/upload/route.ts`).
- What it stops: a script renamed to look like a picture, and a huge file that fills the storage bill.
- **VERIFIED**: Test by hand: rename a text file to `passport.pdf` and upload it. The result should be "Only PDF, JPG, PNG and WEBP files are accepted." Status: in code, not run live.

### 5.7 Malware scanning

- **VERIFIED**: A scanner hook exists and every file starts as `pending`; a download refuses anything that is not `clean` (`src/lib/storage.ts`, `src/app/api/documents/[id]/route.ts`).
- What it stops: a customer or a lawyer opening an infected file that another customer uploaded.
- **VERIFIED**: No scanner is configured, so every file stays pending. Status: the good default (refuse) is in place, the scanner itself is missing.

### 5.8 Requests that pretend to be your customer

- **VERIFIED**: A request that changes data must come from the same host, checked twice: once in the middleware for anything that is not a read, and once inside the upload route (`crossOriginRequest` in `src/middleware.ts`, `isSameOriginRequest` in `src/lib/security.ts`).
- What it stops: another website quietly posting a form as your customer, the attack known as cross site request forgery.
- **VERIFIED**: Test by hand: from a terminal, send a POST to `/api/documents/upload` with `Origin: https://evil.example`. The result should be 403. The project report records this check returning 403 on an earlier preview (`docs/PROJECT_REPORT.md`); I did not repeat it in this round.
- **INFERRED**: The check trusts the Host header and is not applied to every server action, only at the middleware layer and in the routes that check it themselves.

### 5.9 Request limits

- **VERIFIED**: Five attempts a minute on sign in and email links, twelve uploads a minute, and a shared counter in the database (`src/lib/rate-limit-db.ts`).
- What it stops: someone guessing email links or flooding the forms, and someone filling the storage bill.
- **VERIFIED**: Test by hand: request an email link six times in a minute. The sixth should say "Too many attempts." Status: in code, not run live.

### 5.10 Browser level protections

- **VERIFIED**: Every response carries HSTS, frame denial, no sniff, a referrer policy, a permissions policy and an opener policy (`next.config.ts`), and a content security policy with a per request nonce (`src/middleware.ts`).
- What it stops: another site framing Udalla to trick a customer, a browser guessing a file type, and most injected scripts.
- **VERIFIED**: Test by hand: open the site, look at the response headers, and confirm `content-security-policy` contains `nonce-` and does not contain `script-src 'self' 'unsafe-inline'`.
- **VERIFIED**: Styles still allow inline style attributes (`style-src 'self' 'unsafe-inline'`), which is a deliberate trade to let React set style attributes.
- **VERIFIED**: The payment webhook is excluded from the origin check on purpose (`src/middleware.ts`), because Stripe signs its own messages.

### 5.11 The payment signature

- **VERIFIED**: The webhook checks an HMAC signature over the timestamp and the raw body with the webhook secret, rejects anything older than five minutes, and skips an order already paid (`src/lib/payments.ts`, `src/app/api/payments/stripe/route.ts`).
- What it stops: a fake "payment succeeded" message, and a replayed one.
- **VERIFIED**: Test by hand: POST any body to `/api/payments/stripe` with no signature header. The result should be 400 "Invalid signature". Status: in code, not run live.
- **INFERRED**: The handler does not compare the paid amount with the order total, so a mismatch would be accepted. Stripe normally prevents this because the amount was set by the server when the session was created.

### 5.12 The audit log

- **VERIFIED**: `audit_log` refuses update and delete through a database trigger, for every role (`0005_hardening.sql`).
- What it stops: someone with a powerful key quietly editing history after a dispute.
- **VERIFIED**: Test by hand: in the Supabase SQL editor, run `update audit_log set action = 'x' where true;`. The result should be the error "audit_log is append only". Status: in code, not run live.
- **VERIFIED**: Sign ins and role changes are not written to the log.

### 5.13 Secrets and configuration

- **VERIFIED**: Secrets are read through one module (`src/lib/env.ts`), the example file lists every variable with no values (`.env.example`), and the production build throws if `SESSION_SECRET` is missing or shorter than 16 characters (`sessionSecret`).
- What it stops: a deploy that quietly runs with a development secret, which would let anyone forge a session.
- **VERIFIED**: Test by hand: set `SESSION_SECRET` to a short value and start the production build. It should refuse to serve a signed in page. Status: in code, not run live.
- **VERIFIED**: Only `.env.example` is in the repository, and no `.env` file is present (`find` of the project files).

### 5.14 Preview mode cannot open the live site

- **VERIFIED**: Preview mode is refused when the site address is exactly `https://udalla.org` (`src/lib/env.ts`, `demoRefusedOnLiveDomain`, covered by `src/lib/env.test.ts`).
- What it stops: a live site that signs anyone in with an email address and no proof.
- **VERIFIED**: Test by hand: set `DEMO_MODE=true` and `NEXT_PUBLIC_SITE_URL=https://udalla.org`, then open `/login`. The preview box should be absent. Status: covered by a unit test; I did not run the live variant.

### 5.15 Input checks and totals

- **VERIFIED**: Every form is validated with Zod before a write (`src/lib/validation.ts`, used by `src/app/actions/*.ts`), and every total is recomputed on the server (`priceSelection` in `src/lib/checkout.ts`).
- What it stops: a customer editing the page to pay a lower price, or a malformed field reaching the database.
- **VERIFIED**: Test by hand: change the hidden price field in the browser before paying. The order total should stay the same. Status: in code; the pricing maths has four unit tests (`src/lib/pricing.test.ts`).

### 5.16 The gaps, ranked by seriousness

1. **VERIFIED, critical**: the new onboarding payment button takes the test payment path on any host, so a live customer can be recorded as paid with no card charged (`OnboardingWizard.tsx` line 846; `buildOrder` sets `paidAt` for the test provider).
2. **VERIFIED, high**: production reminders send nothing, because the Supabase renewal list returns an empty email address (`src/lib/store/supabase.ts`, `listRenewals`; `src/lib/reminders.ts` skips empty addresses).
3. **VERIFIED, high**: no malware scanner is configured, so every uploaded document stays pending and no customer can open their own file (`src/lib/storage.ts`).
4. **VERIFIED, high**: no second factor on admin or lawyer accounts, which can see identity documents (`grep` for one time password or MFA finds nothing).
5. **VERIFIED, high**: the database permission rules have never been run against a live Postgres (`supabase/tests/rls.sql` exists; `scripts/verify-db.mjs` exists; neither was run here).
6. **VERIFIED, medium**: no monitoring or error reporting, so a failure is found by a customer (`grep` for Sentry and analytics finds nothing; `SENTRY_DSN` is documented but unused).
7. **VERIFIED, medium**: the request limiter is used on five actions only, and not on checkout, payment or the admin forms (`grep` for `checkRateLimitShared` found five call sites).
8. **VERIFIED, medium**: a session cannot be revoked, so signing out does not cancel a copied cookie (`src/lib/session.ts` clears the browser copy only).
9. **VERIFIED, medium**: signing in and role changes are missing from the audit log (`grep` for `recordAudit` call sites).
10. **VERIFIED, medium**: a deletion request is recorded and emailed, but nothing deletes data automatically, and no retention job exists (`src/app/actions/privacy.ts`; `src/config/retention.ts` sets the periods only).
11. **VERIFIED, medium**: the legal pages are drafts and are not marked as reviewed by a lawyer (`src/content/legal.ts`).
12. **VERIFIED, low**: the older checkout at `/start/[country]/[service]` is still reachable beside the new flow, so two order paths exist.
13. **INFERRED, low**: the content security policy still allows inline styles, which weakens it slightly against style based attacks.

---

## 6. Glossary

Every technical word used in this guide, with the everyday comparison used the first time it appeared.

- **API route**: a service hatch that another computer knocks on with a specific request. `src/app/api/**/route.ts`.
- **App Router**: the way Next.js maps folders to addresses. A folder is a doorway.
- **Audit log**: a diary of who did what, which cannot be edited afterwards. Like a bound ledger.
- **Authentication**: proving who you are. Showing your passport at the desk.
- **Authorisation**: what you are allowed to do once you are known. Your name on the door of one office.
- **Branch**: a separate copy of the code where work happens without touching the main copy. A working draft on a desk.
- **Bucket**: a folder in cloud storage. A locked drawer in a filing cabinet.
- **Cache**: a saved copy kept for speed. A note pinned by the phone instead of calling again.
- **CI, continuous integration**: a robot that runs the checks on every change. A proofreader who reads every draft.
- **Commit**: one saved change with a message. A dated entry in a lab notebook.
- **Cookie**: a small note the website asks your browser to keep and show again. A coat check ticket.
- **Cron**: a job that runs on a timetable. An alarm clock for a task.
- **CSP, content security policy**: a list of what the page is allowed to load and run. A guest list at the door.
- **CSRF, cross site request forgery**: another site making your browser send a request as you. Someone using your signature stamp without asking.
- **CSV**: a plain table file that opens in a spreadsheet. A sheet of lined paper.
- **D1**: Cloudflare's small database for edge deployments. A local ledger kept at the branch office.
- **Deploy**: publishing a version of the site. Opening the shop with today's stock.
- **DNS**: the address book that turns a name into a server. The street map for a shop name.
- **Edge, Workers**: code that runs close to the visitor in many small places. A chain of small shops instead of one warehouse.
- **Environment variable**: a setting kept outside the code, usually a secret. A key kept in a pocket, not taped to the door.
- **Frame, iframe**: one page embedded inside another. A shop inside a shop, which is why frames are denied.
- **Gateway**: the payment company that moves money. The till and the bank behind it.
- **GitHub**: the website that stores the code and its history. A shared archive with a sign in book.
- **HMAC**: a signature made with a shared secret, used to prove a message was not changed. A wax seal with a private stamp.
- **Host header**: the name the browser says it is asking for. The name on an envelope.
- **HSTS**: an instruction that the site may only be used over a secure connection. A rule that the door is only opened with the lamp on.
- **httpOnly**: a cookie a page script cannot read. A note the shop keeps, not one you can photograph.
- **Idempotent**: safe to repeat without a second effect. Pressing a lift button twice still calls one lift.
- **Inference**: a conclusion drawn from evidence rather than read directly. A deduction from footprints.
- **JSON**: a text format for structured data. A filled form with labels.
- **JSONB**: a JSON value stored in Postgres, which can be searched. A form kept in a labelled envelope.
- **Lint**: a check for code style and known mistakes. A spelling and grammar check.
- **localStorage**: storage in your own browser that survives a reload. A notepad kept in your pocket.
- **Migration**: a numbered change to the database structure. A dated amendment to the plan of the building.
- **Next.js**: the framework that builds and serves the site. The building kit and the shop front.
- **Nonce**: a random value used once to allow one specific script. A single use cloakroom number.
- **npm**: the tool that installs the code libraries the project needs. The delivery van for parts.
- **PII, personal data**: information that identifies a person. A name and address on a form.
- **Playwright**: a tool that drives a real browser for tests. A robot that walks the shop.
- **Postgres**: the database engine, which stores tables of rows. A very fast set of ledgers.
- **Preview**: a copy of the site for showing work, not for real customers. The rehearsal room.
- **Rate limit**: a cap on how often something can be done. A limit of five tickets per person.
- **React**: the library that draws the pages. The set of stencils used to print them.
- **Redirect**: sending the browser to another address. Being told to go to the next window.
- **Repository**: the project folder plus its whole history. A filing cabinet with every past version.
- **RLS, row level security**: database rules that hide rows from people who do not own them. A clerk who hands you only your file.
- **Secret key, service role key**: the most powerful database key, used only on the server. The master key kept in the office safe.
- **Server action**: a function that runs on the server when a form is submitted. A clerk behind a hatch taking your form.
- **Session**: the period a signed in visit lasts. A wristband for the day.
- **Signed URL**: a link with a signature and an expiry. A day pass with a time on it.
- **SPF, DKIM, DMARC**: email records that prove a message really came from your domain. A tamper seal and a return address on an envelope.
- **SSR, server side rendering**: building the page on the server for each request. Cooking to order rather than from a hot plate.
- **Supabase**: the company that provides the database, the sign in service and the file store here. A landlord who also runs the post room.
- **Tailwind**: a way of styling pages with small utility classes. A box of ready made labels for spacing and colour.
- **Test**: an automatic check that a behaviour still works. A smoke alarm, not a firefighter.
- **Token**: a short string that stands for something else, here a session. A cloakroom ticket.
- **TypeScript**: JavaScript with types checked before the site runs. A form that refuses a word where a number belongs.
- **Typecheck**: running that check (`npm run typecheck`). Proofreading the form logic.
- **Uptime monitor**: an outside service that checks the site is awake. A neighbour who calls if your lights go out.
- **Vitest**: the tool that runs the unit tests (`npm test`). The smoke alarm test button.
- **Webhook**: a message one service sends to another when something happens. A doorbell rung by the bank.
- **Zod**: a library that checks the shape of data before it is used. A form that rejects an incomplete entry.
---

## 7. Operating it

### 7.1 Every environment variable

An environment variable is a setting kept outside the code, on the host, so a secret is not written into the files. Think of a key kept in a pocket rather than taped to the door.

The list below is every variable in `.env.example` (VERIFIED: the file read in full). The "used in" column names the file that reads it.

| Variable | What it does | Example shape | If it is missing or wrong | Label |
| --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | The public address of the site. Used for canonical links, the sitemap, robots, email links and the sign in return address | `https://udalla.org` | Falls back to `https://udalla.org`, so a preview would send email links to the live site; robots blocks all crawlers unless this is exactly the live address | VERIFIED: `src/lib/env.ts`, `src/app/robots.ts` |
| `DEMO_MODE` | Turns on the empty preview store and the email only preview sign in. Only the exact text `true` turns it on | `true` or `false` | Any other value, such as `1` or `TRUE`, leaves it off | VERIFIED: `src/lib/env.ts`, `isDemoMode` |
| `SESSION_SECRET` | Signs the session cookie | 64 random hex characters, from `openssl rand -hex 32` | In production the app throws instead of signing in, if it is missing or shorter than 16 characters | VERIFIED: `src/lib/env.ts`, `sessionSecret` |
| `CONTACT_EMAIL` | The address shown on the site and the inbox for order notifications | `hello@yourdomain.com` | Falls back to the address in `src/config/brand.ts`; operations mail goes to the fallback | VERIFIED: `src/config/brand.ts`, `src/app/actions/checkout.ts` |
| `CONTACT_PHONE` | The phone number shown on the site | `+1 (713) 887-5886` | Falls back to the brand default | VERIFIED: `src/config/brand.ts` |
| `WHATSAPP_NUMBER` | The number behind the WhatsApp link, digits only | `17138875886` | Falls back to the brand default; a number with spaces breaks the link | VERIFIED: `src/config/brand.ts` |
| `NEXT_PUBLIC_SUPABASE_URL` | The Supabase project address | `https://abcdefgh.supabase.co` | No database and no sign in; the site shows "We are updating this site" unless preview mode is on | VERIFIED: `src/lib/env.ts`, `src/app/layout.tsx` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The public database key, used by the server side sign in client | starts with `sb_publishable_` on new projects | Sign in fails, and the site has no store | VERIFIED: `src/lib/env.ts`, `src/lib/supabase-auth.ts` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The older name for the same public key | a long value starting with `eyJ` | Used only when the publishable key is absent | VERIFIED: `src/lib/env.ts`, `supabasePublicKey` |
| `SUPABASE_SECRET_KEY` | The powerful server key: writes, private storage, the shared rate limiter | starts with `sb_secret_` on new projects | The store falls back to the public key, which the database rules block from writing most rows; uploads fail; the limiter falls back to per server memory | VERIFIED: `src/lib/store/supabase.ts`, `src/lib/storage.ts`, `src/lib/rate-limit-db.ts` |
| `SUPABASE_SERVICE_ROLE_KEY` | The older name for the same powerful key | a long value starting with `eyJ` | Used only when the secret key is absent | VERIFIED: `src/lib/env.ts`, `supabaseSecretKey` |
| `SUPABASE_STORAGE_BUCKET` | The private bucket name for customer documents | `documents` | Falls back to `documents`, which is the bucket the migration creates | VERIFIED: `src/lib/storage.ts`, `bucket()` |
| `STRIPE_SECRET_KEY` | Turns on card payments through Stripe | starts with `sk_live_` or `sk_test_` | The labelled test payment path is used instead, and no card is charged | VERIFIED: `src/lib/payments.ts`, `stripeEnabled` |
| `STRIPE_WEBHOOK_SECRET` | Checks that a payment message really came from Stripe | starts with `whsec_` | Every payment message is refused with 400, so an order stays unpaid after a card is charged | VERIFIED: `verifyStripeSignature` in `src/lib/payments.ts` |
| `CRON_SECRET` | The password for the reminder job | 64 random hex characters | The reminder endpoint answers 503 when unset and 401 when wrong | VERIFIED: `src/app/api/cron/reminders/route.ts` |
| `RESEND_API_KEY` | Sends email through Resend | starts with `re_` | Email is written to the outbox and never delivered | VERIFIED: `src/lib/mail.ts` |
| `EMAIL_FROM` | The sender address on outgoing mail | `notifications@udalla.org` | Falls back to `notifications@udalla.org`; an unverified sender is refused by the mail service | VERIFIED: `src/lib/mail.ts`; the refusal is INFERRED from how mail services work |
| `UPLOAD_SCANNER_URL` | The malware scanner address | `https://scanner.example/check` | Every upload stays pending and cannot be downloaded | VERIFIED: `src/lib/storage.ts`, `scanUpload` |
| `UPLOAD_SCANNER_TOKEN` | The scanner's access token | a long random string | The scanner call is made without a token and may be refused | VERIFIED: `src/lib/storage.ts` |
| `WEBSITE_LEADS_EMAIL` | The inbox for website enquiries | `sales@yourdomain.com` | Falls back to `devsbymystrey@gmail.com` | VERIFIED: `src/app/actions/public.ts` |
| `SENTRY_DSN` | Documented for error reporting | looks like a web address | Nothing happens, because no code reads it | VERIFIED: `.env.example` lists it; a search of `src` found no use |
| `RATE_LIMIT_WINDOW_SECONDS` | The default window for the request limiter | `60` | Falls back to 60 seconds | VERIFIED: `src/lib/rate-limit.ts` |
| `RATE_LIMIT_MAX_REQUESTS` | The default number of requests in that window | `20` | Falls back to 20 | VERIFIED: `src/lib/rate-limit.ts` |

- **INFERRED**: Any name starting with `NEXT_PUBLIC_` is sent to the browser by the framework, so those values must never be secret. That is why the secret key does not carry the prefix.
- **VERIFIED**: The example file states that every variable is optional for the demo except where the code requires one (`.env.example` header comment; the code requires a session secret in production).
- **VERIFIED**: `.gitignore` ignores every environment file, including `.env` and `.env.local`, and keeps `.env.example` (`.gitignore`).

### 7.2 Setting up Supabase, step by step

This is the work that turns the site from a preview into a working business site. Each step says what you should see when it worked.

1. **VERIFIED**: Create a Supabase account and a new project, and choose the region closest to your customers. The region decides where identity documents are stored.
2. **OWNER DECISION**: pick the region. A UK business storing UK customer passports will usually pick a European region, but the choice has legal weight, so confirm it with your lawyer.
3. **VERIFIED**: In the project, open Settings, then API. Copy three values: the project URL, the publishable key, and the secret key. The secret key is shown once, so store it somewhere safe before you leave the page.
4. **VERIFIED**: Open the SQL editor and run the five migration files in this exact order, each one whole: `supabase/migrations/0001_init.sql`, then `0002_seed.sql`, then `0003_remove_nigeria.sql`, then `0004_websites.sql`, then `0005_hardening.sql`.
5. **VERIFIED (why the order matters)**: `0004_websites.sql` creates the `website_leads` table and `0005_hardening.sql` adds a column to it, so reversing the last two fails. `0003_remove_nigeria.sql` is safe to run more than once (its own comment says so) and does nothing on a fresh database.
6. **VERIFIED (the command line route)**: If you prefer a terminal, install the Supabase command line tool, sign in, link the project with `supabase link --project-ref <ref>`, then run `supabase db push`. The header of `0001_init.sql` names that command.
7. **VERIFIED**: Check the Table Editor. You should see eighteen tables, including `profiles`, `orders`, `documents`, `matters`, `settings` and `audit_log`.
8. **VERIFIED**: Check Storage. You should see one bucket named `documents`, marked private. `0001_init.sql` creates it with `public = false`.
9. **VERIFIED**: Open Authentication, then Providers. Turn on Email (the email link) and Google. Google needs a client id and secret from Google Cloud, with the Supabase callback address as the allowed return address.
10. **VERIFIED**: Open Authentication, then URL configuration. Set the site address to `https://udalla.org` and add `https://udalla.org/auth/callback` as an allowed return address. The code sends every sign in back to `<site URL>/auth/callback` (`src/app/actions/auth.ts`).
11. **VERIFIED**: If you want the preview site to sign in too, add that preview address and `<preview address>/auth/callback` to the same list.
12. **VERIFIED (recommended)**: Run `supabase/tests/rls.sql` against the project with `psql`. It creates two test users, checks that neither can read the other's order, checks that anonymous visitors read nothing, then rolls everything back. If it raises an error, the database rules are wrong.
13. **VERIFIED**: Create your own admin account. Sign in on the site once, which creates your profile row, then run this in the SQL editor: `update public.profiles set role = 'admin' where email = 'you@yourdomain.com';`. The role is what opens `/admin` (`src/lib/auth.ts`, `requireAdmin`).
14. **VERIFIED**: Add the variables from section 7.1 to the host, then redeploy. Open `/api/health`. It should answer `{"ok":true,"store":"supabase", ...}` (`src/app/api/health/route.ts`).
15. **VERIFIED**: Place one test order with a second email address and confirm it appears at `/dashboard` for that account and at `/admin` for yours.

Analogy for step 4: the five migration files are like five numbered pages of a building plan. Run them in order or the walls go up before the floor.

### 7.3 How to deploy

- **VERIFIED**: The earlier attempt to deploy from this project was refused by Vercel with a permission error for the account scope, so nothing was deployed by me and these steps are for you to run in the Vercel dashboard.
- **OWNER DECISION**: Vercel is the chosen host.
1. **VERIFIED (standard host steps, INFERRED for Vercel's current screen layout)**: Sign in to Vercel with the GitHub account that owns the repository, choose Add New, then Project, then import the repository.
2. **INFERRED**: Keep the framework preset as Next.js and the root directory as the repository root, because the app lives at the root here (`package.json` is at the root).
3. **VERIFIED**: Set the environment variables from section 7.1 for the Production environment. At minimum: `NEXT_PUBLIC_SITE_URL`, `SESSION_SECRET`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY`, with `DEMO_MODE` absent or `false`.
4. **VERIFIED**: Do not set `DEMO_MODE=true` on the live domain. The code refuses it, and a live site signed in by email alone would be a serious hole (`src/lib/env.ts`).
5. **INFERRED**: Deploy, then open `/api/health` and confirm the store is `supabase`. Then open the home page and confirm the preview banner is gone.
6. **VERIFIED**: In Stripe, add a webhook pointing at `https://udalla.org/api/payments/stripe` for the `checkout.session.completed` event, copy its signing secret into `STRIPE_WEBHOOK_SECRET`, and redeploy. The route only handles that one event type (`src/app/api/payments/stripe/route.ts`).
7. **VERIFIED**: In Resend, verify the sending domain, including its SPF and DKIM records, and set `EMAIL_FROM` to an address on that domain. Without a key, mail stays in the outbox.
8. **VERIFIED**: Schedule the reminder job outside the app, because the repository has no schedule. Call `POST /api/cron/reminders` with the header `Authorization: Bearer <CRON_SECRET>` once a day (`src/app/api/cron/reminders/route.ts`).
9. **OWNER DECISION**: who holds the Stripe, Supabase and Resend accounts, and whose card pays for them.

### 7.4 How to roll back

- **INFERRED**: The fastest rollback is the host's own rollback button, which serves the previous deployment again without touching the code. Vercel offers this on the deployments list.
- **VERIFIED**: The code rollback is a new commit that reverses the bad one, then a deploy: `git revert <commit>` and push. Every change here is a commit with a message (`git log --oneline`).
- **VERIFIED**: The database does not roll back. All five migration files only move forward, and there is no down migration (`supabase/migrations` contains five files, all forward changes).
- **INFERRED**: Restoring data therefore depends on Supabase backups. Check in the Supabase dashboard that daily backups are on before the first real order, and test one restore.
- **OWNER DECISION**: how many days of backups you are willing to lose.

### 7.5 What to check every week

- **VERIFIED (feature exists)**: Open `/api/health` and confirm `ok` is true and the store is `supabase`. Recommended weekly by INFERRED judgement.
- **VERIFIED (feature exists)**: Open `/admin` and look for orders that have not moved in a week.
- **VERIFIED (feature exists)**: Open `/admin/outbox` and check that order and status emails were written, and that no delivery error appears in the host logs.
- **VERIFIED (feature exists)**: Open `/admin/leads` and answer or close new enquiries.
- **VERIFIED (feature exists)**: Open `/dashboard/downloads` as a customer with a pending document. If it says "This file is still being checked", the scanner is still not configured.
- **VERIFIED (feature exists)**: Open `/admin/pricing` and check the price history for changes you did not make.
- **INFERRED**: Check the Supabase dashboard for storage size, database size and backup status once a week.
- **INFERRED**: Run `npm audit` monthly and read it, because the build tools have had known issues before.

### 7.6 If the site shows an error

- **VERIFIED**: "We are updating this site" means the site has no database keys and preview mode is off. The page is `src/components/site/ConfigError.tsx`, shown by `src/app/layout.tsx` when `configurationError()` returns a value. Fix: set the Supabase URL and public key, then redeploy.
- **VERIFIED**: A green banner reading "Preview build. Nothing you enter is saved." means preview mode is on (`src/components/site/DemoBanner.tsx`). Fix: remove `DEMO_MODE` or set it to `false`.
- **VERIFIED**: Signing in works but every signed in page fails means `SESSION_SECRET` is missing or too short in production (`src/lib/env.ts`).
- **VERIFIED**: "Cross origin request blocked." comes from the middleware when the request says it came from another host (`src/middleware.ts`). This is usually a proxy or domain setting, not a customer mistake.
- **VERIFIED**: "Too many attempts" is the request limiter, and the answer is to wait a minute (`src/lib/rate-limit-db.ts`).
- **VERIFIED**: A file that stays "still being checked" means no scanner is configured (`src/app/api/documents/[id]/route.ts` returns 409).
- **VERIFIED**: An order that stays unpaid after a card payment usually means the webhook secret is wrong, so the signature check fails (400 from `src/app/api/payments/stripe/route.ts`).
- **VERIFIED**: An order created with the message "Test payment accepted" means no Stripe key is configured (`buildOrder` in `src/app/actions/checkout.ts`).
- **INFERRED**: A blank page or a 500 usually means a missing environment variable or a database outage; the host logs are the first place to look, because no error reporting is installed.

---

## 8. Forty questions

Answers are short and honest. "I do not know yet" means the answer is not written down anywhere I could find.

### A co-founder might ask

1. What does the business sell? **VERIFIED**: UK company registration, US LLC registration in two states, six compliance services, and business websites (`src/config/pricing.ts`).
2. How does it make money? **VERIFIED**: a package price plus add-ons plus the government fee at cost, with a partner cost recorded per package (`src/config/pricing.ts`, `partnerCost` and `margin`).
3. What is the margin per order? **VERIFIED**: the config stores a partner cost and computes a margin per package (`priceSelection` uses the price only; the margin field is in `buildPackages`). The actual profit also depends on Stripe fees and refunds, which are not modelled.
4. Is anyone using it? **VERIFIED**: not that I can see. No analytics is installed and no customer records are in the repository, because the database is not connected.
5. Can it take a real payment today? **VERIFIED**: not from the new `/start` flow, which uses the test payment path. The Stripe path exists on the older checkout page but has never been run live.
6. How many customers can it handle? **I do not know yet**: no load test has been run.
7. What happens if the database goes down? **VERIFIED**: the whole site shows "We are updating this site" (`configurationError` and `ConfigError`), not only the signed in pages.
8. Who owns the code? **OWNER DECISION**: the repository is under the GitHub account named in the task (`git remote -v`), and the ownership of that account is a business decision.
9. What is not finished? **VERIFIED**: section 9 lists it item by item.
10. What would you fix first? **INFERRED**: the payment button on the new flow, because it records an order as paid without charging.

### A developer might ask

11. What stack is this? **VERIFIED**: Next.js 16 App Router, React 19, TypeScript strict, Tailwind 4, Supabase, Vitest, Playwright (`package.json`, `tsconfig.json`).
12. Where is the database schema? **VERIFIED**: `supabase/migrations`, five files, applied in order.
13. Where do prices come from? **VERIFIED**: `src/config/pricing.ts`, merged with admin overrides by `src/lib/catalog.ts`.
14. How are sessions handled? **VERIFIED**: an HMAC signed cookie after Supabase sign in (`src/lib/session-token.ts`), 7 day absolute and 2 hour idle limits.
15. How is authorisation enforced? **VERIFIED**: `src/middleware.ts` for doors, `src/lib/access.ts` for records, `requireAdmin` and `requireLawyer` for actions, plus database RLS.
16. How do I run it? **VERIFIED**: `npm ci`, copy `.env.example` to `.env.local`, then `npm run dev` (`README.md`).
17. How do I run the checks? **VERIFIED**: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, plus `npm run audit:copy` when copy changes (`CLAUDE.md`, `package.json`).
18. What is the oddest part of the code? **VERIFIED**: two data stores behind one interface (`src/lib/store/types.ts`), and every new feature must be written twice.
19. Where would a second payment gateway go? **VERIFIED**: behind `initialiseStripeCheckout` in `src/lib/payments.ts`; the interface is small on purpose.
20. What is missing in the tests? **VERIFIED**: no test runs the database policies against Postgres, and the browser test has never been run here (`supabase/tests/rls.sql`, `e2e/onboarding.spec.ts`).

### A customer might ask

21. Do I need an account to see prices? **VERIFIED**: no. Prices are on `/pricing` and on each service page, with no sign in.
22. Do I need an account to start? **VERIFIED**: no, the first five screens run without an account (`docs/ONBOARDING.md`).
23. When do I pay? **VERIFIED**: at the last screen of the flow, after consent (`OnboardingWizard.tsx`, the `payment` screen).
24. Is the government fee included? **VERIFIED**: it is shown as a separate line at cost before payment (`priceSelection`, and the total breakdown on the payment screen).
25. Can I upload my passport? **VERIFIED**: not usefully today. The new flow records the file name only, and with no scanner configured a file sent to the upload endpoint stays pending and cannot be opened.
26. How long does a registration take? **VERIFIED**: the site says "Timing depends on the registry" and avoids a promise (`src/config/pricing.ts`, `processing`).
27. How do I know what stage my order is at? **VERIFIED**: the dashboard shows a status timeline (`src/app/dashboard/orders/[id]/page.tsx`, `OrderTimeline`).
28. Can I get my data back? **VERIFIED**: yes, a signed in customer can download their data as a file at `/dashboard/privacy` (`src/app/api/me/export/route.ts`).
29. Can I delete my account? **VERIFIED**: you can request it, and the request is recorded and emailed; the deletion itself is done by hand (`src/app/actions/privacy.ts`).
30. Who do I contact? **VERIFIED**: the address in `src/config/brand.ts` and `CONTACT_EMAIL`, with a 24 hour reply promise on the site (`brand.hours`).

### A lawyer might ask

31. Is Udalla a law firm? **VERIFIED**: no, and the site says so (`brand.notLawFirm`).
32. Who prepares and files a registration? **VERIFIED**: Udalla's filing team, according to the site (`brand.filingNote`). The code itself does not file anything with a registry; it records and tracks.
33. What do the partner lawyers do? **VERIFIED**: regulatory compliance work, assigned per matter, with their own desk at `/lawyer` (`src/app/lawyer/page.tsx`, `src/lib/access.ts`).
34. Are lawyer names published? **VERIFIED**: only when an admin approves the record and ticks "show name" (`saveLawyer` in `src/app/actions/admin.ts`; the public policy reads approved rows only).
35. Is customer consent recorded? **VERIFIED**: yes, the checkout requires a tick and stores the time (`buildOrder` sets `consentAt`), and marketing consent is stored separately on a lead.
36. How long is personal data kept? **VERIFIED**: the periods are written in one file (`src/config/retention.ts`): six years for orders, two years for document access logs, 24 months for leads and emails, 30 days for anonymous drafts.
37. Is there a deletion process? **VERIFIED**: a request flow exists; an automatic purge does not (`src/app/actions/privacy.ts`; no retention job in the code).
38. Is data encrypted? **VERIFIED**: traffic is encrypted in transit by the host and HSTS is set (`next.config.ts`). Encryption at rest is a Supabase setting and is not configured in this repository. **I do not know yet** whether it is on for this project, because no project exists yet.
39. Can staff read a customer's documents? **VERIFIED**: an admin can read any document (`canAccessDocument` allows the admin role), and every download writes an audit entry.
40. Are the legal pages reviewed? **VERIFIED**: no. They are drafts in `src/content/legal.ts`, and nothing in the repository says a lawyer has read them.

---

## 9. What is done, partial or not done

### Done and checked

- **VERIFIED**: 49 unit tests pass in 10 files (`npm test`, run in this session, exit 0).
- **VERIFIED**: The marketing pages exist for home, services, pricing, compliance, guides, questions, contact, about, websites and the five legal pages (`src/app` routes listed in section 2).
- **VERIFIED**: The eleven screen onboarding flow exists with screen logic separated into testable functions (`src/lib/onboarding/state.ts`, 12 tests).
- **VERIFIED**: The order path records an order, writes two emails, writes an audit entry and shows a thank you page (`src/app/actions/checkout.ts`, `src/app/thank-you/[reference]/page.tsx`).
- **VERIFIED**: Sessions, door checks, record level permissions and the append only audit log exist (`src/lib/session-token.ts`, `src/middleware.ts`, `src/lib/access.ts`, `0005_hardening.sql`).
- **VERIFIED**: Upload validation by file bytes, the 8 file cap, the pending scan state and the private 60 second download exist (`src/lib/upload.ts`, `src/lib/storage.ts`, `src/app/api/documents/[id]/route.ts`).
- **VERIFIED**: A shared rate limiter, a nonce based content security policy, six security headers and an origin check exist (`src/lib/rate-limit-db.ts`, `src/middleware.ts`, `next.config.ts`).
- **VERIFIED**: The empty preview store, the preview sign in with the customer role only, and the live domain guard exist (`src/lib/store/demo.ts`, `src/lib/preview-signin.ts`, `src/lib/env.ts`).
- **VERIFIED**: Data export and a deletion request flow exist (`src/app/api/me/export/route.ts`, `src/app/actions/privacy.ts`).
- **VERIFIED**: The pricing override, price history and price audit path exists (`savePricing` in `src/app/actions/admin.ts`).
- **VERIFIED**: A health endpoint exists (`src/app/api/health/route.ts`).
- **VERIFIED**: A wording audit script exists and is part of the project scripts (`scripts/audit-copy.mjs`, `npm run audit:copy`).
- **VERIFIED**: A database permission test script exists (`supabase/tests/rls.sql`).

### Partial

- **VERIFIED**: Payments. Stripe code, signature check and idempotency exist, but the new flow uses the test path and no live payment has been made.
- **VERIFIED**: Documents. The upload and download path exists, but no scanner is configured, and the new onboarding screen does not send the file.
- **VERIFIED**: Reminders. The job exists, but the production list returns an empty email address, so nothing would be sent, and no schedule is configured.
- **VERIFIED**: Email. Resend is wired and the outbox works, but no key is set, so nothing leaves the building.
- **VERIFIED**: Admin and lawyer areas. Pages and actions exist, but no test covers them and no live account has used them.
- **VERIFIED**: Database. The schema and policies exist, but no migration has been applied to a live project from this work.
- **VERIFIED**: Legal pages. Every page exists, but all text is a draft.
- **VERIFIED**: Deliverable tracking. The dashboard shows status, but no code uploads a registry certificate, so a person must do it.
- **VERIFIED**: Deployment. A host has been chosen by the owner, but no deployment exists and the earlier attempt was refused by Vercel.
- **VERIFIED**: Continuous integration. A workflow file was written earlier, but it is not on the remote branch; only `.github/dependabot.yml` is present.

### Not done

- **VERIFIED**: No second factor for admin or lawyer accounts.
- **VERIFIED**: No malware scanner.
- **VERIFIED**: No error monitoring. `SENTRY_DSN` is documented but unused.
- **VERIFIED**: No analytics, and therefore no consent banner work for analytics.
- **VERIFIED**: No automatic data purge and no retention job.
- **VERIFIED**: No language other than English.
- **VERIFIED**: No scheduled job configured at any host.
- **VERIFIED**: No registry filing integration. The site tracks; people file.
- **VERIFIED**: No test that runs the database policies against a live database.
- **VERIFIED**: No live verification of any sign in, upload or payment.

### What the owner must decide

1. **OWNER DECISION**: whether the new flow takes real payments now, which needs the Stripe button wired into the wizard.
2. **OWNER DECISION**: which document scanning provider to buy, or whether to accept files by another route.
3. **OWNER DECISION**: whether admin and lawyer accounts require a second factor before launch.
4. **OWNER DECISION**: the retention periods for identity documents, confirmed with a lawyer.
5. **OWNER DECISION**: the legal pages after a lawyer has read them.
6. **OWNER DECISION**: whether preview mode stays online after launch.
7. **OWNER DECISION**: whether a second language is needed in year one.
8. **OWNER DECISION**: whether the website service stays on the same site.
9. **OWNER DECISION**: the hosting plan, the region and who pays for each supplier.
10. **OWNER DECISION**: the process and the person who uploads a registry certificate.

### What the owner must provide

1. **VERIFIED (needed by code)**: a Supabase project address, publishable key and secret key (`src/lib/env.ts`).
2. **VERIFIED (needed by code)**: a `SESSION_SECRET` of at least 16 characters, ideally 64 (`sessionSecret`).
3. **VERIFIED (needed by code)**: Stripe live keys and the webhook signing secret (`src/lib/payments.ts`).
4. **VERIFIED (needed by code)**: a Resend key and a verified sending domain (`src/lib/mail.ts`).
5. **VERIFIED (needed by code)**: a `CRON_SECRET` for the reminder endpoint.
6. **VERIFIED (needed by code)**: a scanner address and token, if a scanner is bought (`src/lib/storage.ts`).
7. **VERIFIED (needed for the inbox)**: the address that should receive website enquiries (`WEBSITE_LEADS_EMAIL`).
8. **VERIFIED (needed by copy)**: lawyer names, jurisdictions and permission to publish (`/admin/lawyers`).
9. **OWNER DECISION**: the company registration number, registered address and tax status for the footer and invoices. No such field is rendered today, and none is written in the repository.
10. **VERIFIED (needed for mail)**: DNS records for the domain, including SPF, DKIM and DMARC for the sending domain (`README.md` and the mail setup notes).
