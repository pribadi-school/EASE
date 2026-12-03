import { eq } from "drizzle-orm";
import type { Db } from "../client";
import { rooms, students } from "../schema";
import type { TimetableRow } from "@/lib/domain/types";
import { ForbiddenError } from "@/lib/errors";
import { loadDomain } from "./domain";

export interface StudentHome {
  student: { id: number; nis: string; name: string; className: string; grade: number; level: "SMP" | "SMA"; email: string | null };
  room: { number: number; name: string; gender: "PUTRI" | "PUTRA" };
  timetable: TimetableRow[];
}

/** The student's own details, room and the timetable for their grade only. */
export async function getStudentHome(db: Db, studentId: number): Promise<StudentHome> {
  const [row] = await db.select({ s: students, r: rooms }).from(students).leftJoin(rooms, eq(students.roomId, rooms.id)).where(eq(students.id, studentId));
  if (!row) throw new ForbiddenError("Student not found.");
  const d = await loadDomain(db);
  return {
    student: { id: row.s.id, nis: row.s.nis, name: row.s.name, className: row.s.className, grade: row.s.grade, level: row.s.level, email: row.s.email },
    room: row.r ? { number: row.r.number, name: row.r.name, gender: row.r.gender } : { number: 0, name: "Not assigned", gender: "PUTRI" },
    timetable: d.timetable.filter((e) => e.grade === row.s.grade).map(({ date, session, grade, subject, start, end }) => ({ date, session, grade, subject, start, end })),
  };
}
