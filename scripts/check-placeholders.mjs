#!/usr/bin/env node
/**
 * Lists every OWNER_TO_FILL marker and every PUT_YOUR_EMAIL_HERE marker in the
 * source. With --strict (or PLACEHOLDERS_STRICT=1) it exits 1 when any remain,
 * which is what a production build should do.
 *
 * Usage:
 *   node scripts/check-placeholders.mjs
 *   node scripts/check-placeholders.mjs --strict
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const strict = process.argv.includes("--strict") || process.env.PLACEHOLDERS_STRICT === "1";
const roots = ["src", "docs", "supabase", "scripts"];
const skip = new Set(["node_modules", ".next", ".git", "files", "test-results"]);
const pattern = /OWNER_TO_FILL|PUT_YOUR_EMAIL_HERE/g;

function walk(directory) {
  const files = [];
  for (const entry of readdirSync(directory)) {
    if (skip.has(entry)) continue;
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      files.push(...walk(path));
      continue;
    }
    if (/\.(ts|tsx|md|sql|mjs|json)$/.test(entry)) files.push(path);
  }
  return files;
}

const results = [];
for (const file of roots.flatMap((root) => walk(root))) {
  if (file === "scripts/check-placeholders.mjs") continue;
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, index) => {
      const matches = line.match(pattern);
      if (matches) results.push({ file, line: index + 1, marker: matches[0], text: line.trim() });
    });
}

if (results.length === 0) {
  console.log("No placeholders found.");
  process.exit(0);
}

console.log(`${results.length} placeholder(s) need the owner:`);
for (const result of results) {
  console.log(`  ${result.file}:${result.line}  ${result.marker}`);
}
console.log("\nSet the values in the environment or the config file. Do not invent content.");

if (strict) {
  console.error("\nStrict mode: placeholders must not reach production.");
  process.exit(1);
}
