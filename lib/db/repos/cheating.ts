import { and, desc, eq, sql } from "drizzle-orm";
import type { Db } from "../client";
import { cheatingReports, examDays, files, rooms, sessions, students, subjects } from "../schema";

export interface CheatingInput {
  date: string;
  session: number;
  roomNumber: number;
  subject: string;
  description: string;
  evidenceFileId?: number | null;
}

/** Saves a student's confidential report. The reporter is stored for follow-up but never shown outside the admin inbox. */
export async function createCheatingReport(db: Db, studentId: number, input: CheatingInput): Promise<{ ok: true; id: number } | { ok: false; message: string }> {
  const description = input.description.trim();
  if (description.length < 10) return { ok: false, message: "Describe what happened in a few words." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return { ok: false, message: "Choose the exam date." };

  const [day] = await db.select({ id: examDays.id }).from(examDays).where(eq(examDays.date, input.date));
  const [ses] = day ? await db.select({ id: sessions.id }).from(sessions).where(and(eq(sessions.dayId, day.id), eq(sessions.number, input.session))) : [];
  const [room] = await db.select({ id: rooms.id }).from(rooms).where(eq(rooms.number, input.roomNumber));
  const [subject] = input.subject ? await db.select({ id: subjects.id }).from(subjects).where(eq(subjects.name, input.subject)) : [];

  if (input.evidenceFileId) {
    const [f] = await db.select({ kind: files.kind, role: files.createdByRole, by: files.createdById }).from(files).where(eq(files.id, input.evidenceFileId));
    if (!f || f.kind !== "evidence" || f.role !== "student" || f.by !== studentId) return { ok: false, message: "That evidence file couldn't be attached. Upload it again." };
  }

  const [row] = await db
    .insert(cheatingReports)
    .values({
      reporterStudentId: studentId,
      examDate: input.date,
      sessionId: ses?.id ?? null,
      roomId: room?.id ?? null,
      subjectId: subject?.id ?? null,
      description: description.slice(0, 5000),
      evidenceFileId: input.evidenceFileId ?? null,
    })
    .$returningId();
  return { ok: true, id: row.id };
}

export async function listCheatingReports(db: Db) {
  const rows = await db
    .select({
      id: cheatingReports.id,
      date: cheatingReports.examDate,
      session: sessions.number,
      roomNumber: rooms.number,
      subject: subjects.name,
      description: cheatingReports.description,
      evidenceFileId: cheatingReports.evidenceFileId,
      evidenceMime: files.mime,
      status: cheatingReports.status,
      adminNotes: cheatingReports.adminNotes,
      createdAt: cheatingReports.createdAt,
      reporterNis: students.nis,
      reporterName: students.name,
      reporterClass: students.className,
    })
    .from(cheatingReports)
    .innerJoin(students, eq(cheatingReports.reporterStudentId, students.id))
    .leftJoin(sessions, eq(cheatingReports.sessionId, sessions.id))
    .leftJoin(rooms, eq(cheatingReports.roomId, rooms.id))
    .leftJoin(subjects, eq(cheatingReports.subjectId, subjects.id))
    .leftJoin(files, eq(cheatingReports.evidenceFileId, files.id))
    .orderBy(desc(cheatingReports.createdAt), desc(cheatingReports.id));
  return rows;
}

export async function updateCheatingReport(db: Db, id: number, input: { status: "new" | "reviewed" | "resolved"; adminNotes: string }) {
  await db.update(cheatingReports).set({ status: input.status, adminNotes: input.adminNotes.trim().slice(0, 5000) || null }).where(eq(cheatingReports.id, id));
}

/** How many cheating reports nobody has looked at yet (status "new"), for the badge in the admin menu. */
export async function countNewCheatingReports(db: Db): Promise<number> {
  const [row] = await db.select({ n: sql<number>`COUNT(*)` }).from(cheatingReports).where(eq(cheatingReports.status, "new"));
  return Number(row.n);
}
