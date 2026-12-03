import { describe, expect, it } from "vitest";

import {
  sendDueReminders,
  type ReminderEmail,
  type ReminderRenewal,
  type ReminderSources,
} from "./reminders-core";

const NOW = Date.parse("2026-06-01T00:00:00.000Z");

function source(renewals: ReminderRenewal[]) {
  const sent: ReminderEmail[] = [];
  const sources: ReminderSources = {
    async listRenewals() {
      return renewals;
    },
    async listEmails() {
      return sent.map((email) => ({ template: email.template }));
    },
    async send(email) {
      sent.push(email);
    },
  };
  return { sources, sent };
}

const renewals: ReminderRenewal[] = [
  {
    id: "matter-thirty",
    label: "Confirmation statement for UD-AAA00001",
    dueAt: "2026-07-01",
    email: "thirty@example.com",
  },
  {
    id: "matter-seven",
    label: "Annual report for UD-BBB00002",
    dueAt: "2026-06-08",
    email: "seven@example.com",
  },
  {
    id: "matter-later",
    label: "Registered agent renewal for UD-CCC00003",
    dueAt: "2026-08-01",
    email: "later@example.com",
  },
];

describe("reminder run", () => {
  it("emails the 30 day and 7 day deadlines to the customer address", async () => {
    const { sources, sent } = source(renewals);
    const count = await sendDueReminders(sources, NOW);

    expect(count).toBe(2);
    expect(sent.map((email) => email.to).sort()).toEqual([
      "seven@example.com",
      "thirty@example.com",
    ]);
    expect(sent.map((email) => email.template).sort()).toEqual([
      "reminder:matter-seven:7",
      "reminder:matter-thirty:30",
    ]);
    expect(sent.some((email) => email.to === "later@example.com")).toBe(false);
  });

  it("sends nothing twice when the job runs again", async () => {
    const { sources, sent } = source(renewals);

    expect(await sendDueReminders(sources, NOW)).toBe(2);
    expect(await sendDueReminders(sources, NOW)).toBe(0);

    expect(sent).toHaveLength(2);
    expect(new Set(sent.map((email) => email.template)).size).toBe(2);
  });

  it("skips a reminder with no customer address", async () => {
    const { sources, sent } = source([
      { id: "matter-empty", label: "No address", dueAt: "2026-07-01", email: "" },
    ]);
    expect(await sendDueReminders(sources, NOW)).toBe(0);
    expect(sent).toHaveLength(0);
  });

  it("moves the window with the clock, so a 30 day deadline is not 29 or 31", async () => {
    const { sources, sent } = source([
      { id: "matter-1", label: "One day later", dueAt: "2026-07-02", email: "a@example.com" },
    ]);
    expect(await sendDueReminders(sources, NOW)).toBe(0);
    expect(sent).toHaveLength(0);
  });
});
