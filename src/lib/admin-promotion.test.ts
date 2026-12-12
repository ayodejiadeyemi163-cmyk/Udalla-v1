import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Proves that no application code can promote a user. Roles are set only in
 * the database (docs/FIRST_ADMIN.md), never by a request handler.
 */

function sourceFiles(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      files.push(...sourceFiles(path));
      continue;
    }
    if (/\.(ts|tsx)$/.test(entry) && !/\.test\.tsx?$/.test(entry)) files.push(path);
  }
  return files;
}

describe("role assignment", () => {
  it("has no admin or lawyer role literal outside the demo seed", () => {
    const offenders = sourceFiles("src")
      .filter((file) => !file.includes("src/lib/store/demo"))
      .filter((file) => /role:\s*["'](admin|lawyer)["']/.test(readFileSync(file, "utf8")));

    expect(offenders).toEqual([]);
  });

  it("only the profile upsert writes a role", () => {
    const writers = sourceFiles("src")
      .filter((file) => !file.includes("src/lib/store/"))
      .filter((file) => /\.upsert\(|update\(\{\s*role/.test(readFileSync(file, "utf8")))
      .filter((file) => /role/.test(readFileSync(file, "utf8")));

    expect(writers).toEqual([]);
  });
});
