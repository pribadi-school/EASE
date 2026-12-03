import { and, eq, isNotNull, sql } from "drizzle-orm";
import type { Db } from "../client";
import { examDays, examPeriods, rooms, sessions, students, subjects, supervisors, timetableEntries } from "../schema";
import { subjectLevel } from "@/lib/domain/subjects";
import type { RoomRow, StudentRow, SupervisorRow, TimetableRow } from "@/lib/domain/types";
import type { SeedInput } from "@/lib/seed/sources";
import { ensureDefaultSettings } from "./settings";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export async function upsertPeriod(tx: Tx | Db, p: SeedInput["period"]): Promise<number> {
  const [existing] = await tx.select({ id: examPeriods.id }).from(examPeriods).where(eq(examPeriods.name, p.name));
  if (existing) {
    await tx.update(examPeriods).set({ ...p, isActive: true }).where(eq(examPeriods.id, existing.id));
    return existing.id;
  }
  const [row] = await tx.insert(examPeriods).values({ ...p, isActive: true }).$returningId();
  return row.id;
}

export async function upsertRooms(tx: Tx | Db, periodId: number, list: RoomRow[]): Promise<Map<number, number>> {
  for (const r of list) {
    await tx
      .insert(rooms)
      .values({ periodId, number: r.number, name: `Ruang ${r.number}`, capacity: r.capacity, homeroomClass: r.homeroomClass, gender: r.gender })
      .onDuplicateKeyUpdate({ set: { capacity: r.capacity, homeroomClass: r.homeroomClass, gender: r.gender } });
  }
  const all = await tx.select({ id: rooms.id, number: rooms.number }).from(rooms).where(eq(rooms.periodId, periodId));
  return new Map(all.map((r) => [r.number, r.id]));
}

/**
 * Inserts or updates students by NIS. An email that already belongs to a
 * different student is refused (the whole import rolls back) instead of
 * silently updating that other student.
 */
export async function upsertStudents(tx: Tx | Db, roomIds: Map<number, number>, list: StudentRow[]): Promise<void> {
  for (const s of list) {
    const roomId = roomIds.get(s.roomNumber);
    if (!roomId) throw new Error(`Room ${s.roomNumber} doesn't exist (student ${s.nis}).`);
    const email = s.email ? s.email.trim().toLowerCase() : null;
    if (email) {
      const [owner] = await tx.select({ nis: students.nis }).from(students).where(eq(students.email, email));
      if (owner && owner.nis !== s.nis) throw new Error(`The email ${email} already belongs to NIS ${owner.nis}, so it can't be given to NIS ${s.nis}.`);
    }
    // deletedAt: null brings back a student who was deleted but kept for their records.
    const base = { name: s.name, level: s.level, grade: s.grade, className: s.className, roomId, deletedAt: null };
    const [existing] = await tx.select({ id: students.id }).from(students).where(eq(students.nis, s.nis));
    if (existing) await tx.update(students).set(email ? { ...base, email } : base).where(eq(students.id, existing.id));
    else await tx.insert(students).values({ nis: s.nis, ...base, email });
  }
}

export async function upsertSupervisors(tx: Tx | Db, list: SupervisorRow[]): Promise<void> {
  for (const s of list) {
    await tx.insert(supervisors).values({ name: s.name, gender: s.gender }).onDuplicateKeyUpdate({ set: { gender: s.gender } });
    // An invigilator on the list who was deleted (kept for their reports) is back.
    await tx.update(supervisors).set({ isActive: true, deletedAt: null }).where(and(eq(supervisors.name, s.name), isNotNull(supervisors.deletedAt)));
  }
}

/**
 * Writes the timetable: creates exam days, sessions and subjects as needed,
 * and upserts one entry per (session, grade). Entries for (session, grade)
 * pairs not in `list` are removed.
 */
export async function replaceTimetable(tx: Tx | Db, periodId: number, list: TimetableRow[]): Promise<void> {
  const subjectIds = new Map<string, number>();
  for (const name of new Set(list.map((e) => e.subject))) {
    await tx.insert(subjects).values({ name, level: subjectLevel(name) }).onDuplicateKeyUpdate({ set: { name: sql`\`name\`` } });
    const [row] = await tx.select({ id: subjects.id }).from(subjects).where(eq(subjects.name, name));
    subjectIds.set(name, row.id);
  }

  const dayIds = new Map<string, number>();
  for (const date of new Set(list.map((e) => e.date))) {
    await tx.insert(examDays).values({ periodId, date }).onDuplicateKeyUpdate({ set: { periodId } });
    const [row] = await tx.select({ id: examDays.id }).from(examDays).where(eq(examDays.date, date));
    dayIds.set(date, row.id);
  }

  const slots = new Map<string, { dayId: number; number: number; start: string; end: string }>();
  for (const e of list) {
    const k = `${e.date}|${e.session}`;
    const cur = slots.get(k);
    if (!cur) slots.set(k, { dayId: dayIds.get(e.date)!, number: e.session, start: e.start, end: e.end });
    else {
      if (e.start < cur.start) cur.start = e.start;
      if (e.end > cur.end) cur.end = e.end;
    }
  }
  const sessionIds = new Map<string, number>();
  for (const [k, s] of slots) {
    await tx
      .insert(sessions)
      .values({ dayId: s.dayId, number: s.number, defaultStart: s.start, defaultEnd: s.end })
      .onDuplicateKeyUpdate({ set: { defaultStart: s.start, defaultEnd: s.end } });
    const [row] = await tx
      .select({ id: sessions.id })
      .from(sessions)
      .where(sql`${sessions.dayId} = ${s.dayId} AND ${sessions.number} = ${s.number}`);
    sessionIds.set(k, row.id);
  }

  const keep = new Set<string>();
  for (const e of list) {
    const sessionId = sessionIds.get(`${e.date}|${e.session}`)!;
    keep.add(`${sessionId}|${e.grade}`);
    await tx
      .insert(timetableEntries)
      .values({ sessionId, grade: e.grade, subjectId: subjectIds.get(e.subject)!, startTime: e.start, endTime: e.end })
      .onDuplicateKeyUpdate({ set: { subjectId: subjectIds.get(e.subject)!, startTime: e.start, endTime: e.end } });
  }
  const existing = await tx.select({ id: timetableEntries.id, sessionId: timetableEntries.sessionId, grade: timetableEntries.grade }).from(timetableEntries);
  for (const row of existing) {
    if (!keep.has(`${row.sessionId}|${row.grade}`)) await tx.delete(timetableEntries).where(eq(timetableEntries.id, row.id));
  }
}

/** Idempotent seed of all master data in one transaction. */
export async function seedAll(db: Db, input: SeedInput): Promise<void> {
  await db.transaction(async (tx) => {
    const periodId = await upsertPeriod(tx, input.period);
    const roomIds = await upsertRooms(tx, periodId, input.rooms);
    await upsertStudents(tx, roomIds, input.students);
    await upsertSupervisors(tx, input.supervisors);
    await replaceTimetable(tx, periodId, input.timetable);
  });
  await ensureDefaultSettings(db);
}
