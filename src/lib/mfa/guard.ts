import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { User } from "@/lib/store/types";
import { sessionSecret } from "@/lib/env";
import {
  MFA_COOKIE,
  MFA_TICKET_MS,
  STEP_UP_COOKIE,
  STEP_UP_MS,
  mfaRequiredFor,
  signTicket,
  verifyTicket,
} from "./policy";
import { getMfaRecord } from "./store";

/**
 * Reads the two factor state for the signed in user.
 * Called by the admin and lawyer guards, so a role that must enrol cannot use
 * its pages until enrolment is complete.
 */

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export async function hasMfaTicket(userId: string): Promise<boolean> {
  const jar = await cookies();
  return verifyTicket({
    token: jar.get(MFA_COOKIE)?.value,
    kind: "mfa",
    userId,
    secret: sessionSecret(),
  });
}

export async function hasStepUp(userId: string): Promise<boolean> {
  const jar = await cookies();
  return verifyTicket({
    token: jar.get(STEP_UP_COOKIE)?.value,
    kind: "stepup",
    userId,
    secret: sessionSecret(),
  });
}

export async function grantMfaTicket(userId: string): Promise<void> {
  const token = await signTicket({
    kind: "mfa",
    userId,
    secret: sessionSecret(),
    ttlMs: MFA_TICKET_MS,
  });
  const jar = await cookies();
  jar.set(MFA_COOKIE, token, { ...cookieOptions, maxAge: MFA_TICKET_MS / 1000 });
}

export async function grantStepUp(userId: string): Promise<void> {
  const token = await signTicket({
    kind: "stepup",
    userId,
    secret: sessionSecret(),
    ttlMs: STEP_UP_MS,
  });
  const jar = await cookies();
  jar.set(STEP_UP_COOKIE, token, { ...cookieOptions, maxAge: STEP_UP_MS / 1000 });
}

export async function clearMfaTickets(): Promise<void> {
  const jar = await cookies();
  jar.delete(MFA_COOKIE);
  jar.delete(STEP_UP_COOKIE);
}

/**
 * A role that must use two factor cannot reach its pages without passing the
 * challenge. Enrolment is offered first.
 */
export async function requireMfaSatisfied(user: User): Promise<void> {
  if (!mfaRequiredFor(user.role)) return;
  const record = await getMfaRecord(user.id);
  if (!record?.enabledAt) {
    redirect("/account/security?enrol=1");
  }
  if (!(await hasMfaTicket(user.id))) {
    redirect("/login/mfa");
  }
}

/** Actions that change money, roles or exported data need a fresh challenge. */
export async function requireStepUp(user: User): Promise<void> {
  if (!mfaRequiredFor(user.role)) return;
  if (await hasStepUp(user.id)) return;
  redirect("/account/security?stepup=1");
}
