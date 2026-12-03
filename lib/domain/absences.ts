import type { AbsenceReason, SessionNo } from "./types";

/** One absent student in one session of one exam day. */
export interface AbsenceRow {
  reportId: number;
  reportStatus: "draft" | "submitted";
  date: string;
  session: SessionNo | number;
  roomNumber: number;
  homeroom: string;
  studentId: number;
  nis: string;
  name: string;
  className: string;
  /** What the student's grade was sitting in that session (null if the timetable changed since). */
  subject: string | null;
  /** null while the supervisor hasn't chosen a reason yet. */
  reason: AbsenceReason | null;
  note: string | null;
  supervisor: string;
}

export interface StudentAbsences {
  studentId: number;
  nis: string;
  name: string;
  className: string;
  count: number;
  occasions: { date: string; session: number; subject: string | null; reason: AbsenceReason | null; roomNumber: number }[];
}

/**
 * One line per student for the whole exam week: how many sessions they missed
 * and which. Students with the most absences come first.
 */
export function groupAbsencesByStudent(rows: AbsenceRow[]): StudentAbsences[] {
  const byStudent = new Map<number, StudentAbsences>();
  for (const r of rows) {
    const s = byStudent.get(r.studentId) ?? { studentId: r.studentId, nis: r.nis, name: r.name, className: r.className, count: 0, occasions: [] };
    s.count++;
    s.occasions.push({ date: r.date, session: r.session, subject: r.subject, reason: r.reason, roomNumber: r.roomNumber });
    byStudent.set(r.studentId, s);
  }
  const list = [...byStudent.values()];
  for (const s of list) s.occasions.sort((a, b) => a.date.localeCompare(b.date) || a.session - b.session);
  return list.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
