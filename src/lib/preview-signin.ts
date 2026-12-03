/**
 * Rules for preview sign in.
 *
 * Preview sign in exists so a visitor can save progress without waiting for
 * mail. It can only ever create the customer role. Admin and lawyer roles come
 * from Supabase, never from this path.
 */
import type { Role, User } from "@/lib/store/types";

export interface PreviewAccount {
  id: string;
  email: string;
  name: string;
  role: Role;
  sessionVersion: number;
  createdAt: string;
}

/** The only role this path can create. */
export const PREVIEW_ROLE: Role = "customer";

/**
 * An address that already belongs to a privileged account is refused instead of
 * being handed a session. Nothing upgrades an existing role.
 */
export function previewSignInRefused(existingRole: Role | null): boolean {
  return existingRole !== null && existingRole !== "customer";
}

export function nameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "";
  return local.replace(/[._-]+/g, " ").trim().slice(0, 80) || "Customer";
}

export function previewCustomer(email: string, id: string, now = new Date()): PreviewAccount {
  return {
    id,
    email: email.trim().toLowerCase(),
    name: nameFromEmail(email),
    role: PREVIEW_ROLE,
    sessionVersion: 0,
    createdAt: now.toISOString(),
  };
}

export function isPreviewCustomer(user: User): boolean {
  return user.role === "customer";
}
