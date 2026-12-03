import { and, eq } from "drizzle-orm";
import type { Db } from "../client";
import { corridorDuties, examDays, sessions, supervisorAssignments, supervisors } from "../schema";
import { hhmm } from "@/lib/domain/time";
import type { SessionNo, SupervisorGender } from "@/lib/domain/types";

export interface CorridorRow {
  id: number;
  sessionId: number;
  gender: SupervisorGender;
  supervisorId: number;
  supervisorName: string;
  date: string;
  session: SessionNo;
}

export async function loadCorridor(db: Db): Promise<CorridorRow[]> {
  const rows = await db
    .select({
      id: corridorDuties.id,
      sessionId: corridorDuties.sessionId,
      gender: corridorDuties.gender,
      supervisorId: corridorDuties.supervisorId,
      supervisorName: supervisors.name,
      date: examDays.date,
      session: sessions.number,
    })
    .from(corridorDuties)
    .innerJoin(sessions, eq(corridorDuties.sessionId, sessions.id))
    .innerJoin(examDays, eq(sessions.dayId, examDays.id))
    .innerJoin(supervisors, eq(corridorDuties.supervisorId, supervisors.id));
  return rows.map((r) => ({ ...r, session: r.session as SessionNo }));
}

export type SaveCorridorResult = { ok: true } | { ok: false; reason: "GENDER_MISMATCH" | "IN_A_ROOM" | "NOT_FOUND" };

/**
 * Sets (or clears, with null) the female or male corridor teacher of one
 * session. A teacher can't be in the corridor and in a room at the same time.
 */
export async function saveCorridor(db: Db, sessionId: number, gender: SupervisorGender, supervisorId: number | null): Promise<SaveCorridorResult> {
  const [s] = await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.id, sessionId));
  if (!s) return { ok: false, reason: "NOT_FOUND" };
  if (supervisorId === null) {
    await db.delete(corridorDuties).where(and(eq(corridorDuties.sessionId, sessionId), eq(corridorDuties.gender, gender)));
    return { ok: true };
  }
  const [sup] = await db.select().from(supervisors).where(eq(supervisors.id, supervisorId));
  if (!sup) return { ok: false, reason: "NOT_FOUND" };
  if (sup.gender !== gender) return { ok: false, reason: "GENDER_MISMATCH" };
  const [inRoom] = await db
    .select({ id: supervisorAssignments.id })
    .from(supervisorAssignments)
    .where(and(eq(supervisorAssignments.sessionId, sessionId), eq(supervisorAssignments.supervisorId, supervisorId)));
  if (inRoom) return { ok: false, reason: "IN_A_ROOM" };
  await db
    .insert(corridorDuties)
    .values({ sessionId, gender, supervisorId })
    .onDuplicateKeyUpdate({ set: { supervisorId } });
  return { ok: true };
}

/** Whether a teacher is on corridor duty in a session (so they can't take a room then). */
export async function onCorridor(db: Pick<Db, "select">, sessionId: number, supervisorId: number): Promise<boolean> {
  const [row] = await db
    .select({ id: corridorDuties.id })
    .from(corridorDuties)
    .where(and(eq(corridorDuties.sessionId, sessionId), eq(corridorDuties.supervisorId, supervisorId)));
  return !!row;
}

export interface CorridorDuty {
  sessionId: number;
  date: string;
  session: SessionNo;
  start: string;
  end: string;
  gender: SupervisorGender;
  /** the teacher of the other gender in the corridor that session, if chosen */
  partner: string | null;
}

/** A teacher's corridor duties, for "My schedule". */
export async function corridorDutiesOf(db: Db, supervisorId: number): Promise<CorridorDuty[]> {
  const mine = await db
    .select({
      sessionId: corridorDuties.sessionId,
      gender: corridorDuties.gender,
      date: examDays.date,
      session: sessions.number,
      start: sessions.defaultStart,
      end: sessions.defaultEnd,
    })
    .from(corridorDuties)
    .innerJoin(sessions, eq(corridorDuties.sessionId, sessions.id))
    .innerJoin(examDays, eq(sessions.dayId, examDays.id))
    .where(eq(corridorDuties.supervisorId, supervisorId));
  const all = mine.length ? await loadCorridor(db) : [];
  return mine
    .map((m) => ({
      sessionId: m.sessionId,
      date: m.date,
      session: m.session as SessionNo,
      start: hhmm(m.start),
      end: hhmm(m.end),
      gender: m.gender,
      partner: all.find((a) => a.sessionId === m.sessionId && a.gender !== m.gender)?.supervisorName ?? null,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.session - b.session);
}
