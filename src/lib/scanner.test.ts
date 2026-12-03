import { describe, expect, it } from "vitest";

import {
  quarantineKey,
  scanStoredFile,
  scannerRequest,
  scannerTarget,
} from "./scanner";

const ENV = {
  UPLOAD_SCANNER_URL: "https://scanner.internal.example.com/scan",
  UPLOAD_SCANNER_TOKEN: "scanner-token",
};

interface Call {
  url: string;
  init?: RequestInit;
}

function fakeFetch(answer: () => Promise<Response> | Response) {
  const calls: Call[] = [];
  const impl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return answer();
  }) as unknown as typeof fetch;
  return { impl, calls };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("scanner configuration", () => {
  it("stays off without a URL or without a token", () => {
    expect(scannerTarget({})).toBeNull();
    expect(scannerTarget({ UPLOAD_SCANNER_URL: ENV.UPLOAD_SCANNER_URL })).toBeNull();
    expect(scannerTarget({ UPLOAD_SCANNER_TOKEN: ENV.UPLOAD_SCANNER_TOKEN })).toBeNull();
  });

  it("refuses a public http address, so documents are never sent in clear text", () => {
    expect(
      scannerTarget({
        UPLOAD_SCANNER_URL: "http://scanner.example.com/scan",
        UPLOAD_SCANNER_TOKEN: "t",
      }),
    ).toBeNull();
  });

  it("keeps the configured https endpoint and token", () => {
    expect(scannerTarget(ENV)).toEqual({
      url: "https://scanner.internal.example.com/scan",
      token: "scanner-token",
    });
  });

  it("allows loopback http for local development only", () => {
    expect(
      scannerTarget({
        UPLOAD_SCANNER_URL: "http://127.0.0.1:8080/scan",
        UPLOAD_SCANNER_TOKEN: "t",
      }),
    ).not.toBeNull();
  });
});

describe("scanning a stored file", () => {
  it("leaves the file pending when no scanner is configured", async () => {
    const { impl, calls } = fakeFetch(() => jsonResponse({ clean: true }));
    expect(await scanStoredFile({ storageKey: "u/1.pdf", mime: "application/pdf" }, impl, {})).toBe(
      "pending",
    );
    expect(calls).toHaveLength(0);
  });

  it("sends a reference and a mime type, never the document or the customer", async () => {
    const { impl, calls } = fakeFetch(() => jsonResponse({ clean: true }));
    expect(scannerRequest("user-1/file.pdf", "application/pdf")).toEqual({
      storageKey: "user-1/file.pdf",
      mime: "application/pdf",
    });

    await scanStoredFile({ storageKey: "user-1/file.pdf", mime: "application/pdf" }, impl, ENV);

    expect(calls).toHaveLength(1);
    const body = JSON.parse(String(calls[0]?.init?.body)) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(["mime", "storageKey"]);
    const headers = calls[0]?.init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer scanner-token");
  });

  it("marks a clean answer as clean", async () => {
    const { impl } = fakeFetch(() => jsonResponse({ clean: true }));
    expect(await scanStoredFile({ storageKey: "k", mime: "image/png" }, impl, ENV)).toBe("clean");
  });

  it("quarantines anything that is not an explicit clean", async () => {
    const answers: unknown[] = [{ clean: false }, {}, { clean: "yes" }, { verdict: "ok" }];
    for (const answer of answers) {
      const { impl } = fakeFetch(() => jsonResponse(answer));
      expect(await scanStoredFile({ storageKey: "k", mime: "image/png" }, impl, ENV)).toBe(
        "infected",
      );
    }
  });

  it("records an error when the scanner fails or cannot be reached", async () => {
    const failing = fakeFetch(() => jsonResponse({ clean: true }, 503));
    expect(await scanStoredFile({ storageKey: "k", mime: "image/png" }, failing.impl, ENV)).toBe(
      "error",
    );

    const broken = fakeFetch(() => {
      throw new Error("connection refused");
    });
    expect(await scanStoredFile({ storageKey: "k", mime: "image/png" }, broken.impl, ENV)).toBe(
      "error",
    );
  });

  it("moves an infected file out of the live prefix", () => {
    expect(quarantineKey("user-1/file.pdf")).toBe("quarantine/user-1/file.pdf");
    expect(quarantineKey("quarantine/user-1/file.pdf")).toBe("quarantine/user-1/file.pdf");
    expect(quarantineKey("/user-1/file.pdf")).toBe("quarantine/user-1/file.pdf");
  });
});
