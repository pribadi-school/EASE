/**
 * Loads the real A-EASE 1 data from data/seed/source into the database.
 *   npm run db:seed            (DATABASE_URL)
 *   npm run db:seed -- --test  (DATABASE_URL_TEST)
 */
import { config } from "dotenv";
import { createDb } from "@/lib/db/client";
import { seedAll } from "@/lib/db/repos/seed";
import { loadSeedSources, type SeedInput } from "@/lib/seed/sources";
import { subjectLevel } from "@/lib/domain/subjects";
import { DEFAULT_SETTINGS } from "@/lib/settings-defaults";

config({ path: ".env.local", quiet: true });

const q = (v: string | number | null | undefined) =>
  v === null || v === undefined ? "NULL" : typeof v === "number" ? String(v) : `'${String(v).replace(/\\/g, "\\\\").replace(/'/g, "''")}'`;

/** INSERT statements with explicit ids, for importing into an empty database after schema.sql. */
export function buildSeedSqlFrom(input: SeedInput): string {
  const out: string[] = ["-- EASE seed data (A-EASE 1). Import after schema.sql into an empty database.", "SET NAMES utf8mb4;", ""];
  const p = input.period;
  out.push(
    `INSERT INTO exam_periods (id, name, semester, academic_year, start_date, end_date, is_active) VALUES (1, ${q(p.name)}, ${p.semester}, ${q(p.academicYear)}, ${q(p.startDate)}, ${q(p.endDate)}, 1);`,
  );
  const roomId = new Map<number, number>();
  input.rooms.forEach((r, i) => {
    roomId.set(r.number, i + 1);
    out.push(
      `INSERT INTO rooms (id, period_id, number, name, capacity, homeroom_class, gender) VALUES (${i + 1}, 1, ${r.number}, ${q(`Ruang ${r.number}`)}, ${r.capacity}, ${q(r.homeroomClass)}, ${q(r.gender)});`,
    );
  });
  for (const s of input.students) {
    out.push(
      `INSERT INTO students (nis, name, email, level, grade, class_name, room_id) VALUES (${q(s.nis)}, ${q(s.name)}, ${q(s.email ?? null)}, ${q(s.level)}, ${s.grade}, ${q(s.className)}, ${roomId.get(s.roomNumber)});`,
    );
  }
  for (const s of input.supervisors) out.push(`INSERT INTO supervisors (name, gender) VALUES (${q(s.name)}, ${q(s.gender)});`);

  const subjectId = new Map<string, number>();
  [...new Set(input.timetable.map((e) => e.subject))].forEach((name, i) => {
    subjectId.set(name, i + 1);
    out.push(`INSERT INTO subjects (id, name, level) VALUES (${i + 1}, ${q(name)}, ${q(subjectLevel(name))});`);
  });
  const dayId = new Map<string, number>();
  [...new Set(input.timetable.map((e) => e.date))].sort().forEach((d, i) => {
    dayId.set(d, i + 1);
    out.push(`INSERT INTO exam_days (id, period_id, date) VALUES (${i + 1}, 1, ${q(d)});`);
  });
  const slots = new Map<string, { id: number; day: number; n: number; start: string; end: string }>();
  for (const e of input.timetable) {
    const k = `${e.date}|${e.session}`;
    const cur = slots.get(k);
    if (!cur) slots.set(k, { id: slots.size + 1, day: dayId.get(e.date)!, n: e.session, start: e.start, end: e.end });
    else {
      if (e.start < cur.start) cur.start = e.start;
      if (e.end > cur.end) cur.end = e.end;
    }
  }
  for (const s of slots.values()) {
    out.push(`INSERT INTO sessions (id, day_id, number, default_start, default_end) VALUES (${s.id}, ${s.day}, ${s.n}, ${q(s.start)}, ${q(s.end)});`);
  }
  for (const e of input.timetable) {
    out.push(
      `INSERT INTO timetable_entries (session_id, grade, subject_id, start_time, end_time) VALUES (${slots.get(`${e.date}|${e.session}`)!.id}, ${e.grade}, ${subjectId.get(e.subject)}, ${q(e.start)}, ${q(e.end)});`,
    );
  }
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) out.push(`INSERT INTO settings (\`key\`, value) VALUES (${q(k)}, ${q(v)});`);
  return out.join("\n") + "\n";
}

export async function buildSeedSql(): Promise<string> {
  const src = await loadSeedSources();
  if (src.errors.length) throw new Error(src.errors.map((e) => e.message).join("\n"));
  return buildSeedSqlFrom(src);
}

async function main() {
  const url = process.argv.includes("--test") ? process.env.DATABASE_URL_TEST : process.env.DATABASE_URL;
  if (!url) throw new Error("Database URL is not set");
  const src = await loadSeedSources();
  for (const w of src.warnings) console.warn(`warning: ${w.message}`);
  if (src.errors.length) {
    for (const e of src.errors) console.error(`error: ${e.message}`);
    process.exit(1);
  }
  await seedAll(createDb(url), src);
  console.log(`Seeded ${src.rooms.length} rooms, ${src.students.length} students, ${src.supervisors.length} supervisors, ${src.timetable.length} timetable entries.`);
  process.exit(0);
}

if (process.argv[1]?.endsWith("seed.ts")) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
