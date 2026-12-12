/**
 * Two factor policy: which roles must enrol, which actions need a fresh
 * step-up, and the ticket that records a passed challenge.
 *
 * A ticket is signed with SESSION_SECRET and bound to one user. It is not a
 * session: the session cookie still decides who the user is.
 */

export const MFA_ROLES = ["admin", "lawyer"] as const;

/** A step-up is valid for ten minutes, as the owner decided. */
export const STEP_UP_MS = 10 * 60 * 1000;
export const MFA_TICKET_MS = 8 * 60 * 60 * 1000;

export const STEP_UP_ACTIONS = [
  "price.change",
  "role.change",
  "data.export",
  "payment.confirm",
  "mfa.disable",
] as const;

export type StepUpAction = (typeof STEP_UP_ACTIONS)[number];

export const STEP_UP_COOKIE = "udalla_stepup";
export const MFA_COOKIE = "udalla_mfa";

export function mfaRequiredFor(role: string): boolean {
  return (MFA_ROLES as readonly string[]).includes(role);
}

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function sign(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(body)));
}

export type TicketKind = "mfa" | "stepup";

/** Token shape: kind.userId.expiresAt.signature */
export async function signTicket(input: {
  kind: TicketKind;
  userId: string;
  secret: string;
  ttlMs: number;
  now?: number;
}): Promise<string> {
  const expiresAt = (input.now ?? Date.now()) + input.ttlMs;
  const body = `${input.kind}.${input.userId}.${expiresAt}`;
  return `${body}.${await sign(input.secret, body)}`;
}

export async function verifyTicket(input: {
  token: string | undefined;
  kind: TicketKind;
  userId: string;
  secret: string;
  now?: number;
}): Promise<boolean> {
  const token = input.token;
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 4) return false;
  const [kind, userId, expiresRaw, signature] = parts;
  if (kind !== input.kind || userId !== input.userId) return false;
  const expiresAt = Number(expiresRaw);
  if (!Number.isFinite(expiresAt) || expiresAt < (input.now ?? Date.now())) return false;
  const expected = await sign(input.secret, `${kind}.${userId}.${expiresAt}`);
  if (expected.length !== signature?.length) return false;
  let diff = 0;
  for (let index = 0; index < expected.length; index += 1) {
    diff |= expected.charCodeAt(index) ^ signature!.charCodeAt(index);
  }
  return diff === 0;
}
