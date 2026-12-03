import { asc, eq, like, or, sql } from "drizzle-orm";
import type { Db } from "../client";
import { attendance, cheatingReports, rooms, students } from "../schema";
import { levelOfGrade } from "@/lib/domain/subjects";

export async function findStudentById(db: Db, id: number) {
  const [row] = await db.select().from(students).where(eq(students.id, id));
  return row ?? null;
}

export async function findStudentByEmail(db: Db, email: string) {
  const [row] = await db.select().from(students).where(eq(students.email, email.trim().toLowerCase()));
  return row ?? null;
}

export async function listStudents(db: Db, filter: { q?: string; roomId?: number; className?: string } = {}) {
  const conds = [];
  if (filter.q) {
    const p = `%${filter.q}%`;
    conds.push(or(like(students.name, p), like(students.nis, p), like(students.email, p)));
  }
  if (filter.roomId) conds.push(eq(students.roomId, filter.roomId));
  if (filter.className) conds.push(eq(students.className, filter.className));
  const base = db
    .select({
      id: students.id,
      nis: students.nis,
      name: students.name,
      email: students.email,
      level: students.level,
      grade: students.grade,
      className: students.className,
      roomId: students.roomId,
      roomNumber: rooms.number,
    })
    .from(students)
    .leftJoin(rooms, eq(students.roomId, rooms.id));
  const rows = await (conds.length ? base.where(sql.join(conds.filter(Boolean) as ReturnType<typeof eq>[], sql` AND `)) : base).orderBy(
    asc(rooms.number),
    asc(students.className),
    asc(students.name),
  );
  return rows;
}

export interface StudentInput {
  id?: number;
  nis: string;
  name: string;
  email: string | null;
  className: string;
  roomId: number | null;
}

export async function saveStudent(db: Db, input: StudentInput) {
  const nis = input.nis.replace(/\s/g, "");
  const name = input.name.replace(/\s+/g, " ").trim();
  const className = input.className.replace(/\s/g, "").toUpperCase();
  const gm = className.match(/^(\d{1,2})[A-Z]$/);
  if (!nis || !name) return { ok: false as const, reason: "Enter the NIS and full name." };
  if (!gm || Number(gm[1]) < 7 || Number(gm[1]) > 12) return { ok: false as const, reason: "Class must look like 7A … 12B." };
  const email = input.email?.trim().toLowerCase() || null;
  const grade = Number(gm[1]);
  const values = { nis, name, email, className, grade, level: levelOfGrade(grade), roomId: input.roomId };
  try {
    if (input.id) {
      await db.update(students).set(values).where(eq(students.id, input.id));
      return { ok: true as const, id: input.id };
    }
    const [row] = await db.insert(students).values(values).$returningId();
    return { ok: true as const, id: row.id };
  } catch (e) {
    if ((e as { cause?: { code?: string } }).cause?.code === "ER_DUP_ENTRY") return { ok: false as const, reason: "That NIS or email is already used by another student." };
    throw e;
  }
}

/** A student with attendance or cheating reports is kept (their records must survive). */
export async function deleteStudent(db: Db, id: number) {
  const [a] = await db.select({ n: sql<number>`COUNT(*)` }).from(attendance).where(eq(attendance.studentId, id));
  const [c] = await db.select({ n: sql<number>`COUNT(*)` }).from(cheatingReports).where(eq(cheatingReports.reporterStudentId, id));
  if (Number(a.n) > 0 || Number(c.n) > 0) return { ok: false as const, reason: "HAS_ATTENDANCE" as const };
  await db.delete(students).where(eq(students.id, id));
  return { ok: true as const };
}

export async function studentEmailExists(db: Db, email: string): Promise<boolean> {
  return (await findStudentByEmail(db, email)) !== null;
}
