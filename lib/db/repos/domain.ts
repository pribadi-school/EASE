import { asc, eq, isNull } from "drizzle-orm";
import type { Db } from "../client";
import { examDays, rooms, sessions, students, subjects, supervisors, timetableEntries } from "../schema";
import { hhmm } from "@/lib/domain/time";
import type { RoomRow, SessionNo, StudentRow, SupervisorRow, TimetableRow } from "@/lib/domain/types";

export interface DomainData {
  rooms: (RoomRow & { id: number; name: string })[];
  students: (StudentRow & { id: number })[];
  supervisors: (SupervisorRow & { id: number; isActive: boolean })[];
  timetable: (TimetableRow & { sessionId: number })[];
  sessions: { id: number; date: string; number: SessionNo; defaultStart: string; defaultEnd: string }[];
}

/** Loads everything the pure domain functions need, in their shapes. */
export async function loadDomain(db: Db): Promise<DomainData> {
  const roomRows = await db.select().from(rooms).orderBy(asc(rooms.number));
  const roomNo = new Map(roomRows.map((r) => [r.id, r.number]));
  const studentRows = await db.select().from(students).where(isNull(students.deletedAt)).orderBy(asc(students.className), asc(students.name));
  const supRows = await db.select().from(supervisors).where(isNull(supervisors.deletedAt)).orderBy(asc(supervisors.name));
  const sessionRows = await db
    .select({ id: sessions.id, date: examDays.date, number: sessions.number, defaultStart: sessions.defaultStart, defaultEnd: sessions.defaultEnd })
    .from(sessions)
    .innerJoin(examDays, eq(sessions.dayId, examDays.id))
    .orderBy(asc(examDays.date), asc(sessions.number));
  const tt = await db
    .select({
      sessionId: timetableEntries.sessionId,
      date: examDays.date,
      session: sessions.number,
      grade: timetableEntries.grade,
      subject: subjects.name,
      start: timetableEntries.startTime,
      end: timetableEntries.endTime,
    })
    .from(timetableEntries)
    .innerJoin(sessions, eq(timetableEntries.sessionId, sessions.id))
    .innerJoin(examDays, eq(sessions.dayId, examDays.id))
    .innerJoin(subjects, eq(timetableEntries.subjectId, subjects.id))
    .orderBy(asc(examDays.date), asc(sessions.number), asc(timetableEntries.grade));

  return {
    rooms: roomRows.map((r) => ({ id: r.id, number: r.number, name: r.name, capacity: r.capacity, homeroomClass: r.homeroomClass, gender: r.gender })),
    students: studentRows
      .filter((s) => s.roomId !== null)
      .map((s) => ({
        id: s.id,
        nis: s.nis,
        name: s.name,
        className: s.className,
        grade: s.grade,
        level: s.level,
        roomNumber: roomNo.get(s.roomId!)!,
        email: s.email,
      })),
    supervisors: supRows.map((s) => ({ id: s.id, name: s.name, gender: s.gender, isActive: s.isActive })),
    timetable: tt.map((e) => ({ ...e, session: e.session as SessionNo, start: hhmm(e.start), end: hhmm(e.end) })),
    sessions: sessionRows.map((s) => ({ ...s, number: s.number as SessionNo, defaultStart: hhmm(s.defaultStart), defaultEnd: hhmm(s.defaultEnd) })),
  };
}
