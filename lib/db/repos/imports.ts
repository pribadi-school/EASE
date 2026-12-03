import { eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { Db } from "../client";
import { students } from "../schema";
import { planStudentImport } from "@/lib/import/plan";
import type { StudentRef } from "@/lib/domain/email-match";
import type { ImportIssue, RoomRow, StudentRow, SupervisorRow, TimetableRow } from "@/lib/domain/types";
import { replaceTimetable, upsertRooms, upsertStudents, upsertSupervisors } from "./seed";
import { pruneEmptyDays } from "./timetable";

/** Each student's NIS and whether records point at them. */
export async function currentStudentLinks(db: Db): Promise<{ nis: string; hasAttendance: boolean }[]> {
  const rows = await db
    .select({
      nis: students.nis,
      // Column references are spelled out: drizzle renders ${students.id} unqualified inside subqueries.
      att: sql<number>`(SELECT COUNT(*) FROM \`attendance\` a WHERE a.\`student_id\` = \`students\`.\`id\`)`,
      chr: sql<number>`(SELECT COUNT(*) FROM \`cheating_reports\` c WHERE c.\`reporter_student_id\` = \`students\`.\`id\`)`,
    })
    .from(students);
  return rows.map((r) => ({ nis: r.nis, hasAttendance: Number(r.att) + Number(r.chr) > 0 }));
}

export interface StudentImportResult {
  created: number;
  updated: number;
  removed: number;
  keptFlagged: string[];
}

/**
 * Replaces the participant list with the uploaded one. Students missing
 * from the file are deleted unless they already have attendance or
 * reports, in which case they're kept and reported back.
 */
export async function applyStudentImport(db: Db, periodId: number, input: { rooms: RoomRow[]; students: StudentRow[] }): Promise<StudentImportResult> {
  return db.transaction(async (tx) => {
    const plan = planStudentImport(input.students, await currentStudentLinks(tx as unknown as Db));
    const roomIds = await upsertRooms(tx, periodId, input.rooms);
    await upsertStudents(tx, roomIds, input.students);
    if (plan.removeSafe.length) await tx.delete(students).where(inArray(students.nis, plan.removeSafe));
    // Kept for their records, but no longer in a room: supervisors stop seeing them.
    if (plan.keepFlagged.length) await tx.update(students).set({ roomId: null }).where(inArray(students.nis, plan.keepFlagged));
    return { created: plan.create.length, updated: plan.update.length, removed: plan.removeSafe.length, keptFlagged: plan.keepFlagged };
  });
}

/** Adds/updates students without removing anyone (for partial CSV uploads). */
export async function mergeStudents(db: Db, periodId: number, list: StudentRow[], existingRooms: RoomRow[]): Promise<number> {
  return db.transaction(async (tx) => {
    const roomIds = await upsertRooms(tx, periodId, existingRooms);
    await upsertStudents(tx, roomIds, list);
    return list.length;
  });
}

/** Emails in the upload that already belong to a different student (shown in the preview). */
export async function emailConflicts(db: Db, list: StudentRow[]): Promise<ImportIssue[]> {
  const wanted = list.filter((s) => s.email).map((s) => ({ nis: s.nis, email: s.email!.trim().toLowerCase() }));
  if (!wanted.length) return [];
  const taken = await db.select({ nis: students.nis, email: students.email }).from(students).where(isNotNull(students.email));
  const owner = new Map(taken.map((t) => [t.email!.toLowerCase(), t.nis]));
  return wanted
    .filter((w) => owner.has(w.email) && owner.get(w.email) !== w.nis)
    .map((w) => ({ code: "EMAIL_TAKEN", message: `${w.email} already belongs to NIS ${owner.get(w.email)} (row for NIS ${w.nis}).` }));
}

export async function applyRoomsImport(db: Db, periodId: number, list: RoomRow[]): Promise<number> {
  await upsertRooms(db, periodId, list);
  return list.length;
}

export async function applySupervisorImport(db: Db, list: SupervisorRow[]): Promise<number> {
  await upsertSupervisors(db, list);
  return list.length;
}

export async function applyTimetableImport(db: Db, periodId: number, list: TimetableRow[]): Promise<number> {
  await db.transaction(async (tx) => {
    await replaceTimetable(tx, periodId, list);
    await pruneEmptyDays(tx);
  });
  return list.length;
}

/** Every student with the fields the email import matches on. */
export async function studentsForEmailMatch(db: Db): Promise<StudentRef[]> {
  return db.select({ id: students.id, nis: students.nis, name: students.name, className: students.className, email: students.email }).from(students).where(isNull(students.deletedAt));
}

/**
 * Saves the emails from planStudentEmails in one transaction. The old addresses
 * are cleared first, so two students can swap addresses without tripping the
 * unique index.
 */
export async function applyStudentEmails(db: Db, updates: { studentId: number; email: string }[]): Promise<number> {
  if (!updates.length) return 0;
  await db.transaction(async (tx) => {
    await tx.update(students).set({ email: null }).where(inArray(students.id, updates.map((u) => u.studentId)));
    for (const u of updates) await tx.update(students).set({ email: u.email }).where(eq(students.id, u.studentId));
  });
  return updates.length;
}
