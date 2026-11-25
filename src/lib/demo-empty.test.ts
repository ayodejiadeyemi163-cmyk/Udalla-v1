import { beforeEach, describe, expect, it } from "vitest";

import { exportDemoState, importDemoState, resetDemoStore } from "./store/demo";

interface Snapshot {
  users: unknown[];
  orders: unknown[];
  matters: unknown[];
  messages: unknown[];
  documents: unknown[];
  leads: unknown[];
  reviews: unknown[];
  priceChanges: unknown[];
  emails: unknown[];
  audit: unknown[];
  lawyers: unknown[];
  drafts: unknown[];
  guides: unknown[];
  faqs: unknown[];
  settings: unknown;
}

function snapshot(): Snapshot {
  return JSON.parse(exportDemoState()) as Snapshot;
}

beforeEach(() => {
  resetDemoStore();
});

describe("preview store starts empty", () => {
  it("has no demo customers, orders, matters, messages or outbox records", () => {
    const state = snapshot();
    expect(state.users).toEqual([]);
    expect(state.orders).toEqual([]);
    expect(state.matters).toEqual([]);
    expect(state.messages).toEqual([]);
    expect(state.documents).toEqual([]);
    expect(state.leads).toEqual([]);
    expect(state.reviews).toEqual([]);
    expect(state.priceChanges).toEqual([]);
    expect(state.emails).toEqual([]);
    expect(state.audit).toEqual([]);
    expect(state.lawyers).toEqual([]);
    expect(state.drafts).toEqual([]);
  });

  it("keeps product content: guides, FAQs and settings", () => {
    const state = snapshot();
    expect(state.guides.length).toBeGreaterThan(0);
    expect(state.faqs.length).toBeGreaterThan(0);
    expect(state.settings).toBeTruthy();
  });

  it("drops records seeded by an older preview when state is imported", () => {
    const stored = snapshot() as Snapshot & Record<string, unknown>;
    stored.users = [
      {
        id: "usr_demo_customer",
        email: "demo.customer@udalla.org",
        name: "Demo Customer",
        role: "customer",
        createdAt: new Date(0).toISOString(),
      },
    ];
    stored.orders = [{ id: "ord_demo_open" }];
    stored.matters = [{ id: "mat_demo_1" }];
    stored.messages = [{ id: "msg_1" }];
    stored.emails = [{ id: "email_seed" }];
    stored.audit = [{ id: "audit_seed" }];

    importDemoState(JSON.stringify(stored));

    const restored = snapshot();
    expect(restored.users).toEqual([]);
    expect(restored.orders).toEqual([]);
    expect(restored.matters).toEqual([]);
    expect(restored.messages).toEqual([]);
    expect(restored.emails).toEqual([]);
    expect(restored.audit).toEqual([]);
  });
});
