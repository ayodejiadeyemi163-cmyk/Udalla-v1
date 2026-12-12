#!/usr/bin/env node
/**
 * Smoke test for a running deployment.
 *
 * Usage:
 *   node scripts/smoke.mjs https://your-deployment.example
 *
 * It checks the health endpoint, the home page, the login page, a service page
 * and the upload route. It does not create an order or sign in, because that
 * needs a real account. Run it after a deploy and before you announce the site.
 */

const base = (process.argv[2] || process.env.SMOKE_BASE_URL || "").replace(/\/+$/, "");

if (!base) {
  console.error("Pass the deployment URL, for example: node scripts/smoke.mjs https://udalla.org");
  process.exit(2);
}

const results = [];

async function check(name, path, run) {
  try {
    const response = await fetch(`${base}${path}`, {
      redirect: "manual",
      headers: { "user-agent": "udalla-smoke" },
    });
    const detail = await run(response);
    results.push({ name, pass: true, detail });
  } catch (error) {
    results.push({ name, pass: false, detail: String(error?.message ?? error) });
  }
}

await check("health", "/api/health", async (response) => {
  const body = await response.json();
  if (!body.ok) throw new Error(`health said ${JSON.stringify(body)}`);
  return `store=${body.store}`;
});

await check("home", "/", async (response) => {
  const body = await response.text();
  if (response.status !== 200) throw new Error(`status ${response.status}`);
  if (!body.includes("Udalla")) throw new Error("brand name missing");
  return "200 with brand";
});

await check("login", "/login", async (response) => {
  if (response.status !== 200) throw new Error(`status ${response.status}`);
  return "200";
});

await check("service page", "/start/united-states/delaware-llc", async (response) => {
  if (response.status !== 200) throw new Error(`status ${response.status}`);
  return "200";
});

await check("upload rejects a cross origin request", "/api/documents/upload", async (response) => {
  if (response.status !== 403 && response.status !== 400) {
    throw new Error(`expected 400 or 403, got ${response.status}`);
  }
  return `status ${response.status}`;
});

await check("retention cron is protected", "/api/cron/retention", async (response) => {
  if (response.status === 200) throw new Error("cron ran without a secret");
  return `status ${response.status}`;
});

let failed = 0;
for (const result of results) {
  console.log(`${result.pass ? "PASS" : "FAIL"}  ${result.name}  ${result.detail}`);
  if (!result.pass) failed += 1;
}

console.log(`\n${results.length - failed}/${results.length} checks passed against ${base}`);
process.exit(failed === 0 ? 0 : 1);
