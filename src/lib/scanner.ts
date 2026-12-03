/**
 * Upload scanner client.
 *
 * The scanner is reached only through UPLOAD_SCANNER_URL with a bearer token
 * from UPLOAD_SCANNER_TOKEN. Both must be set, and the address must be https
 * (loopback http is allowed for local development only). Nothing falls back to
 * a public scanning service: without a configured private scanner a file stays
 * pending and cannot be downloaded.
 *
 * The request carries a storage reference and a MIME type. It never carries the
 * file bytes, the file name, the customer address or any other personal data,
 * so a scanner never receives a copy of a customer document.
 */

export type ScanStatus = "pending" | "clean" | "infected" | "error";

export interface ScannerTarget {
  url: string;
  token: string;
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function scannerTarget(
  env: Record<string, string | undefined> = process.env,
): ScannerTarget | null {
  const raw = env.UPLOAD_SCANNER_URL?.trim();
  const token = env.UPLOAD_SCANNER_TOKEN?.trim();
  if (!raw || !token) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }

  const loopback = url.protocol === "http:" && LOOPBACK.has(url.hostname);
  if (url.protocol !== "https:" && !loopback) return null;

  return { url: url.toString(), token };
}

/** The only fields sent to the scanner. A reference, never the file itself. */
export function scannerRequest(storageKey: string, mime: string): {
  storageKey: string;
  mime: string;
} {
  return { storageKey, mime };
}

export async function scanStoredFile(
  input: { storageKey: string; mime: string },
  fetchImpl: typeof fetch = fetch,
  env: Record<string, string | undefined> = process.env,
): Promise<ScanStatus> {
  const target = scannerTarget(env);
  if (!target) return "pending";

  try {
    const response = await fetchImpl(target.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${target.token}`,
      },
      body: JSON.stringify(scannerRequest(input.storageKey, input.mime)),
      cache: "no-store",
    });
    if (!response.ok) return "error";
    const result = (await response.json()) as { clean?: unknown };
    return result.clean === true ? "clean" : "infected";
  } catch {
    return "error";
  }
}

/** Infected files are moved out of the live prefix and never served. */
export function quarantineKey(storageKey: string): string {
  const trimmed = storageKey.replace(/^\/+/, "").replace(/^quarantine\//, "");
  return `quarantine/${trimmed}`;
}
