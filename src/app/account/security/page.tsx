import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  confirmMfaEnrolment,
  confirmStepUp,
  disableMfa,
  dismissRecoveryCodes,
  startMfaEnrolment,
} from "@/app/actions/mfa";
import { brand } from "@/config/brand";
import { sessionSecret } from "@/lib/env";
import { decryptSecret, parseEncryptionKey, MFA_KEY_MISSING } from "@/lib/mfa/crypto";
import { hasMfaTicket, hasStepUp } from "@/lib/mfa/guard";
import { mfaRequiredFor } from "@/lib/mfa/policy";
import { getMfaRecord } from "@/lib/mfa/store";
import { otpauthUrl } from "@/lib/mfa/totp";
import { getSessionUser } from "@/lib/session";
import { safeNextPath } from "@/lib/security";

export const metadata: Metadata = {
  title: "Sign in security",
  robots: { index: false, follow: false },
};

const RECOVERY_COOKIE = "udalla_recovery_once";

export default async function SecurityPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    enrol?: string;
    enrolling?: string;
    codes?: string;
    stepup?: string;
    disabled?: string;
    next?: string;
  }>;
}) {
  const params = await searchParams;
  const user = await getSessionUser();
  if (!user) redirect("/login?next=%2Faccount%2Fsecurity");

  const record = await getMfaRecord(user.id);
  const enabled = Boolean(record?.enabledAt);
  const key = parseEncryptionKey(process.env.MFA_ENCRYPTION_KEY);
  const pendingSecret =
    !enabled && record && key ? await decryptSecret(record.secretEncrypted, key) : null;
  const next = safeNextPath(params.next);
  const signedIn = await hasMfaTicket(user.id);
  const stepped = await hasStepUp(user.id);

  const jar = await cookies();
  const recoveryCodes = params.codes ? (jar.get(RECOVERY_COOKIE)?.value ?? "") : "";

  return (
    <section className="bg-cream-50">
      <div className="wrap max-w-2xl py-12">
        <p className="eyebrow">Account</p>
        <h1 className="display mt-3 text-[clamp(1.8rem,1.5rem+1.4vw,2.6rem)]">
          Sign in security
        </h1>
        <p className="mt-4 text-[14px] leading-relaxed text-slate-muted">
          {mfaRequiredFor(user.role)
            ? "Admin and lawyer accounts must use a second step at sign in."
            : "A second step is optional for customer accounts."}
        </p>

        {params.error ? (
          <p className="mt-5 rounded-[10px] bg-danger-100 px-3 py-2 text-[12.5px] text-danger-600">
            {params.error}
          </p>
        ) : null}
        {params.disabled ? (
          <p className="mt-5 rounded-[10px] bg-cream-200 px-3 py-2 text-[12.5px]">
            Two factor is off for this account.
          </p>
        ) : null}
        {!key ? (
          <p className="mt-5 rounded-[10px] bg-danger-100 px-3 py-2 text-[12.5px] text-danger-600">
            {MFA_KEY_MISSING}
          </p>
        ) : null}

        {recoveryCodes ? (
          <div className="mt-6 rounded-[14px] border border-cream-300 bg-cream-100 p-5">
            <h2 className="font-medium">Save your recovery codes now</h2>
            <p className="mt-2 text-[13px] text-slate-muted">
              Each code works once. They are shown only on this screen.
            </p>
            <ul className="mono mt-4 grid grid-cols-2 gap-2 text-[13px]">
              {recoveryCodes.split(",").map((code) => (
                <li key={code}>{code}</li>
              ))}
            </ul>
            <form action={dismissRecoveryCodes} className="mt-4">
              <button type="submit" className="btn btn-navy">
                I have saved them
              </button>
            </form>
          </div>
        ) : null}

        {!enabled ? (
          <div className="mt-6 rounded-[14px] border border-cream-300 bg-cream-100 p-5">
            <h2 className="font-medium">Turn on two factor</h2>
            <p className="mt-2 text-[13px] text-slate-muted">
              Use any authenticator app. You will enter a six digit code to finish.
            </p>
            {!pendingSecret ? (
              <form action={startMfaEnrolment} className="mt-4">
                <button type="submit" className="btn btn-navy" disabled={!key}>
                  Start setup
                </button>
              </form>
            ) : (
              <div className="mt-4 space-y-4">
                <p className="text-[13px]">
                  Add this key to your app, then enter the code it shows.
                </p>
                <code className="mono block break-all rounded-[8px] bg-cream-200 px-3 py-2 text-[12.5px]">
                  {pendingSecret}
                </code>
                <p className="mono break-all text-[11px] text-slate-muted">
                  {otpauthUrl({
                    secret: pendingSecret,
                    account: user.email,
                    issuer: brand.name,
                  })}
                </p>
                <form action={confirmMfaEnrolment} className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="label" htmlFor="enrol-code">
                      Six digit code
                    </label>
                    <input
                      id="enrol-code"
                      name="code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      className="field w-40"
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-navy">
                    Turn on
                  </button>
                </form>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-6 rounded-[14px] border border-cream-300 bg-cream-100 p-5">
            <h2 className="font-medium">Two factor is on</h2>
            <p className="mt-2 text-[13px] text-slate-muted">
              {signedIn
                ? "This browser has passed the challenge."
                : "This browser has not passed the challenge yet."}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/login/mfa" className="btn btn-quiet">
                Enter a code
              </Link>
              <form action={disableMfa}>
                <button type="submit" className="btn btn-quiet" disabled={!stepped}>
                  Turn off
                </button>
              </form>
            </div>
            {!stepped ? (
              <p className="mt-3 text-[12.5px] text-slate-muted">
                Turning two factor off needs a fresh code below.
              </p>
            ) : null}
          </div>
        )}

        {params.stepup || (!stepped && mfaRequiredFor(user.role) && next !== "/dashboard") ? (
          <div className="mt-6 rounded-[14px] border border-cream-300 bg-cream-100 p-5">
            <h2 className="font-medium">Confirm it is you</h2>
            <p className="mt-2 text-[13px] text-slate-muted">
              A fresh code stays valid for ten minutes.
            </p>
            <form action={confirmStepUp} className="mt-4 flex flex-wrap items-end gap-3">
              <input type="hidden" name="next" value={next} />
              <div>
                <label className="label" htmlFor="stepup-code">
                  Code or recovery code
                </label>
                <input
                  id="stepup-code"
                  name="code"
                  className="field w-56"
                  autoComplete="one-time-code"
                  required
                />
              </div>
              <button type="submit" className="btn btn-navy">
                Confirm
              </button>
            </form>
          </div>
        ) : null}

        <p className="mt-8 text-[12.5px] text-slate-muted">
          Lost your device? Use a recovery code, or write to {brand.supportEmail}.
        </p>
      </div>
    </section>
  );
}
