import { beforeEach, describe, expect, it } from "vitest";

import { resetDemoStore } from "./store/demo";
import { demoStore } from "./store/demo";
import { sessionVersionMatches, type SessionPayload } from "./session-token";
import type { User } from "./store/types";

function account(sessionVersion = 0): User {
  return {
    id: "usr_revoke",
    email: "owner@example.com",
    name: "Owner",
    role: "customer",
    sessionVersion,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

function token(version: number): SessionPayload {
  return {
    userId: "usr_revoke",
    expiresAt: Date.now() + 1_000_000,
    idleUntil: Date.now() + 1_000_000,
    issuedAt: Date.now(),
    version,
  };
}

beforeEach(() => {
  resetDemoStore();
});

describe("session revocation in the store", () => {
  it("bumps the version on logout, so the old token stops matching", async () => {
    await demoStore.upsertUser(account(0));
    expect(sessionVersionMatches(token(0), 0)).toBe(true);

    const version = await demoStore.revokeSessions("usr_revoke");

    expect(version).toBe(1);
    const stored = await demoStore.getUser("usr_revoke");
    expect(stored?.sessionVersion).toBe(1);
    expect(sessionVersionMatches(token(0), stored?.sessionVersion ?? 0)).toBe(false);
    expect(sessionVersionMatches(token(1), stored?.sessionVersion ?? 0)).toBe(true);
  });

  it("bumps the version on a role change, so every session is invalidated", async () => {
    await demoStore.upsertUser(account(0));
    const changed = await demoStore.upsertUser({ ...account(0), role: "admin" });

    expect(changed.role).toBe("admin");
    expect(changed.sessionVersion).toBe(1);
    expect(sessionVersionMatches(token(0), changed.sessionVersion)).toBe(false);
  });

  it("does not bump the version for an ordinary profile edit", async () => {
    await demoStore.upsertUser(account(3));
    const renamed = await demoStore.upsertUser({ ...account(3), name: "New Name" });
    expect(renamed.name).toBe("New Name");
    expect(renamed.sessionVersion).toBe(3);
  });
});
