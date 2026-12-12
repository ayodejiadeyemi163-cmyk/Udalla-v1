"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { previewSignInAllowed, siteUrl } from "@/lib/env";
import { clearMfaTickets } from "@/lib/mfa/guard";
import {
  clearSessionCookie,
  getSessionUser,
  revokeUserSessions,
  setSessionCookie,
} from "@/lib/session";
import { getStore } from "@/lib/store";
import { previewCustomer, previewSignInRefused } from "@/lib/preview-signin";
import type { User } from "@/lib/store/types";
import { clientKey } from "@/lib/rate-limit";
import { limitFor } from "@/lib/rate-limits";
import { checkRateLimitShared } from "@/lib/rate-limit-db";
import { safeNextPath } from "@/lib/security";
import { supabaseAuth } from "@/lib/supabase-auth";
import type { FormState } from "@/lib/form-state";

/**
 * Preview sign in. It reads an email address and creates a customer session
 * without sending mail. The role is fixed in code and the form cannot change
 * it, so a preview can never mint an admin or a lawyer. Admin and lawyer roles
 * come only from Supabase. Demo mode is refused on the live domain, so this is
 * closed there by isDemoMode().
 */
export async function previewSignIn(formData: FormData): Promise<void> {
  const next = safeNextPath(String(formData.get("next") ?? ""));

  if (!previewSignInAllowed()) {
    redirect("/login?error=" + encodeURIComponent("Sign in is unavailable here."));
  }

  const requestHeaders = await headers();
  const limit = await checkRateLimitShared(
    clientKey(requestHeaders, "preview-sign-in"),
    limitFor("preview-sign-in"),
  );
  if (!limit.ok) {
    redirect(
      "/login?error=" + encodeURIComponent("Too many attempts. Try again shortly."),
    );
  }

  const parsed = z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address.")
    .max(160)
    .safeParse(formData.get("email"));

  if (!parsed.success) {
    redirect("/login?error=" + encodeURIComponent("Enter a valid email address."));
  }

  const store = getStore();
  const existing = await store.getUserByEmail(parsed.data);

  // An address that already belongs to an admin or a lawyer is never handed a
  // session by this route.
  if (previewSignInRefused(existing?.role ?? null)) {
    redirect("/login?error=" + encodeURIComponent("This address cannot sign in here."));
  }

  const user: User =
    existing ??
    (await store.upsertUser(
      previewCustomer(parsed.data, `usr_preview_${crypto.randomUUID()}`),
    ));

  await setSessionCookie(user.id, user.sessionVersion);
  redirect(next);
}

export async function signOutAction(): Promise<void> {
  const user = await getSessionUser();
  if (user) await revokeUserSessions(user.id);
  await clearMfaTickets();
  await clearSessionCookie();
  redirect("/");
}

export async function sendMagicLink(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const requestHeaders = await headers();
  const limit = await checkRateLimitShared(
    clientKey(requestHeaders, "magic-link"),
    limitFor("magic-link"),
  );
  if (!limit.ok) {
    return { ok: false, errors: {}, message: "Too many attempts. Try again shortly." };
  }

  const parsed = z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address.")
    .safeParse(formData.get("email"));

  if (!parsed.success) {
    return {
      ok: false,
      errors: { email: parsed.error.issues[0]?.message ?? "Enter a valid email." },
      message: "",
    };
  }

  const client = await supabaseAuth();
  if (!client) {
    return {
      ok: false,
      errors: {},
      message:
        "Email sign in needs Supabase keys. In this preview, use one of the demo accounts.",
    };
  }

  const { error } = await client.auth.signInWithOtp({
    email: parsed.data,
    options: { emailRedirectTo: `${siteUrl()}/auth/callback` },
  });

  if (error) {
    return { ok: false, errors: {}, message: "The link could not be sent. Try again." };
  }

  return {
    ok: true,
    errors: {},
    message: "Check your inbox. The link signs you in and expires after one use.",
  };
}

export async function signInWithGoogle(formData: FormData): Promise<void> {
  const next = safeNextPath(String(formData.get("next") ?? ""));
  const callback = `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}`;
  const client = await supabaseAuth();
  if (!client) {
    redirect(
      "/login?error=" +
        encodeURIComponent(
          "Google sign in needs Supabase keys. Use a demo account in this preview.",
        ),
    );
  }

  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callback },
  });

  if (error || !data.url) {
    redirect("/login?error=" + encodeURIComponent("Google sign in is unavailable."));
  }

  redirect(data.url);
}

/**
 * Second onboarding step. The customer confirms the name we show on filings.
 */
export async function saveOnboardingName(formData: FormData): Promise<void> {
  const next = safeNextPath(String(formData.get("next") ?? ""));
  const user = await getSessionUser();
  if (!user) {
    redirect("/onboarding");
  }

  const parsed = z
    .string()
    .trim()
    .min(2, "Enter your full name.")
    .max(80, "Use 80 characters or fewer.")
    .safeParse(formData.get("name"));

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Enter your full name.";
    redirect(`/onboarding?next=${encodeURIComponent(next)}&error=${encodeURIComponent(message)}`);
  }

  await getStore().upsertUser({ ...user, name: parsed.data });
  redirect(next);
}
