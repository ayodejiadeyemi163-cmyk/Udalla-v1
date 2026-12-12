import { describe, expect, it } from "vitest";

import { retention } from "@/config/retention";
import {
  pseudonymFor,
  retentionCutoffs,
  runRetention,
  type PurgeStore,
} from "./retention";

function fakeStore() {
  const calls: string[] = [];
  const store: PurgeStore = {
    async purgeExpired(cutoffs) {
      calls.push(`expired:${cutoffs.draftsBefore}`);
      return { drafts: 3, leads: 2, emails: 1, audit: 4 };
    },
    async listOpenDeletionRequests() {
      return [
        { id: "req-1", userId: "user-1", email: "a@example.com" },
        { id: "req-2", userId: "user-2", email: "b@example.com" },
      ];
    },
    async purgeUser(input) {
      calls.push(`purge:${input.userId}:${input.pseudonym}`);
      return { drafts: 1, leads: 1, emails: 1, auditPseudonymised: 2 };
    },
    async completeDeletionRequest(id) {
      calls.push(`done:${id}`);
    },
  };
  return { store, calls };
}

describe("retention cutoffs", () => {
  const now = new Date("2026-12-12T12:00:00.000Z");

  it("uses the configured draft, lead, outbox and audit periods", () => {
    const cutoffs = retentionCutoffs(now);
    const expectDays = (iso: string, days: number) =>
      Math.round((now.getTime() - new Date(iso).getTime()) / 86_400_000) === days;

    expect(expectDays(cutoffs.draftsBefore, retention.draftDays)).toBe(true);
    expect(cutoffs.leadsBefore < now.toISOString()).toBe(true);
    expect(cutoffs.emailsBefore < now.toISOString()).toBe(true);
    // Two years for audit rows and 24 months for enquiries are the same span.
    expect(cutoffs.auditBefore).toBe(cutoffs.emailsBefore);
  });
});

describe("retention job", () => {
  it("purges expired rows and handles every open deletion request", async () => {
    const { store, calls } = fakeStore();
    const report = await runRetention(store, new Date("2026-12-12T12:00:00.000Z"));

    expect(report.drafts).toBe(5);
    expect(report.leads).toBe(4);
    expect(report.emails).toBe(3);
    expect(report.audit).toBe(8);
    expect(report.deletionRequests).toBe(2);
    expect(report.pseudonyms).toHaveLength(2);
    expect(calls.filter((call) => call.startsWith("done:"))).toEqual([
      "done:req-1",
      "done:req-2",
    ]);
  });

  it("makes a stable pseudonym that does not contain the user id", async () => {
    const first = await pseudonymFor("user-123");
    const second = await pseudonymFor("user-123");
    expect(first).toBe(second);
    expect(first.startsWith("deleted-")).toBe(true);
    expect(first).not.toContain("user-123");
    expect(await pseudonymFor("user-456")).not.toBe(first);
  });
});
