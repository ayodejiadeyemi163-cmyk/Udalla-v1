import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { PurgeCounts, PurgeStore, RetentionCutoffs } from "@/lib/retention";

/**
 * Supabase implementation of the retention store. It runs with the service
 * role because the job deletes rows across tables and RLS has no policy for
 * that. The scheduler reaches it with CRON_SECRET.
 */

function client(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function deleteBefore(
  supabase: SupabaseClient,
  table: string,
  column: string,
  before: string,
): Promise<number> {
  const { data, error } = await supabase
    .from(table)
    .delete()
    .lt(column, before)
    .select("id");
  if (error) throw new Error(`Purge failed for ${table}.`);
  return data?.length ?? 0;
}

export function retentionStore(): PurgeStore | null {
  const supabase = client();
  if (!supabase) return null;

  return {
    async purgeExpired(cutoffs: RetentionCutoffs): Promise<PurgeCounts> {
      return {
        drafts: await deleteBefore(supabase, "drafts", "updated_at", cutoffs.draftsBefore),
        leads: await deleteBefore(supabase, "leads", "created_at", cutoffs.leadsBefore),
        emails: await deleteBefore(supabase, "emails", "at", cutoffs.emailsBefore),
        audit: await deleteBefore(supabase, "audit_log", "at", cutoffs.auditBefore),
      };
    },

    async listOpenDeletionRequests() {
      const { data, error } = await supabase
        .from("deletion_requests")
        .select("id, user_id, email")
        .eq("status", "open")
        .order("requested_at", { ascending: true })
        .limit(50);
      if (error) throw new Error("Deletion requests could not be read.");
      return (data ?? []).map((row) => ({
        id: String(row.id),
        userId: String(row.user_id),
        email: String(row.email),
      }));
    },

    async purgeUser({ userId, email, pseudonym }) {
      // Audit rows stay, with the actor replaced by a pseudonym.
      const { data: auditRows, error: auditError } = await supabase
        .from("audit_log")
        .update({ actor_id: pseudonym })
        .eq("actor_id", userId)
        .select("id");
      if (auditError) throw new Error("Audit rows could not be pseudonymised.");

      // Orders keep their records, but the profile and the guest address no
      // longer identify the person.
      const anonymisedEmail = `${pseudonym}@deleted.invalid`;
      await supabase
        .from("profiles")
        .update({ email: anonymisedEmail, name: "Deleted customer" })
        .eq("id", userId);
      await supabase.from("orders").update({ guest_email: anonymisedEmail }).eq("user_id", userId);

      const [draftRows, leadRows, emailRows] = await Promise.all([
        supabase.from("drafts").delete().eq("user_id", userId).select("id"),
        supabase.from("leads").delete().eq("email", email).select("id"),
        supabase.from("emails").delete().eq("to", email).select("id"),
      ]);

      return {
        drafts: draftRows.data?.length ?? 0,
        leads: leadRows.data?.length ?? 0,
        emails: emailRows.data?.length ?? 0,
        auditPseudonymised: auditRows?.length ?? 0,
      };
    },

    async completeDeletionRequest(id: string) {
      const { error } = await supabase
        .from("deletion_requests")
        .update({ status: "done", completed_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw new Error("A deletion request could not be closed.");
    },
  };
}

/** Called when a customer asks for deletion. */
export async function recordDeletionRequest(input: {
  userId: string;
  email: string;
}): Promise<boolean> {
  const supabase = client();
  if (!supabase) return false;
  const { error } = await supabase.from("deletion_requests").insert({
    user_id: input.userId,
    email: input.email,
    status: "open",
  });
  return !error;
}
