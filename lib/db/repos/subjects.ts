import { asc, eq, sql } from "drizzle-orm";
import type { Db } from "../client";
import { cheatingReports, examRules, pointers, subjects, timetableEntries } from "../schema";
import { normalizeSubject } from "@/lib/domain/subjects";
import type { Level } from "@/lib/domain/types";

export async function listSubjects(db: Db) {
  return db
    .select({
      id: subjects.id,
      name: subjects.name,
      level: subjects.level,
      entries: sql<number>`(SELECT COUNT(*) FROM \`timetable_entries\` t WHERE t.\`subject_id\` = \`subjects\`.\`id\`)`,
    })
    .from(subjects)
    .orderBy(asc(subjects.name));
}

export async function saveSubject(db: Db, input: { id?: number; name: string; level: Level | null }) {
  const name = normalizeSubject(input.name);
  if (!name) return { ok: false as const, reason: "Enter a subject name." };
  try {
    if (input.id) {
      await db.update(subjects).set({ name, level: input.level }).where(eq(subjects.id, input.id));
      return { ok: true as const, id: input.id };
    }
    const [row] = await db.insert(subjects).values({ name, level: input.level }).$returningId();
    return { ok: true as const, id: row.id };
  } catch (e) {
    if ((e as { cause?: { code?: string } }).cause?.code === "ER_DUP_ENTRY") return { ok: false as const, reason: `${name} already exists.` };
    throw e;
  }
}

export async function deleteSubject(db: Db, id: number) {
  const counts = await Promise.all([
    db.select({ n: sql<number>`COUNT(*)` }).from(timetableEntries).where(eq(timetableEntries.subjectId, id)),
    db.select({ n: sql<number>`COUNT(*)` }).from(cheatingReports).where(eq(cheatingReports.subjectId, id)),
  ]);
  if (counts.some(([c]) => Number(c.n) > 0)) return { ok: false as const, reason: "This subject is on the timetable. Remove it there first." };
  await db.delete(examRules).where(eq(examRules.subjectId, id));
  await db.delete(pointers).where(eq(pointers.subjectId, id));
  await db.delete(subjects).where(eq(subjects.id, id));
  return { ok: true as const };
}
