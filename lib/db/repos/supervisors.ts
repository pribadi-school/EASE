import { and, asc, eq, isNull, not, sql } from "drizzle-orm";
import type { Db } from "../client";
import { attendance, corridorDuties, examReports, supervisorAssignments, supervisors } from "../schema";
import type { SupervisorGender } from "@/lib/domain/types";
import { reportStarted } from "./reports";

const nowUtc = () => new Date().toISOString().slice(0, 19).replace("T", " ");

export async function findActiveSupervisor(db: Db, id: number) {
  const [row] = await db
    .select({ id: supervisors.id, name: supervisors.name, gender: supervisors.gender })
    .from(supervisors)
    .where(and(eq(supervisors.id, id), eq(supervisors.isActive, true), isNull(supervisors.deletedAt)));
  return row ?? null;
}

/**
 * The invigilator list. Deleted invigilators who are kept for their reports
 * are left out unless `includeDeleted` (to show their names on old reports).
 */
export async function listSupervisors(db: Db, opts: { activeOnly?: boolean; includeDeleted?: boolean } = {}) {
  const rows = await db
    .select()
    .from(supervisors)
    .where(opts.includeDeleted ? undefined : isNull(supervisors.deletedAt))
    .orderBy(asc(supervisors.name));
  return opts.activeOnly ? rows.filter((r) => r.isActive) : rows;
}

/** Duty count per supervisor id (for the list page). */
export async function dutyCounts(db: Db): Promise<Map<number, number>> {
  const rows = await db
    .select({ id: supervisorAssignments.supervisorId, n: sql<number>`COUNT(*)` })
    .from(supervisorAssignments)
    .groupBy(supervisorAssignments.supervisorId);
  return new Map(rows.map((r) => [r.id, Number(r.n)]));
}

/** Adds or edits an invigilator. Adding the name of a deleted one brings that person back (with their old reports). */
export async function saveSupervisor(db: Db, input: { id?: number; name: string; gender: SupervisorGender; isActive: boolean }) {
  const name = input.name.replace(/\s+/g, " ").trim();
  if (!name) return { ok: false as const, reason: "NAME_REQUIRED" };
  const clash = await db.select({ id: supervisors.id, deletedAt: supervisors.deletedAt }).from(supervisors).where(eq(supervisors.name, name));
  const other = clash.find((c) => c.id !== input.id);
  if (other && !other.deletedAt) return { ok: false as const, reason: "NAME_TAKEN" };
  if (other && !input.id) {
    await db.update(supervisors).set({ gender: input.gender, isActive: input.isActive, deletedAt: null }).where(eq(supervisors.id, other.id));
    return { ok: true as const, id: other.id };
  }
  if (other) return { ok: false as const, reason: "NAME_TAKEN" };
  if (input.id) {
    await db.update(supervisors).set({ name, gender: input.gender, isActive: input.isActive }).where(eq(supervisors.id, input.id));
    return { ok: true as const, id: input.id };
  }
  const [row] = await db.insert(supervisors).values({ name, gender: input.gender, isActive: input.isActive }).$returningId();
  return { ok: true as const, id: row.id };
}

export type DeleteSupervisorResult = { ok: true; removedDuties: number; keptReports: number } | { ok: false; reason: "NOT_FOUND" };

/**
 * Deletes an invigilator together with their room and corridor duties (and
 * reports they only opened). Exam reports they started or submitted are
 * records: then the invigilator is kept, hidden everywhere, so those reports
 * keep their name. A room left without an invigilator shows as empty on the roster.
 */
export async function deleteSupervisor(db: Db, id: number): Promise<DeleteSupervisorResult> {
  return db.transaction(async (tx) => {
    const [row] = await tx.select({ id: supervisors.id }).from(supervisors).where(and(eq(supervisors.id, id), isNull(supervisors.deletedAt)));
    if (!row) return { ok: false as const, reason: "NOT_FOUND" as const };
    const [a] = await tx.delete(supervisorAssignments).where(eq(supervisorAssignments.supervisorId, id));
    const [c] = await tx.delete(corridorDuties).where(eq(corridorDuties.supervisorId, id));
    // Reports that were only opened hold nothing: they go with the duty.
    await tx.delete(examReports).where(and(eq(examReports.supervisorId, id), eq(examReports.status, "draft"), not(reportStarted)));
    const [r] = await tx.select({ n: sql<number>`COUNT(*)` }).from(examReports).where(eq(examReports.supervisorId, id));
    const keptReports = Number(r.n);
    if (keptReports > 0) await tx.update(supervisors).set({ isActive: false, deletedAt: nowUtc(), email: null }).where(eq(supervisors.id, id));
    else await tx.delete(supervisors).where(eq(supervisors.id, id));
    return { ok: true as const, removedDuties: a.affectedRows + c.affectedRows, keptReports };
  });
}

// re-exported for callers that check attendance links elsewhere
export { attendance };
