import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The site sells UK and US filings only. This test fails if a removed market
 * or provider creeps back into the source, the seeds, the docs or the tests.
 *
 * Allowed: the removal migration and the report changelog, which must describe
 * what was deleted.
 */

const ROOT = process.cwd();
const ROOTS = ["src", "supabase", "docs", "README.md", "tests"];
const SKIP_FILES = new Set([
  "supabase/migrations/0003_remove_nigeria.sql",
  "docs/PROJECT_REPORT.md",
  "src/lib/removed-market.test.ts",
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

describe("removed market", () => {
  it("does not mention Nigeria, naira, CAC or Paystack in the app", () => {
    const files = ROOTS.flatMap((root) => walk(join(ROOT, root))).filter(
      (file) => !SKIP_FILES.has(file),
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
