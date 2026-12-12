import { describe, expect, it } from "vitest";

import {
  canConfirmTransfer,
  compareTransfer,
  manualTransferEnabled,
  swiftTransferEnabled,
  transferReference,
} from "./manual-payments";

describe("manual transfer flag", () => {
  it("is off by default", () => {
    expect(manualTransferEnabled({})).toBe(false);
    expect(manualTransferEnabled({ MANUAL_TRANSFER_ENABLED: "false" })).toBe(false);
    expect(manualTransferEnabled({ MANUAL_TRANSFER_ENABLED: "1" })).toBe(false);
  });

  it("is on only for the literal true", () => {
    expect(manualTransferEnabled({ MANUAL_TRANSFER_ENABLED: "true" })).toBe(true);
  });

  it("keeps the placeholder transfer provider off", () => {
    expect(swiftTransferEnabled({})).toBe(false);
    expect(swiftTransferEnabled({ SWIFT_TRANSFER_ENABLED: "true" })).toBe(true);
  });
});

describe("transfer reference", () => {
  it("is unique per order and safe to type", () => {
    expect(transferReference("UD-7F3K2")).toBe("UD-UD7F3K2");
    expect(transferReference("abc123")).toBe("UD-ABC123");
  });
});

describe("transfer matching", () => {
  it("matches the exact total", () => {
    expect(compareTransfer(389, 389)).toEqual({ status: "paid", difference: 0 });
  });

  it("detects a short transfer and refuses to confirm it", () => {
    const match = compareTransfer(300, 389);
    expect(match).toEqual({ status: "short", difference: -89 });
    expect(canConfirmTransfer(match)).toBe(false);
  });

  it("detects an over payment and allows a note", () => {
    const match = compareTransfer(400, 389);
    expect(match).toEqual({ status: "over", difference: 11 });
    expect(canConfirmTransfer(match)).toBe(true);
  });
});
