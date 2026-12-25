import mysql from "mysql2/promise";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import * as schema from "./schema";

export type Db = MySql2Database<typeof schema>;

/**
 * Shared hosting caps concurrent connections (60 for this database user), so
 * every server instance keeps at most five and closes them after 10 s idle.
 * More than one, so a slow query doesn't make everyone else wait.
 * (mysql2 only runs idle cleanup when maxIdle < connectionLimit.)
 */
export function createDb(url: string): Db {
  const pool = mysql.createPool({
    uri: url,
    connectionLimit: 5,
    maxIdle: 0,
    idleTimeout: 10_000,
    timezone: "Z",
    dateStrings: true,
    charset: "utf8mb4_unicode_ci",
    enableKeepAlive: true,
  });
  // Store CURRENT_TIMESTAMP values in UTC regardless of the host's time zone.
  pool.pool.on("connection", (conn) => {
    conn.query("SET time_zone = '+00:00'");
  });
  return drizzle(pool, { schema, mode: "default" });
}

const g = globalThis as unknown as { __easeDb?: Db };

export function getDb(): Db {
  if (!g.__easeDb) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    g.__easeDb = createDb(url);
  }
  return g.__easeDb;
}
