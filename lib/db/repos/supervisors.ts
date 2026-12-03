import { and, asc, eq, sql } from "drizzle-orm";
import type { Db } from "../client";
import { attendance, corridorDuties, examReports, supervisorAssignments, supervisors } from "../schema";
import type { SupervisorGender } from "@/lib/domain/types";

export async function findActiveSupervisor(db: Db, id: number) {
  const [row] = await db
    .select({ id: supervisors.id, name: supervisors.name, gender: supervisors.gender })
    .from(supervisors)
    .where(and(eq(supervisors.id, id), eq(supervisors.isActive, true)));
  return row ?? null;
}

export async function listSupervisors(db: Db, opts: { activeOnly?: boolean } = {}) {
  const q = db.select().from(supervisors).orderBy(asc(supervisors.name));
  const rows = await q;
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

export async function saveSupervisor(db: Db, input: { id?: number; name: string; gender: SupervisorGender; isActive: boolean }) {
  const name = input.name.replace(/\s+/g, " ").trim();
  if (!name) return { ok: false as const, reason: "NAME_REQUIRED" };
  const clash = await db.select({ id: supervisors.id }).from(supervisors).where(eq(supervisors.name, name));
  if (clash.some((c) => c.id !== input.id)) return { ok: false as const, reason: "NAME_TAKEN" };
  if (input.id) {
    await db.update(supervisors).set({ name, gender: input.gender, isActive: input.isActive }).where(eq(supervisors.id, input.id));
    return { ok: true as const, id: input.id };
  }
  const [row] = await db.insert(supervisors).values({ name, gender: input.gender, isActive: input.isActive }).$returningId();
  return { ok: true as const, id: row.id };
}

/** Refuses to delete a supervisor who has duties or reports; deactivate them instead. */
export async function deleteSupervisor(db: Db, id: number) {
  const [a] = await db.select({ n: sql<number>`COUNT(*)` }).from(supervisorAssignments).where(eq(supervisorAssignments.supervisorId, id));
  const [r] = await db.select({ n: sql<number>`COUNT(*)` }).from(examReports).where(eq(examReports.supervisorId, id));
  const [c] = await db.select({ n: sql<number>`COUNT(*)` }).from(corridorDuties).where(eq(corridorDuties.supervisorId, id));
  if (Number(a.n) > 0 || Number(r.n) > 0 || Number(c.n) > 0) return { ok: false as const, reason: "HAS_DUTIES" };
  await db.delete(supervisors).where(eq(supervisors.id, id));
  return { ok: true as const };
}

// re-exported for callers that check attendance links elsewhere
export { attendance };
