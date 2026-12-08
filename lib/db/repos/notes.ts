import { and, asc, eq, sql } from "drizzle-orm";
import type { Db } from "../client";
import { examDays, examReports, rooms, sessions, supervisors } from "../schema";
import { participantsFor } from "@/lib/domain/participants";
import type { RoomGender, SessionNo } from "@/lib/domain/types";
import { hhmm } from "@/lib/domain/time";
import { loadDomain } from "./domain";

export interface ReportNote {
  reportId: number;
  status: "draft" | "submitted";
  /** UTC, "YYYY-MM-DD HH:MM:SS" */
  submittedAt: string | null;
  date: string;
  session: SessionNo;
  start: string;
  end: string;
  roomNumber: number;
  homeroom: string | null;
  roomGender: RoomGender;
  invigilator: string;
  /** "Grade 9: Biology; Grade 11: Biology" */
  subjects: string;
  notes: string;
}

/**
 * Every exam report whose "Notes during the exam" box has text, drafts
 * included (so the exam officer sees them while the exam is on), in date,
 * session and room order.
 */
export async function listReportNotes(db: Db): Promise<ReportNote[]> {
  const rows = await db
    .select({
      reportId: examReports.id,
      status: examReports.status,
      submittedAt: examReports.submittedAt,
      date: examDays.date,
      session: sessions.number,
      start: sessions.defaultStart,
      end: sessions.defaultEnd,
      roomNumber: rooms.number,
      homeroom: rooms.homeroomClass,
      roomGender: rooms.gender,
      invigilator: supervisors.name,
      notes: examReports.notes,
    })
    .from(examReports)
    .innerJoin(sessions, eq(examReports.sessionId, sessions.id))
    .innerJoin(examDays, eq(sessions.dayId, examDays.id))
    .innerJoin(rooms, eq(examReports.roomId, rooms.id))
    .innerJoin(supervisors, eq(examReports.supervisorId, supervisors.id))
    .where(and(sql`${examReports.notes} IS NOT NULL`, sql`TRIM(${examReports.notes}) <> ''`))
    .orderBy(asc(examDays.date), asc(sessions.number), asc(rooms.number));
  if (!rows.length) return [];

  const d = await loadDomain(db);
  return rows.map((r) => {
    const session = r.session as SessionNo;
    const groups = participantsFor({ date: r.date, session, roomNumber: r.roomNumber }, d.students, d.timetable);
    return {
      ...r,
      session,
      start: hhmm(r.start),
      end: hhmm(r.end),
      roomGender: r.roomGender as RoomGender,
      subjects: groups.map((g) => `Grade ${g.grades.join(", ")}: ${g.subject}`).join("; "),
      notes: r.notes!.trim(),
    };
  });
}
