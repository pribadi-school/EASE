/**
 * Writes plain .sql files for phpMyAdmin import.
 *   npm run db:export-sql            → db/schema.sql
 *   npm run db:export-sql -- --seed  → also db/seed.sql (from data/seed/source)
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const TABLE_OPTIONS = " ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";

export function buildSchemaSql(migrationsDir = "db/migrations"): string {
  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  const body = files
    .map((f) => readFileSync(path.join(migrationsDir, f), "utf8"))
    .join("\n")
    .replace(/--> statement-breakpoint/g, "")
    .replace(/\n\);/g, `\n)${TABLE_OPTIONS};`);
  return [
    "-- EASE exam app schema. Import into an empty database (phpMyAdmin → Import).",
    "SET NAMES utf8mb4;",
    "SET FOREIGN_KEY_CHECKS = 0;",
    body.trim(),
    "SET FOREIGN_KEY_CHECKS = 1;",
    "",
  ].join("\n\n");
}

async function main() {
  writeFileSync("db/schema.sql", buildSchemaSql());
  console.log("Wrote db/schema.sql");
  if (process.argv.includes("--seed")) {
    const { buildSeedSql } = await import("./seed");
    writeFileSync("db/seed.sql", await buildSeedSql());
    console.log("Wrote db/seed.sql");
  }
}

if (process.argv[1]?.endsWith("export-sql.ts")) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
