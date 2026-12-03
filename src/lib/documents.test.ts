import { describe, expect, it } from "vitest";

import { isDownloadable, isQuarantined } from "./documents";

describe("document download rules", () => {
  it("serves a file only after the scanner marked it clean", () => {
    expect(isDownloadable({ scanStatus: "clean" })).toBe(true);
  });

  it("refuses pending, errored and infected files", () => {
    expect(isDownloadable({ scanStatus: "pending" })).toBe(false);
    expect(isDownloadable({ scanStatus: "error" })).toBe(false);
    expect(isDownloadable({ scanStatus: "infected" })).toBe(false);
  });

  it("refuses a record with no scan status at all", () => {
    expect(isDownloadable({})).toBe(false);
    expect(isDownloadable(null)).toBe(false);
    expect(isDownloadable(undefined)).toBe(false);
  });

  it("recognises a quarantined file", () => {
    expect(isQuarantined({ scanStatus: "infected" })).toBe(true);
    expect(isQuarantined({ scanStatus: "clean" })).toBe(false);
  });
});
