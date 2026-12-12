import { describe, expect, it, vi } from "vitest";

import { buildEvent, captureError, dsnConfig, scrubText } from "./monitoring";

describe("scrubText", () => {
  it("removes email addresses", () => {
    expect(scrubText("failed for amara.okafor+billing@example.co.uk")).not.toContain("@example.co.uk");
  });

  it("removes query strings", () => {
    expect(scrubText("GET /api/documents?token=abc123&email=a@b.co")).toContain("?[redacted]");
  });

  it("removes phone numbers", () => {
    const out = scrubText("Call +1 (713) 887-5886 about the order");
    expect(out).toContain("[number]");
    expect(out).not.toContain("5886");
  });

  it("removes long tokens", () => {
    const out = scrubText("bearer sb_secret_COYbD8xyzAbCdEfGhIjKlMn");
    expect(out).toContain("[token]");
    expect(out).not.toContain("COYbD8xyz");
  });
});

describe("buildEvent", () => {
  it("carries no personal fields and no request body", () => {
    const event = buildEvent(new Error("Upload for amara@example.com failed with token abcdefghijklmnopqrstuvwxyz"), {
      path: "/api/documents/upload?email=amara@example.com",
      method: "POST",
    });
    const json = JSON.stringify(event);

    expect(json).not.toContain("amara@example.com");
    expect(json).not.toContain("?email=");
    expect(json).not.toContain("request");
    expect(json).not.toContain("user");
    expect(json).not.toContain("cookie");
    expect(event.tags.path).toBe("/api/documents/upload");
  });
});

describe("dsn", () => {
  it("reads the public key and project from the DSN", () => {
    expect(dsnConfig("https://abc123@sentry.io/42")).toEqual({
      storeUrl: "https://sentry.io/api/42/store/",
      publicKey: "abc123",
    });
  });

  it("treats a missing or broken DSN as off", () => {
    expect(dsnConfig(undefined)).toBeNull();
    expect(dsnConfig("not a url")).toBeNull();
  });
});

describe("captureError", () => {
  it("does nothing when the DSN is unset", async () => {
    const previous = process.env.SENTRY_DSN;
    delete process.env.SENTRY_DSN;
    const fetchImpl = vi.fn();
    expect(await captureError(new Error("x"), {}, fetchImpl as unknown as typeof fetch)).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
    if (previous) process.env.SENTRY_DSN = previous;
  });

  it("never throws when the transport fails", async () => {
    const previous = process.env.SENTRY_DSN;
    process.env.SENTRY_DSN = "https://abc123@sentry.io/42";
    const fetchImpl = vi.fn().mockRejectedValue(new Error("offline"));
    expect(await captureError(new Error("x"), {}, fetchImpl as unknown as typeof fetch)).toBe(false);
    if (previous) process.env.SENTRY_DSN = previous;
    else delete process.env.SENTRY_DSN;
  });

  it("sends a scrubbed event when configured", async () => {
    const previous = process.env.SENTRY_DSN;
    process.env.SENTRY_DSN = "https://abc123@sentry.io/42";
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true });
    expect(
      await captureError(new Error("owner@example.com broke"), { path: "/x" }, fetchImpl as unknown as typeof fetch),
    ).toBe(true);
    const body = String((fetchImpl.mock.calls[0]?.[1] as RequestInit).body);
    expect(body).not.toContain("owner@example.com");
    if (previous) process.env.SENTRY_DSN = previous;
    else delete process.env.SENTRY_DSN;
  });
});
