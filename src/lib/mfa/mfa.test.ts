import { describe, expect, it } from "vitest";

import { afterFailure, afterSuccess, isLocked, MAX_ATTEMPTS } from "./attempts";
import {
  decryptSecret,
  encryptSecret,
  generateRecoveryCodes,
  hashRecoveryCode,
  normaliseRecoveryCode,
  parseEncryptionKey,
} from "./crypto";
import { mfaRequiredFor, signTicket, verifyTicket } from "./policy";
import {
  base32Decode,
  base32Encode,
  generateTotpSecret,
  otpauthUrl,
  totp,
  verifyTotp,
} from "./totp";

// RFC 6238 appendix B uses the ASCII secret "12345678901234567890". It is
// built here so no key-like string sits in the source.
const RFC_SECRET = base32Encode(new TextEncoder().encode("12345678901234567890"));

describe("base32", () => {
  it("round trips bytes", () => {
    const bytes = new Uint8Array([1, 2, 3, 250, 0, 99]);
    const decoded = base32Decode(base32Encode(bytes));
    expect(Array.from(decoded ?? [])).toEqual(Array.from(bytes));
  });

  it("rejects characters outside the alphabet", () => {
    expect(base32Decode("ABC1")).toBeNull();
  });

  it("makes a secret an authenticator app can read", () => {
    const secret = generateTotpSecret();
    expect(secret.length).toBe(32);
    expect(base32Decode(secret)).not.toBeNull();
  });
});

describe("totp", () => {
  it("matches the RFC 6238 vector for the first step", async () => {
    // 59 seconds, counter 1, six digit truncation of 94287082.
    expect(await totp(RFC_SECRET, 59_000)).toBe("287082");
  });

  it("refuses a code that is not six digits", async () => {
    const result = await verifyTotp({ secret: RFC_SECRET, code: "12ab", atMs: 59_000 });
    expect(result).toEqual({ ok: false, reason: "format" });
  });

  it("accepts one step of clock drift", async () => {
    const code = (await totp(RFC_SECRET, 59_000))!;
    const result = await verifyTotp({ secret: RFC_SECRET, code, atMs: 89_000 });
    expect(result.ok).toBe(true);
  });

  it("refuses a code that was already used", async () => {
    const code = (await totp(RFC_SECRET, 59_000))!;
    const first = await verifyTotp({ secret: RFC_SECRET, code, atMs: 59_000 });
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    const second = await verifyTotp({
      secret: RFC_SECRET,
      code,
      atMs: 59_000,
      lastStep: first.step,
    });
    expect(second).toEqual({ ok: false, reason: "reused" });
  });

  it("builds a scannable otpauth url", () => {
    const url = otpauthUrl({ secret: RFC_SECRET, account: "a@b.co", issuer: "Udalla" });
    expect(url.startsWith("otpauth://totp/Udalla%3Aa%40b.co?")).toBe(true);
    expect(url).toContain(`secret=${RFC_SECRET}`);
  });
});

describe("encryption key", () => {
  const hex = "a".repeat(64);
  const base64 = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));

  it("accepts 32 bytes as hex", () => {
    expect(parseEncryptionKey(hex)?.length).toBe(32);
  });

  it("accepts 32 bytes as base64", () => {
    expect(parseEncryptionKey(base64)?.length).toBe(32);
  });

  it("rejects a missing, short or odd key", () => {
    expect(parseEncryptionKey(undefined)).toBeNull();
    expect(parseEncryptionKey("abc")).toBeNull();
    expect(parseEncryptionKey("f".repeat(30))).toBeNull();
  });
});

describe("secret storage", () => {
  const key = parseEncryptionKey("b".repeat(64))!;
  const other = parseEncryptionKey("c".repeat(64))!;

  it("encrypts and decrypts", async () => {
    const encrypted = await encryptSecret(RFC_SECRET, key);
    expect(encrypted).not.toContain(RFC_SECRET);
    expect(await decryptSecret(encrypted, key)).toBe(RFC_SECRET);
  });

  it("fails closed with the wrong key", async () => {
    const encrypted = await encryptSecret(RFC_SECRET, key);
    expect(await decryptSecret(encrypted, other)).toBeNull();
  });

  it("fails closed on tampered ciphertext", async () => {
    const encrypted = await encryptSecret(RFC_SECRET, key);
    const tampered = `${encrypted.slice(0, -2)}AA`;
    expect(await decryptSecret(tampered, key)).toBeNull();
  });
});

describe("recovery codes", () => {
  const key = parseEncryptionKey("d".repeat(64))!;

  it("makes ten unique codes", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
  });

  it("hashes with the same result for the same code, ignoring case and dashes", async () => {
    const [code] = generateRecoveryCodes(1);
    const a = await hashRecoveryCode(code!, key);
    const b = await hashRecoveryCode(code!.toLowerCase(), key);
    expect(a).toBe(b);
    expect(a).not.toContain(normaliseRecoveryCode(code!));
  });

  it("does not accept a different code", async () => {
    const [a, b] = generateRecoveryCodes(2);
    expect(await hashRecoveryCode(a!, key)).not.toBe(await hashRecoveryCode(b!, key));
  });
});

describe("tickets", () => {
  const secret = "ticket-test-secret-value";

  it("accepts a fresh ticket for the same user and kind", async () => {
    const token = await signTicket({ kind: "mfa", userId: "u1", secret, ttlMs: 1000, now: 0 });
    expect(await verifyTicket({ token, kind: "mfa", userId: "u1", secret, now: 500 })).toBe(true);
  });

  it("refuses an expired ticket", async () => {
    const token = await signTicket({ kind: "mfa", userId: "u1", secret, ttlMs: 1000, now: 0 });
    expect(await verifyTicket({ token, kind: "mfa", userId: "u1", secret, now: 2000 })).toBe(false);
  });

  it("binds the ticket to one user and one kind", async () => {
    const token = await signTicket({ kind: "mfa", userId: "u1", secret, ttlMs: 1000, now: 0 });
    expect(await verifyTicket({ token, kind: "mfa", userId: "u2", secret, now: 500 })).toBe(false);
    expect(await verifyTicket({ token, kind: "stepup", userId: "u1", secret, now: 500 })).toBe(false);
  });

  it("refuses a tampered ticket", async () => {
    const token = await signTicket({ kind: "mfa", userId: "u1", secret, ttlMs: 1000, now: 0 });
    const tampered = token.replace("u1", "u9");
    expect(await verifyTicket({ token: tampered, kind: "mfa", userId: "u9", secret, now: 500 })).toBe(false);
  });
});

describe("policy", () => {
  it("requires two factor for admin and lawyer only", () => {
    expect(mfaRequiredFor("admin")).toBe(true);
    expect(mfaRequiredFor("lawyer")).toBe(true);
    expect(mfaRequiredFor("customer")).toBe(false);
  });
});

describe("attempts", () => {
  it("locks after five failures", () => {
    let state = { failedAttempts: 0, lockedUntil: null as string | null };
    for (let index = 0; index < MAX_ATTEMPTS; index += 1) {
      state = afterFailure(state, 1_000);
    }
    expect(state.failedAttempts).toBe(MAX_ATTEMPTS);
    expect(isLocked(state.lockedUntil, 2_000)).toBe(true);
  });

  it("unlocks after the window", () => {
    const state = afterFailure({ failedAttempts: 4, lockedUntil: null }, 0);
    expect(isLocked(state.lockedUntil, 16 * 60 * 1000)).toBe(false);
  });

  it("clears on success", () => {
    expect(afterSuccess()).toEqual({ failedAttempts: 0, lockedUntil: null });
  });
});
