import { describe, expect, it } from "vitest";

import {
  PREVIEW_ROLE,
  nameFromEmail,
  previewCustomer,
  previewSignInRefused,
} from "./preview-signin";

describe("preview sign in rules", () => {
  it("always creates the customer role", () => {
    for (const email of ["a@example.com", "Owner@Example.com", "x.y@test.dev"]) {
      expect(previewCustomer(email, "usr_1").role).toBe("customer");
    }
    expect(PREVIEW_ROLE).toBe("customer");
  });

  it("normalises the address and builds a readable name", () => {
    const account = previewCustomer("  Jane.Doe@Example.com ", "usr_2");
    expect(account.email).toBe("jane.doe@example.com");
    expect(account.name).toBe("Jane Doe");
    expect(nameFromEmail("a@b.com")).toBe("a");
  });

  it("refuses an address that already holds a privileged role", () => {
    expect(previewSignInRefused(null)).toBe(false);
    expect(previewSignInRefused("customer")).toBe(false);
    expect(previewSignInRefused("admin")).toBe(true);
    expect(previewSignInRefused("lawyer")).toBe(true);
  });
});
