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

/**
 * Deletes a subject with everything attached: its timetable entries, exam
 * information and pointer link. Cheating reports that named it stay (without
 * the subject); submitted exam reports keep their frozen participant list.
 */
export async function deleteSubject(db: Db, id: number): Promise<{ ok: true; timetable: number } | { ok: false; reason: string }> {
  return db.transaction(async (tx) => {
    const [row] = await tx.select({ id: subjects.id }).from(subjects).where(eq(subjects.id, id));
    if (!row) return { ok: false as const, reason: "That subject no longer exists." };
    const [tt] = await tx.delete(timetableEntries).where(eq(timetableEntries.subjectId, id));
    await tx.delete(examRules).where(eq(examRules.subjectId, id));
    await tx.delete(pointers).where(eq(pointers.subjectId, id));
    await tx.update(cheatingReports).set({ subjectId: null }).where(eq(cheatingReports.subjectId, id));
    await tx.delete(subjects).where(eq(subjects.id, id));
    return { ok: true as const, timetable: tt.affectedRows };
  });
}
