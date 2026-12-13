import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Udalla sells United States filings only. This test fails if a removed market
 * or provider creeps back into the source, the seeds, the docs or the tests.
 *
 * The migrations and their joined copy are skipped: they are a historical
 * record, and the removal migrations must name what they delete.
 * docs/PROJECT_REPORT.md keeps its changelog for the same reason.
 */

const ROOT = process.cwd();
const ROOTS = ["src", "supabase", "docs", "README.md", "tests"];
const SKIP_PREFIXES = ["supabase/migrations/"];
const SKIP_FILES = new Set([
  "docs/PROJECT_REPORT.md",
  // The gateway decision doc must name the provider that was removed, so the
  // owner can compare onboarding countries. It sells nothing.
  "docs/PAYMENTS.md",
  // The pricing proposal records why there is no UK benchmark. It sells
  // nothing and must name the market it turned down.
  "docs/PRICING_PROPOSAL.md",
  "src/lib/removed-market.test.ts",
  "supabase/all-migrations.sql",
]);

const BANNED = [
  /\bNigeria\b/i,
  /\bNigerian\b/i,
  /\bCAC\b/,
  /\u20a6/,
  /\bNGN\b/,
  /\bPaystack\b/i,
  /\bSCUML\b/i,
  /\bNDPA\b/i,
  /\bUnited Kingdom\b/i,
  /\bUK\b/,
  /\bGBP\b/,
  /\u00a3/,
  /\bCompanies House\b/i,
  /\bHMRC\b/i,
  /\bEngland\b/i,
  /\bWales\b/i,
];

function walk(path: string): string[] {
  let stat;
  try {
    stat = statSync(path);
  } catch {
    return [];
  }
  if (stat.isFile()) return [relative(ROOT, path).split("\\").join("/")];
  const files: string[] = [];
  for (const entry of readdirSync(path)) {
    if (entry === "node_modules" || entry === ".git" || entry === ".next") continue;
    files.push(...walk(join(path, entry)));
  }
  return files;
}

describe("removed markets", () => {
  it("does not mention a market or provider the site no longer sells", () => {
    const files = ROOTS.flatMap((root) => walk(join(ROOT, root))).filter(
      (file) =>
        !SKIP_FILES.has(file) &&
        !SKIP_PREFIXES.some((prefix) => file.startsWith(prefix)),
    );
    const hits: string[] = [];

    for (const file of files) {
      if (/\.(png|jpg|jpeg|webp|ico|zip|bundle|woff2?)$/i.test(file)) continue;
      let text: string;
      try {
        text = readFileSync(join(ROOT, file), "utf8");
      } catch {
        continue;
      }
      const lines = text.split("\n");
      lines.forEach((line, index) => {
        for (const pattern of BANNED) {
          if (pattern.test(line)) {
            hits.push(`${file}:${index + 1} ${pattern} ${line.trim().slice(0, 120)}`);
          }
        }
      });
    }

    expect(hits).toEqual([]);
  });
});
