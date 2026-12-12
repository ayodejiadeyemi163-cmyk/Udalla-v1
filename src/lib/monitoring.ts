/**
 * Error monitoring. Sentry is optional: without SENTRY_DSN nothing is sent and
 * errors stay in the server log.
 *
 * Privacy rules, enforced by scrubText and buildEvent:
 * - no request body, query string, cookie or header is sent
 * - no user field, no IP address, no breadcrumbs, no session replay
 * - anything that looks like an email, a phone number or a long token is
 *   replaced before the event leaves the server
 */

export interface ErrorContext {
  path?: string;
  method?: string;
  action?: string;
}

export interface MonitoringEvent {
  event_id: string;
  timestamp: string;
  platform: "javascript";
  level: "error";
  logger: "udalla";
  message: string;
  exception: {
    values: { type: string; value: string }[];
  };
  tags: Record<string, string>;
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE = /\+?\d[\d\s().-]{7,}\d/g;
const TOKEN = /[A-Za-z0-9_-]{24,}/g;
const QUERY = /\?[^\s"'<>]+/g;

export function scrubText(value: string): string {
  return value
    .replace(EMAIL, "[email]")
    .replace(QUERY, "?[redacted]")
    .replace(PHONE, "[number]")
    .replace(TOKEN, "[token]");
}

export function buildEvent(error: unknown, context: ErrorContext = {}): MonitoringEvent {
  const errorObject = error instanceof Error ? error : new Error(String(error));
  const message = scrubText(errorObject.message || "Unknown error");
  const stack = scrubText(errorObject.stack ?? message);

  return {
    event_id: crypto.randomUUID().replaceAll("-", ""),
    timestamp: new Date().toISOString(),
    platform: "javascript",
    level: "error",
    logger: "udalla",
    message,
    exception: {
      values: [{ type: scrubText(errorObject.name || "Error"), value: stack }],
    },
    tags: {
      path: context.path ? scrubText(context.path.split("?")[0]!).slice(0, 180) : "unknown",
      method: context.method ? scrubText(context.method).slice(0, 12) : "unknown",
      action: context.action ? scrubText(context.action).slice(0, 80) : "none",
    },
  };
}

export function dsnConfig(dsn: string | undefined): {
  storeUrl: string;
  publicKey: string;
} | null {
  if (!dsn) return null;
  try {
    const url = new URL(dsn);
    const publicKey = url.username;
    const project = url.pathname.replace(/^\/+/, "").replace(/\/+$/, "");
    if (!publicKey || !project || !url.hostname) return null;
    return { storeUrl: `${url.protocol}//${url.host}/api/${project}/store/`, publicKey };
  } catch {
    return null;
  }
}

/**
 * Sends one scrubbed event. Returns false when monitoring is off or the send
 * fails. It never throws, so a monitoring failure cannot break a request.
 */
export async function captureError(
  error: unknown,
  context: ErrorContext = {},
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const config = dsnConfig(process.env.SENTRY_DSN);
  if (!config) return false;

  try {
    const response = await fetchImpl(config.storeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${config.publicKey}, sentry_client=udalla.1`,
      },
      body: JSON.stringify(buildEvent(error, context)),
      cache: "no-store",
    });
    return response.ok;
  } catch {
    return false;
  }
}
