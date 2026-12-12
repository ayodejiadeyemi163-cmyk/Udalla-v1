/**
 * Encryption for two factor secrets and hashing for recovery codes.
 * The key comes from MFA_ENCRYPTION_KEY as 32 bytes in hex or base64.
 * Secrets are encrypted with AES-256-GCM before they reach the database.
 */

import { toArrayBuffer } from "./bytes";

const encoder = new TextEncoder();

export const MFA_KEY_MISSING =
  "Two factor is not configured. Set MFA_ENCRYPTION_KEY to 32 bytes in hex or base64.";

/** Accepts 64 hex characters or base64 that decodes to 32 bytes. */
export function parseEncryptionKey(raw: string | undefined): Uint8Array | null {
  if (!raw) return null;
  const value = raw.trim();
  if (/^[0-9a-fA-F]{64}$/.test(value)) {
    const bytes = new Uint8Array(32);
    for (let index = 0; index < 32; index += 1) {
      bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
    }
    return bytes;
  }
  try {
    const decoded = atob(value);
    if (decoded.length !== 32) return null;
    return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
  } catch {
    return null;
  }
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function aesKey(bytes: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", toArrayBuffer(bytes), { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

async function hmacKey(bytes: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    toArrayBuffer(bytes),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

/** Output is base64 of iv (12 bytes) followed by the ciphertext. */
export async function encryptSecret(secret: string, key: Uint8Array): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: toArrayBuffer(iv) },
      await aesKey(key),
      encoder.encode(secret),
    ),
  );
  const joined = new Uint8Array(iv.length + ciphertext.length);
  joined.set(iv);
  joined.set(ciphertext, iv.length);
  return toBase64(joined);
}

export async function decryptSecret(
  payload: string,
  key: Uint8Array,
): Promise<string | null> {
  try {
    const joined = fromBase64(payload);
    if (joined.length < 13) return null;
    const iv = joined.slice(0, 12);
    const ciphertext = joined.slice(12);
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: toArrayBuffer(iv) },
      await aesKey(key),
      toArrayBuffer(ciphertext),
    );
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}

export function normaliseRecoveryCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z2-7]/g, "");
}

/** Hashes a recovery code. The plain code is never stored. */
export async function hashRecoveryCode(
  code: string,
  key: Uint8Array,
): Promise<string> {
  const normalised = normaliseRecoveryCode(code);
  const signature = await crypto.subtle.sign(
    "HMAC",
    await hmacKey(key),
    encoder.encode(`recovery:${normalised}`),
  );
  return toBase64(new Uint8Array(signature));
}

const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function recoveryCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const text = Array.from(bytes, (byte) => RECOVERY_ALPHABET[byte % 32]).join("");
  return `${text.slice(0, 4)}-${text.slice(4, 8)}-${text.slice(8, 12)}`;
}

export function generateRecoveryCodes(count: number = 10): string[] {
  return Array.from({ length: count }, recoveryCode);
}
