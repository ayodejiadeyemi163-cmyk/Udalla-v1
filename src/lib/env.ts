/** Environment helpers. Nothing here reads a secret value twice. */

const LIVE_DOMAIN = "https://udalla.org";

export const PAYMENTS_UNAVAILABLE = "Payments are not available yet.";

/**
 * Demo mode is refused on the live domain. A preview may run with demo data;
 * the public site may not.
 *
 * This reads the explicit environment variable only. It must never use
 * siteUrl(), whose fallback is the live domain, or a preview without a site
 * URL would be mistaken for production and would refuse demo mode.
 */
export function demoRefusedOnLiveDomain(): boolean {
  return process.env.DEMO_MODE === "true" && explicitSiteUrl() === LIVE_DOMAIN;
}

/** The configured site URL, or undefined when the host did not set one. */
function explicitSiteUrl(): string | undefined {
  const value = process.env.NEXT_PUBLIC_SITE_URL;
  if (!value) return undefined;
  return value.replace(/\/+$/, "");
}

export function isDemoMode(): boolean {
  if (demoRefusedOnLiveDomain()) return false;
  return process.env.DEMO_MODE === "true";
}

/**
 * The labelled test gateway is a preview tool. It is allowed only when
 * DEMO_MODE is exactly "true" and the site URL is not the live domain. A live
 * deployment therefore cannot record an order as paid without a real gateway.
 */
export function testPaymentsAllowed(): boolean {
  if (process.env.DEMO_MODE !== "true") return false;
  if (explicitSiteUrl() === LIVE_DOMAIN) return false;
  return true;
}

/**
 * Preview sign in creates a customer session from an email address without
 * sending mail. It is available only while demo mode is on, and demo mode is
 * always refused on the live domain, so the live site keeps Supabase only.
 */
export function previewSignInAllowed(): boolean {
  return isDemoMode();
}

export function supabasePublicKey(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function supabaseSecretKey(): string | undefined {
  return (
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function hasSupabaseConfig(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && supabasePublicKey());
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (isProduction()) {
    throw new Error(
      "SESSION_SECRET is missing. Set a 32 byte secret before running in production.",
    );
  }
  return "udalla-development-only-secret-do-not-use-in-production";
}

/**
 * A production deployment without Supabase and without DEMO_MODE must show a
 * configuration error. It must never fall back to demo data.
 */
export function configurationError(): string | null {
  if (hasSupabaseConfig()) return null;
  if (isDemoMode()) return null;
  return "not-configured";
}

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL || "https://udalla.org";
}
