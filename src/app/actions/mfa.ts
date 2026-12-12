"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { recordAudit } from "@/lib/audit";
import { afterFailure, afterSuccess, isLocked } from "@/lib/mfa/attempts";
import {
  decryptSecret,
  encryptSecret,
  generateRecoveryCodes,
  hashRecoveryCode,
  MFA_KEY_MISSING,
  normaliseRecoveryCode,
  parseEncryptionKey,
} from "@/lib/mfa/crypto";
import { clearMfaTickets, grantMfaTicket, grantStepUp, hasStepUp } from "@/lib/mfa/guard";
import { deleteMfaRecord, getMfaRecord, saveMfaRecord } from "@/lib/mfa/store";
import { generateTotpSecret, verifyTotp } from "@/lib/mfa/totp";
import { getSessionUser } from "@/lib/session";
import { safeNextPath } from "@/lib/security";

/**
 * Two factor flows: enrol, verify at sign in, step up for a sensitive action,
 * and disable. The secret is encrypted with MFA_ENCRYPTION_KEY. Without that
 * key enrolment is refused rather than stored in the clear.
 */

const RECOVERY_COOKIE = "udalla_recovery_once";

function key(): Uint8Array | null {
  return parseEncryptionKey(process.env.MFA_ENCRYPTION_KEY);
}

function fail(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

export async function startMfaEnrolment(): Promise<void> {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=%2Faccount%2Fsecurity");

  const bytes = key();
  if (!bytes) fail("/account/security", MFA_KEY_MISSING);

  const existing = await getMfaRecord(user.id);
  if (existing?.enabledAt) fail("/account/security", "Two factor is already on.");

  const secret = generateTotpSecret();
  await saveMfaRecord({
    userId: user.id,
    secretEncrypted: await encryptSecret(secret, bytes),
    enabledAt: null,
    recoveryHashes: [],
    lastStep: 0,
    failedAttempts: 0,
    lockedUntil: null,
  });
  redirect("/account/security?enrolling=1");
}

export async function confirmMfaEnrolment(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=%2Faccount%2Fsecurity");

  const bytes = key();
  if (!bytes) fail("/account/security", MFA_KEY_MISSING);

  const record = await getMfaRecord(user.id);
  if (!record || record.enabledAt) fail("/account/security", "Start enrolment again.");

  const secret = await decryptSecret(record.secretEncrypted, bytes);
  if (!secret) fail("/account/security", "The stored secret could not be read.");

  const result = await verifyTotp({
    secret,
    code: String(formData.get("code") ?? ""),
    lastStep: record.lastStep,
  });
  if (!result.ok) fail("/account/security?enrolling=1", "That code is not valid. Try the current code.");

  const codes = generateRecoveryCodes();
  const hashes = await Promise.all(codes.map((code) => hashRecoveryCode(code, bytes)));
  await saveMfaRecord({
    ...record,
    enabledAt: new Date().toISOString(),
    recoveryHashes: hashes,
    lastStep: result.step,
    failedAttempts: 0,
    lockedUntil: null,
  });

  await grantMfaTicket(user.id);
  const jar = await cookies();
  jar.set(RECOVERY_COOKIE, codes.join(","), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/account/security",
    maxAge: 300,
  });

  await recordAudit({
    actorId: user.id,
    action: "mfa.enabled",
    target: user.id,
    meta: { role: user.role },
  });
  redirect("/account/security?codes=1");
}

export async function dismissRecoveryCodes(): Promise<void> {
  const jar = await cookies();
  jar.delete(RECOVERY_COOKIE);
  redirect("/account/security");
}

async function checkCode(
  userId: string,
  submitted: string,
): Promise<{ ok: true; step: number; recovery?: string } | { ok: false; reason: string }> {
  const record = await getMfaRecord(userId);
  if (!record?.enabledAt) return { ok: false, reason: "Two factor is not set up." };
  if (isLocked(record.lockedUntil)) {
    return { ok: false, reason: "Too many attempts. Try again later." };
  }

  const bytes = key();
  if (!bytes) return { ok: false, reason: MFA_KEY_MISSING };
  const secret = await decryptSecret(record.secretEncrypted, bytes);
  if (!secret) return { ok: false, reason: "The stored secret could not be read." };

  const code = submitted.trim();
  const looksLikeCode = /^[0-9]{6}$/.test(code.replace(/\s/g, ""));

  if (looksLikeCode) {
    const result = await verifyTotp({ secret, code, lastStep: record.lastStep });
    if (result.ok) return { ok: true, step: result.step };
    return {
      ok: false,
      reason: result.reason === "reused" ? "That code was already used." : "That code is not valid.",
    };
  }

  const hash = await hashRecoveryCode(normaliseRecoveryCode(code), bytes);
  if (!record.recoveryHashes.includes(hash)) {
    return { ok: false, reason: "That code is not valid." };
  }
  return { ok: true, step: record.lastStep, recovery: hash };
}

async function registerFailure(userId: string): Promise<void> {
  const record = await getMfaRecord(userId);
  if (!record) return;
  const next = afterFailure({
    failedAttempts: record.failedAttempts,
    lockedUntil: record.lockedUntil,
  });
  await saveMfaRecord({ ...record, ...next });
}

async function registerSuccess(userId: string, step: number, recovery?: string): Promise<void> {
  const record = await getMfaRecord(userId);
  if (!record) return;
  await saveMfaRecord({
    ...record,
    lastStep: step,
    ...afterSuccess(),
    recoveryHashes: recovery
      ? record.recoveryHashes.filter((hash) => hash !== recovery)
      : record.recoveryHashes,
  });
}

export async function verifyMfaChallenge(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  const next = safeNextPath(String(formData.get("next") ?? ""));
  if (!user) redirect("/login");

  const result = await checkCode(user.id, String(formData.get("code") ?? ""));
  if (!result.ok) {
    await registerFailure(user.id);
    fail("/login/mfa", result.reason);
  }

  await registerSuccess(user.id, result.step, result.recovery);
  await grantMfaTicket(user.id);
  redirect(next);
}

export async function confirmStepUp(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  const next = safeNextPath(String(formData.get("next") ?? ""));
  if (!user) redirect("/login");

  const result = await checkCode(user.id, String(formData.get("code") ?? ""));
  if (!result.ok) {
    await registerFailure(user.id);
    fail("/account/security?stepup=1", result.reason);
  }

  await registerSuccess(user.id, result.step, result.recovery);
  await grantStepUp(user.id);
  redirect(next);
}

export async function disableMfa(formData: FormData): Promise<void> {
  // The confirmation flag is not needed: the step-up cookie is the proof.
  void formData;
  const user = await getSessionUser();
  if (!user) redirect("/login");

  // An admin cannot switch their own second factor off without a fresh code.
  if (!(await hasStepUp(user.id))) {
    fail("/account/security?stepup=1", "Confirm a code before turning two factor off.");
  }

  await deleteMfaRecord(user.id);
  await clearMfaTickets();
  await recordAudit({
    actorId: user.id,
    action: "mfa.disabled",
    target: user.id,
    meta: { role: user.role },
  });
  redirect("/account/security?disabled=1");
}
