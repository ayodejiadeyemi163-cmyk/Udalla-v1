#!/usr/bin/env node
/**
 * Database verification for a live Supabase project.
 *
 * Signs in as two test users and checks that row level security keeps their
 * orders and documents apart, that an anonymous client reads nothing, and that
 * a customer cannot insert a row for another user.
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_ANON_KEY=... \
 *   TEST_A_EMAIL=... TEST_A_PASSWORD=... \
 *   TEST_B_EMAIL=... TEST_B_PASSWORD=... \
 *   node scripts/verify-db.mjs
 *
 * Exits 0 when every check passes and 1 otherwise. No secrets are printed.
 */

import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon =
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const aEmail = process.env.TEST_A_EMAIL;
const aPassword = process.env.TEST_A_PASSWORD;
const bEmail = process.env.TEST_B_EMAIL;
const bPassword = process.env.TEST_B_PASSWORD;

const missing = Object.entries({ url, anon, aEmail, aPassword, bEmail, bPassword })
  .filter(([, value]) => !value)
  .map(([key]) => key);

if (missing.length) {
  console.error(`Missing required values: ${missing.join(", ")}`);
  process.exit(1);
}

const results = [];

function record(name, passed, detail) {
  results.push({ name, passed, detail });
  const mark = passed ? "PASS" : "FAIL";
  console.log(`${mark} ${name}${detail ? `: ${detail}` : ""}`);
}

async function signIn(email, password) {
  const client = createClient(url, anon, { auth: { persistSession: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    throw new Error(`Sign in failed for ${email}: ${error?.message ?? "unknown"}`);
  }
  return { client, user: data.user };
}

function clientWith(token) {
  return createClient(url, anon, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

async function main() {
  const a = await signIn(aEmail, aPassword);
  const b = await signIn(bEmail, bPassword);

  const aToken = a.client.auth.getSession
    ? (await a.client.auth.getSession()).data.session?.access_token
    : undefined;
  const bToken = b.client.auth.getSession
    ? (await b.client.auth.getSession()).data.session?.access_token
    : undefined;

  if (!aToken || !bToken) throw new Error("Could not read a session token");

  // 1. Each user reads their own profile.
  const aProfile = await a.client.from("profiles").select("id").eq("id", a.user.id);
  record(
    "user A reads own profile",
    !aProfile.error && (aProfile.data?.length ?? 0) === 1,
    aProfile.error?.message,
  );

  const bProfile = await b.client.from("profiles").select("id").eq("id", b.user.id);
  record(
    "user B reads own profile",
    !bProfile.error && (bProfile.data?.length ?? 0) === 1,
    bProfile.error?.message,
  );

  // 2. A cannot read B's profile.
  const crossProfile = await a.client.from("profiles").select("id").eq("id", b.user.id);
  record(
    "user A cannot read user B profile",
    !crossProfile.error && (crossProfile.data?.length ?? 0) === 0,
    crossProfile.error?.message,
  );

  // 3. Anonymous client reads nothing.
  const anonymous = createClient(url, anon, { auth: { persistSession: false } });
  const anonOrders = await anonymous.from("orders").select("id").limit(5);
  record(
    "anonymous reads no orders",
    (anonOrders.data?.length ?? 0) === 0,
    anonOrders.error?.message,
  );

  // 4. A cannot read B's orders.
  const crossOrders = await a.client
    .from("orders")
    .select("id,user_id")
    .eq("user_id", b.user.id);
  record(
    "user A reads no orders for user B",
    !crossOrders.error && (crossOrders.data?.length ?? 0) === 0,
    crossOrders.error?.message,
  );

  // 5. A cannot insert an order for B.
  const forged = await a.client.from("orders").insert({
    id: crypto.randomUUID(),
    reference: `RLS-TEST-${Date.now()}`,
    user_id: b.user.id,
    country: "united-kingdom",
    service: "private-limited-company",
    package_tier: "starter",
    currency: "GBP",
    package_price: 4900,
    total: 4900,
    status: "received",
  });
  record(
    "user A cannot insert an order for user B",
    Boolean(forged.error),
    forged.error ? "rejected as expected" : "insert was accepted",
  );

  // 6. A cannot read B's documents.
  const crossDocs = await clientWith(aToken)
    .from("documents")
    .select("id")
    .eq("user_id", b.user.id);
  record(
    "user A reads no documents for user B",
    !crossDocs.error && (crossDocs.data?.length ?? 0) === 0,
    crossDocs.error?.message,
  );

  // 7. Storage: A cannot sign a download of a path owned by B.
  const probe = `${b.user.id}/rls-probe.pdf`;
  const signed = await a.client.storage.from("documents").createSignedUrl(probe, 60);
  record(
    "user A cannot sign user B storage path",
    Boolean(signed.error),
    signed.error ? "denied as expected" : "signed URL was issued",
  );

  // 8. The audit log is not readable by a customer.
  const audit = await a.client.from("audit_log").select("id").limit(1);
  record(
    "customer cannot read audit log",
    (audit.data?.length ?? 0) === 0,
    audit.error?.message,
  );

  await a.client.auth.signOut();
  await b.client.auth.signOut();

  const failed = results.filter((row) => !row.passed);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    console.error(`Failed: ${failed.map((row) => row.name).join(", ")}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Verification failed");
  process.exit(1);
});
