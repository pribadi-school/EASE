import { and, asc, eq, sql } from "drizzle-orm";
import type { Db } from "../client";
import { attendance, examDays, examReports, rooms, sessions, students, subjects, supervisors, timetableEntries } from "../schema";
import { neededRoomSessions, participantsFor } from "@/lib/domain/participants";
import type { AbsenceRow } from "@/lib/domain/absences";
import type { SessionNo } from "@/lib/domain/types";
import { loadDomain } from "./domain";
import { reportStarted } from "./reports";

/**
 * Every student marked absent in any report (drafts included, so the recap is
 * live during the exam), in date, session, room, class and name order.
 */
export async function listAbsences(db: Db): Promise<AbsenceRow[]> {
  const rows = await db
    .select({
      reportId: examReports.id,
      reportStatus: examReports.status,
      date: examDays.date,
      session: sessions.number,
      roomNumber: rooms.number,
      homeroom: rooms.homeroomClass,
      studentId: students.id,
      nis: students.nis,
      name: students.name,
      className: students.className,
      subject: subjects.name,
      reason: attendance.reason,
      note: attendance.note,
      supervisor: supervisors.name,
    })
    .from(attendance)
    .innerJoin(examReports, eq(attendance.reportId, examReports.id))
    .innerJoin(students, eq(attendance.studentId, students.id))
    .innerJoin(sessions, eq(examReports.sessionId, sessions.id))
    .innerJoin(examDays, eq(sessions.dayId, examDays.id))
    .innerJoin(rooms, eq(examReports.roomId, rooms.id))
    .innerJoin(supervisors, eq(examReports.supervisorId, supervisors.id))
    .leftJoin(timetableEntries, and(eq(timetableEntries.sessionId, examReports.sessionId), eq(timetableEntries.grade, students.grade)))
    .leftJoin(subjects, eq(timetableEntries.subjectId, subjects.id))
    .where(eq(attendance.status, "absent"))
    .orderBy(asc(examDays.date), asc(sessions.number), asc(rooms.number), asc(students.className), asc(students.name));
  return rows;
}

export interface SessionOverview {
  date: string;
  session: SessionNo;
  sessionId: number;
  start: string;
  end: string;
  /** rooms with an exam in this session */
  neededRooms: number;
  submitted: number;
  drafts: number;
  /** students who should sit an exam in this session */
  registered: number;
  present: number;
  absent: number;
  /** registered students nobody has marked yet */
  notMarked: number;
}

/** One line per exam session: how many students, how many present, absent, not yet marked, and how many reports are in. */
export async function absenceOverview(db: Db): Promise<SessionOverview[]> {
  const d = await loadDomain(db);
  const needed = neededRoomSessions(d.rooms, d.students, d.timetable);

  const marks = await db
    .select({ sessionId: examReports.sessionId, status: attendance.status, n: sql<number>`COUNT(*)` })
    .from(attendance)
    .innerJoin(examReports, eq(attendance.reportId, examReports.id))
    .groupBy(examReports.sessionId, attendance.status);
  const reports = await db
    .select({ sessionId: examReports.sessionId, status: examReports.status, n: sql<number>`COUNT(*)` })
    .from(examReports)
    .where(reportStarted)
    .groupBy(examReports.sessionId, examReports.status);
  const count = (list: { sessionId: number; status: string | null; n: number }[], sessionId: number, status: string) =>
    Number(list.find((x) => x.sessionId === sessionId && x.status === status)?.n ?? 0);

  return d.sessions.map((s) => {
    const rooms = needed.filter((n) => n.date === s.date && n.session === s.number);
    const registered = rooms.reduce((sum, key) => sum + participantsFor(key, d.students, d.timetable).reduce((c, g) => c + g.students.length, 0), 0);
    const present = count(marks, s.id, "present");
    const absent = count(marks, s.id, "absent");
    return {
      date: s.date,
      session: s.number,
      sessionId: s.id,
      start: s.defaultStart,
      end: s.defaultEnd,
      neededRooms: rooms.length,
      submitted: count(reports, s.id, "submitted"),
      drafts: count(reports, s.id, "draft"),
      registered,
      present,
      absent,
      notMarked: Math.max(0, registered - present - absent),
    };
  });
}
