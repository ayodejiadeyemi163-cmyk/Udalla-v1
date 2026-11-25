import { describe, expect, it } from "vitest";

import { SESSION_IDLE_MS, SESSION_TTL_MS, signSession, verifySession } from "./session-token";

const secret = "test-secret-value-for-session-tests";

function payload(now: number) {
  return {
    userId: "user-1",
    expiresAt: now + SESSION_TTL_MS,
    idleUntil: now + SESSION_IDLE_MS,
    issuedAt: now,
  };
}

describe("session token", () => {
  it("round trips a valid token", async () => {
    const now = Date.now();
    const token = await signSession(payload(now), secret);
    const result = await verifySession(token, secret, now + 1000);
    expect(result?.userId).toBe("user-1");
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
});
