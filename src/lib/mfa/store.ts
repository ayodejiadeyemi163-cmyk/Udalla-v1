import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Two factor records. One row per user in public.user_mfa.
 * In demo mode the record lives in memory for this server instance only.
 */

export interface MfaRecord {
  userId: string;
  secretEncrypted: string;
  enabledAt: string | null;
  recoveryHashes: string[];
  lastStep: number;
  failedAttempts: number;
  lockedUntil: string | null;
}

type Row = Record<string, unknown>;

const globalStore = globalThis as unknown as {
  __udallaMfa?: Map<string, MfaRecord>;
};

function memory(): Map<string, MfaRecord> {
  globalStore.__udallaMfa ??= new Map();
  return globalStore.__udallaMfa;
}

let cached: SupabaseClient | null = null;

function supabase(): SupabaseClient | null {
  if (cached) return cached;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  cached = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}

function toRecord(row: Row): MfaRecord {
  return {
    userId: String(row.user_id ?? ""),
    secretEncrypted: String(row.secret_encrypted ?? ""),
    enabledAt: typeof row.enabled_at === "string" ? row.enabled_at : null,
    recoveryHashes: Array.isArray(row.recovery_hashes)
      ? (row.recovery_hashes as string[])
      : [],
    lastStep: typeof row.last_step === "number" ? row.last_step : 0,
    failedAttempts:
      typeof row.failed_attempts === "number" ? row.failed_attempts : 0,
    lockedUntil: typeof row.locked_until === "string" ? row.locked_until : null,
  };
}

export async function getMfaRecord(userId: string): Promise<MfaRecord | null> {
  const client = supabase();
  if (!client) return memory().get(userId) ?? null;

  const { data, error } = await client
    .from("user_mfa")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return toRecord(data as Row);
}

export async function saveMfaRecord(record: MfaRecord): Promise<void> {
  const client = supabase();
  if (!client) {
    memory().set(record.userId, record);
    return;
  }

  const { error } = await client.from("user_mfa").upsert(
    {
      user_id: record.userId,
      secret_encrypted: record.secretEncrypted,
      enabled_at: record.enabledAt,
      recovery_hashes: record.recoveryHashes,
      last_step: record.lastStep,
      failed_attempts: record.failedAttempts,
      locked_until: record.lockedUntil,
    },
    { onConflict: "user_id" },
  );
  if (error) throw new Error("The two factor record could not be saved.");
}

export async function deleteMfaRecord(userId: string): Promise<void> {
  const client = supabase();
  if (!client) {
    memory().delete(userId);
    return;
  }
  await client.from("user_mfa").delete().eq("user_id", userId);
}
