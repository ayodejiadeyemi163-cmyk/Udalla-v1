# Security review

Scope: the code on `launch-prep`. Marked as VERIFIED only where a test or a
command in this repository proves it. Nothing here is a penetration test.

## What was checked and found sound

| Area | Evidence | Result |
| --- | --- | --- |
| Session cookie | Signed HMAC, httpOnly, sameSite lax, 7 day limit, 2 hour idle, version bump on logout and role change. `src/lib/session-token.ts`, tests | OK |
| Admin and lawyer pages | `requireAdmin` and `requireLawyer` check the role, then the two factor state. `src/lib/auth.ts` | OK |
| Customer isolation | `canAccessOrder`, `canAccessDocument`, `canAccessMatter`, tests in `src/lib/access.test.ts` | OK |
| Document download | Signed URL, 60 second expiry, only when `scanStatus` is `clean`. `src/lib/storage.ts`, `src/lib/documents.ts` | OK |
| Upload type | Magic bytes, 10 MB cap, 8 files per order. `src/lib/upload.ts` | OK |
| Image metadata | EXIF, XMP, ICC and comments stripped, malformed file rejected. `src/lib/image-metadata.ts`, 7 tests | OK |
| Stripe webhook | Raw body signature, timestamp tolerance, amount and currency match, replay refused. `src/lib/payments.ts`, tests | OK |
| CSRF | Same origin check in middleware for every non-GET, plus a check in the upload route | OK |
| CSP and headers | Nonce based script policy, frame deny, nosniff, HSTS, permissions policy in `src/middleware.ts` and `next.config.ts` | OK |
| Rate limits | Shared counter per action in `src/lib/rate-limits.ts`, DB backed when Supabase is set | OK |
| Two factor | TOTP with encrypted secret, replay refusal, recovery hashes, lockout, step-up. `src/lib/mfa/`, 25 tests | OK |
| Audit log | Append only trigger in `0005_hardening.sql`, retention pseudonymises the actor | OK |
| Secret exposure | No key in the tree, gitleaks in CI, `.env.example` holds names only | OK |

## Fixed during this review

- Two factor was missing for admin and lawyer accounts. Added.
- Price changes, data exports, role changes and manual payment confirmations had
  no step-up. Added.
- Image uploads kept EXIF and GPS data. Added stripping.
- A data export was a plain GET for any admin. It now needs a fresh challenge.
- The document bucket was not created in a migration. Added, private only.

## Open items that need an owner decision

1. **PDF metadata is not stripped.** PDFs are accepted and their Info
   dictionary and XMP packet stay in the file. Options: accept the risk, reject
   PDFs, or add a PDF sanitiser later. Recommended default: accept for launch,
   record the risk, keep documents private.
2. **Uploads are open to a visitor draft, without sign in.** The rate limit and
   the 8 file cap apply, but anyone can store files. Recommended default:
   require sign in before an upload in production. This is your call.
3. **Scanner host.** Until `UPLOAD_SCANNER_URL` is set, every upload stays
   pending and cannot be downloaded. That is safe, but customers cannot send
   documents. See `docs/SCANNER.md`.
4. **Storage bucket check.** The migration creates the bucket as private with no
   policies. Confirm in the Supabase dashboard that it is private and that no
   public policy exists.
5. **CSP style rule.** `style-src` allows inline styles because of the current
   markup. Removing it needs a CSS change, not a security change.
6. **PDF and image content itself.** A clean scan does not prove a document is
   genuine. Identity checks stay a manual step.

## Not verified

- No live database, Stripe test payment or scanner was available in this
  environment, so the end to end paths are NOT VERIFIED. See `docs/GO_LIVE.md`.
