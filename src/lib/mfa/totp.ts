/**
 * Time based one time passwords (RFC 6238) and base32, Web Crypto only.
 * Kept small on purpose: this file is the whole TOTP implementation.
 */

import { toArrayBuffer } from "./bytes";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const encoder = new TextEncoder();

export const TOTP_PERIOD_SECONDS = 30;
export const TOTP_DIGITS = 6;

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

export function base32Decode(input: string): Uint8Array | null {
  const clean = input.toUpperCase().replace(/[\s=-]/g, "");
  if (clean.length === 0) return null;
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (const character of clean) {
    const index = ALPHABET.indexOf(character);
    if (index === -1) return null;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(output);
}

/** 20 random bytes, the length authenticator apps expect. */
export function generateTotpSecret(): string {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return base32Encode(bytes);
}

export async function hotp(
  secret: string,
  counter: number,
  digits: number = TOTP_DIGITS,
): Promise<string | null> {
  const keyBytes = base32Decode(secret);
  if (!keyBytes) return null;

  const buffer = new ArrayBuffer(8);
  const view = new DataView(buffer);
  view.setUint32(0, Math.floor(counter / 2 ** 32));
  view.setUint32(4, counter >>> 0);

  const key = await crypto.subtle.importKey(
    "raw",
    toArrayBuffer(keyBytes),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, buffer));
  const offset = digest[digest.length - 1]! & 0x0f;
  const binary =
    ((digest[offset]! & 0x7f) << 24) |
    ((digest[offset + 1]! & 0xff) << 16) |
    ((digest[offset + 2]! & 0xff) << 8) |
    (digest[offset + 3]! & 0xff);
  return String(binary % 10 ** digits).padStart(digits, "0");
}

export function stepAt(atMs: number = Date.now(), period: number = TOTP_PERIOD_SECONDS): number {
  return Math.floor(atMs / 1000 / period);
}

export async function totp(
  secret: string,
  atMs: number = Date.now(),
  period: number = TOTP_PERIOD_SECONDS,
  digits: number = TOTP_DIGITS,
): Promise<string | null> {
  return hotp(secret, stepAt(atMs, period), digits);
}

export type TotpFailure = "format" | "mismatch" | "reused" | "clock";

export type TotpResult =
  | { ok: true; step: number }
  | { ok: false; reason: TotpFailure };

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return diff === 0;
}

/**
 * Checks a six digit code. `window` allows one step of clock drift. A code
 * whose step is not newer than `lastStep` is refused, so a code cannot be
 * replayed after it has been used once.
 */
export async function verifyTotp(input: {
  secret: string;
  code: string;
  atMs?: number;
  window?: number;
  lastStep?: number;
  period?: number;
  digits?: number;
}): Promise<TotpResult> {
  const code = input.code.replace(/\s/g, "");
  const digits = input.digits ?? TOTP_DIGITS;
  if (!new RegExp(`^[0-9]{${digits}}$`).test(code)) {
    return { ok: false, reason: "format" };
  }

  const period = input.period ?? TOTP_PERIOD_SECONDS;
  const current = stepAt(input.atMs ?? Date.now(), period);
  const window = input.window ?? 1;

  for (let offset = -window; offset <= window; offset += 1) {
    const step = current + offset;
    if (step < 0) continue;
    const expected = await hotp(input.secret, step, digits);
    if (expected && sameText(expected, code)) {
      if (typeof input.lastStep === "number" && step <= input.lastStep) {
        return { ok: false, reason: "reused" };
      }
      return { ok: true, step };
    }
  }

  return { ok: false, reason: "mismatch" };
}

/** The otpauth URL an authenticator app scans. */
export function otpauthUrl(input: {
  secret: string;
  account: string;
  issuer: string;
}): string {
  const label = encodeURIComponent(`${input.issuer}:${input.account}`);
  const params = new URLSearchParams({
    secret: input.secret,
    issuer: input.issuer,
    algorithm: "SHA1",
    digits: String(TOTP_DIGITS),
    period: String(TOTP_PERIOD_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}
