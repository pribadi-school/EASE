/**
 * Applies db/migrations to a database. Plain JavaScript on purpose: the cPanel
 * deploy runs it with `node` alone, because tsx starts extra processes that the
 * shared host has no room for ("fatal error: newosproc").
 * Usage: node scripts/migrate.mjs            (uses DATABASE_URL)
 *        node scripts/migrate.mjs --test     (uses DATABASE_URL_TEST)
 */
import { config } from "dotenv";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";

config({ path: ".env.local", quiet: true });

/** @param {string} url */
export async function runMigrations(url) {
  const conn = await mysql.createConnection({ uri: url, multipleStatements: true });
  try {
    // cPanel databases are often created with a latin1 default; new tables must be utf8mb4.
    await conn.query("ALTER DATABASE CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    await migrate(drizzle(conn), { migrationsFolder: "./db/migrations" });
  } finally {
    await conn.end();
  }
}

if (/migrate\.(mjs|ts)$/.test(process.argv[1] ?? "")) {
  const url = process.argv.includes("--test") ? process.env.DATABASE_URL_TEST : process.env.DATABASE_URL;
  if (!url) throw new Error("Database URL is not set");
  runMigrations(url).then(
    () => console.log("Migrations applied."),
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );
}
