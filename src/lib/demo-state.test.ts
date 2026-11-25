import { beforeEach, describe, expect, it } from "vitest";

import { exportDemoState, importDemoState, resetDemoStore } from "./store/demo";

beforeEach(() => {
  resetDemoStore();
});

describe("importDemoState", () => {
  it("backfills website collections when the stored state predates them", () => {
    const stored = JSON.parse(exportDemoState()) as Record<string, unknown>;
    delete stored.websiteLeads;
    delete stored.websiteProjects;

    importDemoState(JSON.stringify(stored));

    const restored = JSON.parse(exportDemoState()) as Record<string, unknown>;
    expect(Array.isArray(restored.websiteLeads)).toBe(true);
    expect(Array.isArray(restored.websiteProjects)).toBe(true);
    expect(Array.isArray(restored.orders)).toBe(true);
  });

  it("keeps stored entries and fills a collection that was not an array", () => {
    const stored = JSON.parse(exportDemoState()) as Record<string, unknown>;
    stored.websiteProjects = null;
    stored.users = [
      {
        id: "usr_kept",
        email: "kept@example.com",
        name: "Kept User",
        role: "customer",
        createdAt: new Date(0).toISOString(),
      },
    ];

    importDemoState(JSON.stringify(stored));

    const restored = JSON.parse(exportDemoState()) as {
      users: { id: string }[];
      websiteProjects: unknown[];
      settings: unknown;
    };
    expect(restored.users.map((user) => user.id)).toEqual(["usr_kept"]);
    expect(Array.isArray(restored.websiteProjects)).toBe(true);
    expect(restored.settings).toBeTruthy();
  });
});
