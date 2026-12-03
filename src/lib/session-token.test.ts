import { describe, expect, it } from "vitest";

import {
  SESSION_IDLE_MS,
  SESSION_TTL_MS,
  sessionVersionMatches,
  sessionVersionOnWrite,
  signSession,
  verifySession,
} from "./session-token";

const secret = "test-secret-value-for-session-tests";

function payload(now: number, version = 0) {
  return {
    userId: "user-1",
    expiresAt: now + SESSION_TTL_MS,
    idleUntil: now + SESSION_IDLE_MS,
    issuedAt: now,
    version,
  };
}

describe("session token", () => {
  it("round trips a valid token", async () => {
    const now = Date.now();
    const token = await signSession(payload(now), secret);
    const result = await verifySession(token, secret, now + 1000);
    expect(result?.userId).toBe("user-1");
    expect(result?.version).toBe(0);
  });

  it("carries the session version", async () => {
    const now = Date.now();
    const token = await signSession(payload(now, 4), secret);
    const result = await verifySession(token, secret, now);
    expect(result?.version).toBe(4);
  });

  it("rejects a tampered version", async () => {
    const now = Date.now();
    const token = await signSession(payload(now, 0), secret);
    const parts = token.split(".");
    parts[4] = "9";
    expect(await verifySession(parts.join("."), secret, now)).toBeNull();
  });

  it("rejects a tampered user id", async () => {
    const now = Date.now();
    const token = await signSession(payload(now), secret);
    const tampered = token.replace("user-1", "user-2");
    expect(await verifySession(tampered, secret, now)).toBeNull();
  });

  it("rejects an idle expiry", async () => {
    const now = Date.now();
    const token = await signSession(payload(now), secret);
    expect(await verifySession(token, secret, now + SESSION_IDLE_MS + 1)).toBeNull();
  });

  it("rejects a wrong secret", async () => {
    const now = Date.now();
    const token = await signSession(payload(now), secret);
    expect(await verifySession(token, "another-secret", now)).toBeNull();
  });

  it("rejects a malformed token", async () => {
    expect(await verifySession("not-a-token", secret)).toBeNull();
  });

  it("rejects a token in the older five part format", async () => {
    const now = Date.now();
    const legacy = `user-1.${now + SESSION_TTL_MS}.${now + SESSION_IDLE_MS}.${now}.deadbeef`;
    expect(await verifySession(legacy, secret, now)).toBeNull();
  });
});

describe("session revocation", () => {
  it("accepts a token only while its version matches the profile", () => {
    const now = Date.now();
    expect(sessionVersionMatches(payload(now, 2), 2)).toBe(true);
    expect(sessionVersionMatches(payload(now, 2), 3)).toBe(false);
    expect(sessionVersionMatches(payload(now, 0), 1)).toBe(false);
  });

  it("bumps the version when a role changes", () => {
    expect(
      sessionVersionOnWrite(
        { role: "customer", sessionVersion: 2 },
        { role: "admin", sessionVersion: 2 },
      ),
    ).toBe(3);
    expect(
      sessionVersionOnWrite(
        { role: "lawyer", sessionVersion: 5 },
        { role: "customer", sessionVersion: 5 },
      ),
    ).toBe(6);
  });

  it("keeps the version on an ordinary profile edit", () => {
    expect(
      sessionVersionOnWrite(
        { role: "customer", sessionVersion: 2 },
        { role: "customer", sessionVersion: 2 },
      ),
    ).toBe(2);
  });

  it("starts a new profile at version zero", () => {
    expect(sessionVersionOnWrite(null, { role: "customer" })).toBe(0);
    expect(sessionVersionOnWrite(null, { role: "admin", sessionVersion: 0 })).toBe(0);
  });
});
