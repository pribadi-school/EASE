import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../client";
import { examDays, examReports, files, rooms, sessions, supervisorAssignments, supervisors } from "../schema";
import { autoAssign, genderForRoom } from "@/lib/domain/roster";
import { neededRoomSessions } from "@/lib/domain/participants";
import type { Assignment, SessionNo } from "@/lib/domain/types";
import { loadDomain } from "./domain";
import { loadCorridor, onCorridor } from "./corridor";
import { reportStarted } from "./reports";

export interface AssignmentRow extends Assignment {
  id: number;
  sessionId: number;
  roomId: number;
  supervisorId: number;
}

export async function loadAssignments(db: Db): Promise<AssignmentRow[]> {
  const rows = await db
    .select({
      id: supervisorAssignments.id,
      sessionId: supervisorAssignments.sessionId,
      roomId: supervisorAssignments.roomId,
      supervisorId: supervisorAssignments.supervisorId,
      date: examDays.date,
      session: sessions.number,
      roomNumber: rooms.number,
      supervisorName: supervisors.name,
    })
    .from(supervisorAssignments)
    .innerJoin(sessions, eq(supervisorAssignments.sessionId, sessions.id))
    .innerJoin(examDays, eq(sessions.dayId, examDays.id))
    .innerJoin(rooms, eq(supervisorAssignments.roomId, rooms.id))
    .innerJoin(supervisors, eq(supervisorAssignments.supervisorId, supervisors.id));
  return rows.map((r) => ({ ...r, session: r.session as SessionNo }));
}

export type SaveAssignmentResult = { ok: true } | { ok: false; reason: "GENDER_MISMATCH" | "DOUBLE_BOOKED" | "ON_CORRIDOR" | "REPORT_SUBMITTED" | "HAS_DRAFT" | "NOT_FOUND" };

/**
 * Sets (or clears, with null) the supervisor of one room-session.
 * A submitted report locks the duty; a draft follows the new supervisor.
 */
export async function saveAssignment(db: Db, sessionId: number, roomId: number, supervisorId: number | null): Promise<SaveAssignmentResult> {
  const [room] = await db.select().from(rooms).where(eq(rooms.id, roomId));
  if (!room) return { ok: false, reason: "NOT_FOUND" };
  const [report] = await db
    .select({ id: examReports.id, status: examReports.status, sig: examReports.signatureFileId, supervisorId: examReports.supervisorId, started: reportStarted })
    .from(examReports)
    .where(and(eq(examReports.sessionId, sessionId), eq(examReports.roomId, roomId)));
  if (report?.status === "submitted") return { ok: false, reason: "REPORT_SUBMITTED" };

  if (supervisorId === null) {
    if (report && Number(report.started)) return { ok: false, reason: "HAS_DRAFT" }; // a draft needs an owner; reassign instead
    // A report that was only opened (nothing filled in) goes away with the duty.
    if (report) await db.delete(examReports).where(and(eq(examReports.id, report.id), eq(examReports.status, "draft")));
    await db.delete(supervisorAssignments).where(and(eq(supervisorAssignments.sessionId, sessionId), eq(supervisorAssignments.roomId, roomId)));
    return { ok: true };
  }

  const [sup] = await db.select().from(supervisors).where(eq(supervisors.id, supervisorId));
  if (!sup) return { ok: false, reason: "NOT_FOUND" };
  if (genderForRoom(room) !== sup.gender) return { ok: false, reason: "GENDER_MISMATCH" };
  if (await onCorridor(db, sessionId, supervisorId)) return { ok: false, reason: "ON_CORRIDOR" };

  try {
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: supervisorAssignments.id })
        .from(supervisorAssignments)
        .where(and(eq(supervisorAssignments.sessionId, sessionId), eq(supervisorAssignments.roomId, roomId)));
      if (existing) await tx.update(supervisorAssignments).set({ supervisorId }).where(eq(supervisorAssignments.id, existing.id));
      else await tx.insert(supervisorAssignments).values({ sessionId, roomId, supervisorId });
      if (report && report.supervisorId !== supervisorId) {
        // The new supervisor signs for themselves; the old supervisor's open form gets a conflict and reloads.
        await tx
          .update(examReports)
          .set({ supervisorId, signatureFileId: null, version: sql`${examReports.version} + 1` })
          .where(and(eq(examReports.id, report.id), eq(examReports.status, "draft")));
        if (report.sig) await tx.delete(files).where(eq(files.id, report.sig));
      }
    });
  } catch (e) {
    if ((e as { cause?: { code?: string } }).cause?.code === "ER_DUP_ENTRY") return { ok: false, reason: "DOUBLE_BOOKED" };
    throw e;
  }
  return { ok: true };
}

/** Runs auto-assign for every needed room-session without a supervisor and saves the result. */
export async function applyAutoAssign(db: Db): Promise<{ added: number; unfilled: number }> {
  const d = await loadDomain(db);
  const existing = await loadAssignments(db);
  const needed = neededRoomSessions(d.rooms, d.students, d.timetable);
  const active = d.supervisors.filter((s) => s.isActive);
  const corridor = await loadCorridor(db);
  const out = autoAssign(needed, d.rooms, active, existing, corridor);
  const fresh = out.slice(existing.length);
  const sessionId = new Map(d.sessions.map((s) => [`${s.date}|${s.number}`, s.id]));
  const roomId = new Map(d.rooms.map((r) => [r.number, r.id]));
  const supId = new Map(d.supervisors.map((s) => [s.name, s.id]));
  if (fresh.length) {
    await db.insert(supervisorAssignments).values(
      fresh.map((a) => ({ sessionId: sessionId.get(`${a.date}|${a.session}`)!, roomId: roomId.get(a.roomNumber)!, supervisorId: supId.get(a.supervisorName)! })),
    );
  }
  const filled = new Set(out.map((a) => `${a.date}|${a.session}|${a.roomNumber}`));
  return { added: fresh.length, unfilled: needed.filter((n) => !filled.has(`${n.date}|${n.session}|${n.roomNumber}`)).length };
}
