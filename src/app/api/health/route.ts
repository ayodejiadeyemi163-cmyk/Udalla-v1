import { NextResponse } from "next/server";

import { hasSupabaseConfig, isDemoMode } from "@/lib/env";
import { noStoreHeaders } from "@/lib/security";

/**
 * Health check with no secrets and no personal data. A load balancer or uptime
 * monitor can call this safely.
 */
export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      store: hasSupabaseConfig() ? "supabase" : isDemoMode() ? "demo" : "none",
      time: new Date().toISOString(),
    },
    { headers: noStoreHeaders() },
  );
}
