import { and, asc, eq, sql } from "drizzle-orm";
import type { Db } from "../client";
import { corridorDuties, examDays, examPeriods, examReports, sessions, supervisorAssignments, timetableEntries } from "../schema";
import { addDays, isoDate } from "@/lib/domain/dates";
import { activePeriod } from "./rooms";

const TIME = /^\d{2}:\d{2}$/;

export async function listDays(db: Db) {
  return db.select().from(examDays).orderBy(asc(examDays.date));
}

/**
 * Changes the date of one or more exam days. Days are matched by id, so their
 * sessions, timetable, duty roster and reports all move with them. Dates are
 * unique, so the move happens in two steps (parking at placeholder dates first),
 * which lets neighbouring days swap or shift by one without colliding.
 */
export async function changeExamDates(db: Db, changes: { dayId: number; date: string }[]): Promise<{ ok: true } | { ok: false; message: string }> {
  for (const c of changes) if (!isoDate(c.date)) return { ok: false, message: `${c.date || "An empty date"} isn't a valid date.` };
  const days = await listDays(db);
  const final = new Map(days.map((d) => [d.id, d.date]));
  for (const c of changes) {
    if (!final.has(c.dayId)) return { ok: false, message: "One of those exam days no longer exists. Reload the page." };
    final.set(c.dayId, c.date);
  }
  const seen = new Set<string>();
  for (const date of final.values()) {
    if (seen.has(date)) return { ok: false, message: `Two exam days can't be on the same date (${date}).` };
    seen.add(date);
  }
  const moving = changes.filter((c) => days.find((d) => d.id === c.dayId)!.date !== c.date);
  if (!moving.length) return { ok: true };

  await db.transaction(async (tx) => {
    for (const [i, c] of moving.entries()) await tx.update(examDays).set({ date: addDays("2999-01-01", i) }).where(eq(examDays.id, c.dayId));
    for (const c of moving) await tx.update(examDays).set({ date: c.date }).where(eq(examDays.id, c.dayId));
    const all = [...final.values()].sort();
    await tx.update(examPeriods).set({ startDate: all[0], endDate: all[all.length - 1] }).where(eq(examPeriods.isActive, true));
  });
  return { ok: true };
}

/**
 * Removes sessions that have no exams, no reports and no cheating reports
 * (plus their duty assignments), then days left with no sessions. Run after a
 * schedule upload so dates from an earlier schedule don't linger.
 */
export async function pruneEmptyDays(tx: Pick<Db, "execute">): Promise<void> {
  const emptySession = sql`NOT EXISTS (SELECT 1 FROM timetable_entries t WHERE t.session_id = s.id)
    AND NOT EXISTS (SELECT 1 FROM exam_reports r WHERE r.session_id = s.id)
    AND NOT EXISTS (SELECT 1 FROM cheating_reports c WHERE c.session_id = s.id)`;
  await tx.execute(sql`DELETE a FROM supervisor_assignments a WHERE a.session_id IN (SELECT s.id FROM sessions s WHERE ${emptySession})`);
  await tx.execute(sql`DELETE c FROM corridor_duties c WHERE c.session_id IN (SELECT s.id FROM sessions s WHERE ${emptySession})`);
  await tx.execute(sql`DELETE s FROM sessions s WHERE ${emptySession}`);
  await tx.execute(sql`DELETE d FROM exam_days d WHERE NOT EXISTS (SELECT 1 FROM sessions s WHERE s.day_id = d.id)`);
}

export async function addDay(db: Db, date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false as const, reason: "Choose a date." };
  const p = await activePeriod(db);
  await db.insert(examDays).values({ periodId: p.id, date }).onDuplicateKeyUpdate({ set: { periodId: p.id } });
  return { ok: true as const };
}

export async function saveSession(db: Db, input: { dayId: number; number: number; start: string; end: string }) {
  if (![1, 2, 3].includes(input.number)) return { ok: false as const, reason: "Session must be 1, 2 or 3." };
  if (!TIME.test(input.start) || !TIME.test(input.end) || input.end <= input.start) return { ok: false as const, reason: "Enter a start and an end time (end after start)." };
  await db
    .insert(sessions)
    .values({ dayId: input.dayId, number: input.number, defaultStart: input.start, defaultEnd: input.end })
    .onDuplicateKeyUpdate({ set: { defaultStart: input.start, defaultEnd: input.end } });
  return { ok: true as const };
}

export async function deleteSession(db: Db, id: number) {
  const [e] = await db.select({ n: sql<number>`COUNT(*)` }).from(timetableEntries).where(eq(timetableEntries.sessionId, id));
  const [a] = await db.select({ n: sql<number>`COUNT(*)` }).from(supervisorAssignments).where(eq(supervisorAssignments.sessionId, id));
  const [r] = await db.select({ n: sql<number>`COUNT(*)` }).from(examReports).where(eq(examReports.sessionId, id));
  const [c] = await db.select({ n: sql<number>`COUNT(*)` }).from(corridorDuties).where(eq(corridorDuties.sessionId, id));
  if (Number(e.n) + Number(a.n) + Number(r.n) + Number(c.n) > 0) return { ok: false as const, reason: "Remove this session's exams and duties (rooms and corridor) first." };
  await db.delete(sessions).where(eq(sessions.id, id));
  return { ok: true as const };
}

export async function saveEntry(db: Db, input: { sessionId: number; grade: number; subjectId: number; start: string; end: string }) {
  if (!(input.grade >= 7 && input.grade <= 12)) return { ok: false as const, reason: "Grade must be 7–12." };
  if (!input.subjectId) return { ok: false as const, reason: "Choose a subject." };
  if (!TIME.test(input.start) || !TIME.test(input.end) || input.end <= input.start) return { ok: false as const, reason: "Enter a start and an end time (end after start)." };
  await db
    .insert(timetableEntries)
    .values({ sessionId: input.sessionId, grade: input.grade, subjectId: input.subjectId, startTime: input.start, endTime: input.end })
    .onDuplicateKeyUpdate({ set: { subjectId: input.subjectId, startTime: input.start, endTime: input.end } });
  return { ok: true as const };
}

export async function deleteEntry(db: Db, sessionId: number, grade: number) {
  await db.delete(timetableEntries).where(and(eq(timetableEntries.sessionId, sessionId), eq(timetableEntries.grade, grade)));
  return { ok: true as const };
}
