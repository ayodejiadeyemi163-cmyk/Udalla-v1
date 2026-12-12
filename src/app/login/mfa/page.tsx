import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { verifyMfaChallenge } from "@/app/actions/mfa";
import { brand } from "@/config/brand";
import { getMfaRecord } from "@/lib/mfa/store";
import { getSessionUser } from "@/lib/session";
import { safeNextPath } from "@/lib/security";

export const metadata: Metadata = {
  title: "Second step",
  robots: { index: false, follow: false },
};

export default async function MfaChallengePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const record = await getMfaRecord(user.id);
  if (!record?.enabledAt) redirect("/account/security?enrol=1");

  return (
    <section className="bg-cream-50">
      <div className="wrap max-w-xl py-16">
        <p className="eyebrow">Second step</p>
        <h1 className="display mt-3 text-[clamp(1.8rem,1.5rem+1.4vw,2.6rem)]">
          Enter your code
        </h1>
        <p className="mt-4 text-[14px] text-slate-muted">
          Open your authenticator app and enter the six digit code. A recovery code
          also works.
        </p>

        {params.error ? (
          <p className="mt-5 rounded-[10px] bg-danger-100 px-3 py-2 text-[12.5px] text-danger-600">
            {params.error}
          </p>
        ) : null}

        <form action={verifyMfaChallenge} className="mt-6 space-y-3">
          <input type="hidden" name="next" value={next} />
          <label className="label" htmlFor="mfa-code">
            Code or recovery code
          </label>
          <input
            id="mfa-code"
            name="code"
            className="field w-64"
            autoComplete="one-time-code"
            autoFocus
            required
          />
          <button type="submit" className="btn btn-navy">
            Continue
          </button>
        </form>

        <p className="mt-8 text-[12.5px] text-slate-muted">
          Lost your device and your codes? Write to {brand.supportEmail}.
        </p>
      </div>
    </section>
  );
}
