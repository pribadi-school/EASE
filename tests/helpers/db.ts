import { sql } from "drizzle-orm";
import { createDb, type Db } from "@/lib/db/client";

let db: Db | null = null;

export function testDb(): Db {
  const url = process.env.DATABASE_URL_TEST;
  if (!url) throw new Error("DATABASE_URL_TEST is not set (see .env.example)");
  db ??= createDb(url);
  return db;
}

const TABLES = [
  "admin_users",
  "audit_log",
  "attendance",
  "exam_reports",
  "cheating_reports",
  "files",
  "supervisor_assignments",
  "corridor_duties",
  "timetable_entries",
  "sessions",
  "exam_days",
  "exam_rules",
  "pointers",
  "students",
  "rooms",
  "subjects",
  "supervisors",
  "settings",
  "exam_periods",
];

/** Empties every table in the test database. */
export async function resetDb(): Promise<void> {
  const d = testDb();
  await d.execute(sql`SET FOREIGN_KEY_CHECKS = 0`);
  for (const t of TABLES) await d.execute(sql.raw(`TRUNCATE TABLE \`${t}\``));
  await d.execute(sql`SET FOREIGN_KEY_CHECKS = 1`);
}
