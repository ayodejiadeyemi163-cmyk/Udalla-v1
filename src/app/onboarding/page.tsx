import type { Metadata } from "next";
import Link from "next/link";

import { GoogleSignIn } from "@/components/forms/GoogleSignIn";
import { MagicLinkForm } from "@/components/forms/MagicLinkForm";
import { previewSignIn, saveOnboardingName } from "@/app/actions/auth";
import { hasSupabaseConfig, previewSignInAllowed } from "@/lib/env";
import { getSessionUser } from "@/lib/session";
import { safeNextPath } from "@/lib/security";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create a Udalla account with Google and track your registration from start to finish.",
  robots: { index: false, follow: false },
};

const steps = [
  {
    title: "Sign in with Google",
    detail: "One click. No new password to remember.",
  },
  {
    title: "Add your business",
    detail: "Start a registration or a compliance filing.",
  },
  {
    title: "Follow every stage",
    detail: "Filings, deadlines and documents in one dashboard.",
  },
];

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  // Sign in returns here first, so the name step runs before the dashboard.
  const signInNext = `/onboarding?next=${encodeURIComponent(next)}`;
  const user = await getSessionUser();

  if (user) {
    return (
      <section className="bg-cream-50">
        <div className="wrap max-w-2xl py-14 md:py-20">
          <p className="eyebrow">Almost done</p>
          <h1 className="display mt-3 text-[clamp(2rem,1.6rem+1.8vw,3rem)]">
            Confirm your name.
          </h1>
          <p className="mt-4 text-[15.5px] leading-relaxed text-navy-950/75">
            We use it on filings and in messages from your filing team.
          </p>

          {params.error ? (
            <p className="mt-5 rounded-[10px] bg-danger-100 px-3 py-2 text-[12.5px] text-danger-600">
              {params.error}
            </p>
          ) : null}

          <form action={saveOnboardingName} className="card mt-8 p-6 md:p-8">
            <input type="hidden" name="next" value={next} />
            <label className="label" htmlFor="name">
              Full name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              className="field"
              defaultValue={user.name}
              autoComplete="name"
              minLength={2}
              maxLength={80}
              required
            />
            <p className="mt-2 text-[12px] text-slate-muted">Signed in as {user.email}</p>
            <button type="submit" className="btn btn-primary mt-6 w-full">
              Save and continue
            </button>
          </form>

          <p className="mt-5 text-[13px] text-slate-muted">
            <Link href={next} className="link-quiet">
              Skip for now
            </Link>
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-cream-50">
      <div className="wrap grid gap-10 py-12 md:py-20 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-6">
          <p className="eyebrow">Create an account</p>
          <h1 className="display mt-3 text-[clamp(2.3rem,1.9rem+2.4vw,3.8rem)]">
            Create your account.
          </h1>
          <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-navy-950/75">
            Sign in with Google to start a registration and follow it to the end.
          </p>

          <ol className="mt-9 space-y-5">
            {steps.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span className="mono mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-navy-950/15 text-[12px] text-navy-900">
                  {index + 1}
                </span>
                <span>
                  <span className="block text-[15px] font-medium text-navy-950">
                    {step.title}
                  </span>
                  <span className="mt-0.5 block text-[13.5px] text-slate-muted">
                    {step.detail}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="lg:col-span-6">
          <div className="card p-6 md:p-8">
            <p className="font-display text-[22px] tracking-[-0.02em]">Continue with Google</p>
            <p className="mt-2 text-[13px] text-slate-muted">
              Takes about a minute. No card needed.
            </p>
            <div className="mt-6">
              <GoogleSignIn next={signInNext} />
            </div>

            <div className="my-7 flex items-center gap-3">
              <span className="h-px flex-1 bg-cream-300" />
              <span className="mono text-[11px] uppercase tracking-[0.12em] text-slate-muted">
                Or use email
              </span>
              <span className="h-px flex-1 bg-cream-300" />
            </div>

            <MagicLinkForm disabled={!hasSupabaseConfig()} />

            {previewSignInAllowed() ? (
              <div className="mt-8 border-t border-cream-300 pt-6">
                <p className="text-[12.5px] text-slate-muted">
                  Preview sign in takes an email address only. No mail is sent.
                </p>
                <form action={previewSignIn} className="mt-3">
                  <input type="hidden" name="next" value={signInNext} />
                  <label className="label" htmlFor="preview-email">
                    Email
                  </label>
                  <input
                    id="preview-email"
                    name="email"
                    type="email"
                    className="field"
                    autoComplete="email"
                    required
                  />
                  <button type="submit" className="btn btn-navy mt-3 w-full">
                    Continue
                  </button>
                </form>
              </div>
            ) : null}

            <p className="mt-7 text-[13px] text-slate-muted">
              Already have an account?{" "}
              <Link href="/login" className="link-quiet">
                Log in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
