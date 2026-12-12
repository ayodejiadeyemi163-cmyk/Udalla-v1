import "server-only";

import { createClient } from "@supabase/supabase-js";
import { hasSupabaseConfig } from "@/lib/env";
import { isCleanableImage, stripImageMetadata } from "@/lib/image-metadata";
import { quarantineKey, scanStoredFile, type ScanStatus } from "@/lib/scanner";
import { checkUpload, safeStorageKey } from "@/lib/upload";

/**
 * Private document storage. No public URLs exist. A download is a signed URL
 * that expires after 60 seconds and is recorded in the audit log.
 */

function bucket() {
  return process.env.SUPABASE_STORAGE_BUCKET || "documents";
}

function storageClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export type { ScanStatus };

export type StoredUpload =
  | { ok: true; storageKey: string; mime: string; size: number; scanStatus: ScanStatus }
  | { ok: false; reason: string };

/**
 * Scans a stored file through the private scanner. See src/lib/scanner.ts:
 * the scanner is reached only through UPLOAD_SCANNER_URL and
 * UPLOAD_SCANNER_TOKEN, and only a storage reference is sent, never the file.
 * Without a configured scanner the file stays pending and cannot be downloaded.
 */
async function scanUpload(storageKey: string, mime: string): Promise<ScanStatus> {
  return scanStoredFile({ storageKey, mime });
}

export async function storeUpload(input: {
  userId: string;
  bytes: Uint8Array;
  size: number;
  declaredMime: string;
}): Promise<StoredUpload> {
  const check = checkUpload({
    bytes: input.bytes,
    declaredMime: input.declaredMime,
    size: input.size,
  });
  if (!check.ok) return { ok: false, reason: check.reason };

  const client = storageClient();
  if (!client) {
    return { ok: false, reason: "Private storage is not configured." };
  }

  // Images are cleaned before they leave the server. PDFs are accepted as they
  // are; docs/GO_LIVE.md records that their metadata is not stripped.
  let body = input.bytes;
  if (isCleanableImage(check.mime)) {
    const cleaned = stripImageMetadata(input.bytes, check.mime);
    if (!cleaned.ok) return { ok: false, reason: cleaned.reason };
    body = cleaned.bytes;
  }

  const key = safeStorageKey(input.userId, check.extension);
  const { error } = await client.storage.from(bucket()).upload(key, body, {
    contentType: check.mime,
    upsert: false,
  });

  if (error) return { ok: false, reason: "The file could not be stored." };

  const scanStatus = await scanUpload(key, check.mime);

  // An infected file is moved out of the live prefix and never served. If the
  // move fails the record still carries the infected status, so it stays
  // refused either way.
  if (scanStatus === "infected") {
    const quarantined = quarantineKey(key);
    const moved = await client.storage.from(bucket()).move(key, quarantined);
    return {
      ok: true,
      storageKey: moved.error ? key : quarantined,
      mime: check.mime,
      size: input.size,
      scanStatus,
    };
  }

  return { ok: true, storageKey: key, mime: check.mime, size: body.length, scanStatus };
}

export async function signStoredDownload(
  storageKey: string,
): Promise<{ url: string } | { error: string }> {
  const client = storageClient();
  if (!client) return { error: "Private storage is not configured." };

  const { data, error } = await client.storage
    .from(bucket())
    .createSignedUrl(storageKey, 60);

  if (error || !data?.signedUrl) return { error: "The download link could not be created." };
  return { url: data.signedUrl };
}

export function demoStorageEnabled(): boolean {
  return !hasSupabaseConfig();
}
