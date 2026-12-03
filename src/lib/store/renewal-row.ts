/**
 * Row mapping for renewal reminders. Kept free of server-only imports so the
 * email lookup can be tested directly.
 *
 * The Supabase query joins profiles as `profiles!matters_user_id_fkey`, which
 * PostgREST returns as an object (or an array, depending on the relationship
 * shape). Either shape is accepted here.
 */

type Row = Record<string, unknown>;

export interface RenewalReminderRow {
  id: string;
  label: string;
  dueAt: string;
  email: string;
  channel: "email";
}

export function emailFromRelatedUser(value: unknown): string {
  const record = Array.isArray(value) ? value[0] : value;
  if (!record || typeof record !== "object") return "";
  const email = (record as Row).email;
  return typeof email === "string" ? email.trim() : "";
}

export function renewalFromMatterRow(row: Row, email: string): RenewalReminderRow {
  const id = typeof row.id === "string" ? row.id : "";
  const serviceName = typeof row.service_name === "string" ? row.service_name : "";
  const reference = typeof row.reference === "string" ? row.reference : "";
  const deadline = typeof row.deadline === "string" ? row.deadline : "";

  return {
    id: `matter-${id}`,
    label: `${serviceName} for ${reference}`,
    dueAt: deadline,
    email,
    channel: "email",
  };
}

export function matterRowEmail(row: Row): string {
  return emailFromRelatedUser(row.profiles);
}
