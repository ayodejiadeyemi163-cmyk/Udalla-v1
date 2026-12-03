import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionSecret } from "@/lib/env";
import { getStore } from "@/lib/store";
import type { User } from "@/lib/store/types";
import {
  SESSION_COOKIE,
  SESSION_IDLE_MS,
  SESSION_TTL_MS,
  VISITOR_COOKIE,
  sessionVersionMatches,
  signSession,
  verifySession,
} from "./session-token";

/**
 * Reads the session cookie and then the profile. A token whose version does not
 * match the profile's session_version is refused, which is what makes logout
 * and a role change take effect on every device at once.
 */
export async function getSessionUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const payload = await verifySession(token, sessionSecret());
  if (!payload) return null;

  const user = await getStore().getUser(payload.userId);
  if (!user) return null;
  if (!sessionVersionMatches(payload, user.sessionVersion)) return null;
  return user;
}

export async function setSessionCookie(userId: string, version: number): Promise<void> {
  const jar = await cookies();
  const now = Date.now();
  const token = await signSession(
    {
      userId,
      expiresAt: now + SESSION_TTL_MS,
      idleUntil: now + SESSION_IDLE_MS,
      issuedAt: now,
      version,
    },
    sessionSecret(),
  );
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

/** Ends every session for this user, not only the one in this browser. */
export async function revokeUserSessions(userId: string): Promise<number> {
  return getStore().revokeSessions(userId);
}

export async function getVisitorId(): Promise<string> {
  const jar = await cookies();
  return jar.get(VISITOR_COOKIE)?.value ?? "";
}

export async function requireUser(nextPath = "/dashboard"): Promise<User> {
  const user = await getSessionUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return user;
}
