import { describe, expect, it } from "vitest";

import { emailFromRelatedUser, matterRowEmail, renewalFromMatterRow } from "./renewal-row";

const row = {
  id: "mat_1",
  reference: "UD-M-0001",
  service_name: "Confirmation statement",
  deadline: "2026-07-01",
  profiles: { email: "owner@example.com" },
};

describe("renewal rows", () => {
  it("reads the customer email from the joined profile", () => {
    expect(matterRowEmail(row)).toBe("owner@example.com");
  });

  it("accepts the array shape a join can return", () => {
    expect(
      emailFromRelatedUser([{ email: "joined@example.com" }, { email: "second@example.com" }]),
    ).toBe("joined@example.com");
  });

  it("returns an empty address when the join is missing or malformed", () => {
    expect(emailFromRelatedUser(null)).toBe("");
    expect(emailFromRelatedUser({ id: "x" })).toBe("");
    expect(emailFromRelatedUser({ email: 42 })).toBe("");
    expect(emailFromRelatedUser("owner@example.com")).toBe("");
  });

  it("builds the reminder with the real address, never an empty string", () => {
    const reminder = renewalFromMatterRow(row, matterRowEmail(row));
    expect(reminder).toEqual({
      id: "matter-mat_1",
      label: "Confirmation statement for UD-M-0001",
      dueAt: "2026-07-01",
      email: "owner@example.com",
      channel: "email",
    });
  });
});
