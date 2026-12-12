/**
 * Next.js calls this hook for every request error. Monitoring is off unless
 * SENTRY_DSN is set, and the event is scrubbed before it leaves the server.
 */
export async function onRequestError(
  error: unknown,
  request: { path: string; method: string },
): Promise<void> {
  const { captureError } = await import("@/lib/monitoring");
  await captureError(error, { path: request.path, method: request.method });
}
