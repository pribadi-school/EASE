import { and, desc, eq } from "drizzle-orm";
import type { Db } from "../client";
import { auditLog } from "../schema";

export interface AuditEntry {
  actorRole: "admin" | "supervisor" | "student" | "system";
  actorId: number | null;
  action: string;
  entity: string;
  entityId: number | null;
  ip?: string | null;
  userAgent?: string | null;
}

export async function insertAudit(db: Db, e: AuditEntry): Promise<void> {
  await db.insert(auditLog).values({
    ...e,
    ip: e.ip?.slice(0, 64) ?? null,
    userAgent: e.userAgent?.slice(0, 300) ?? null,
  });
}

export async function auditFor(db: Db, entity: string, entityId: number) {
  return db
    .select()
    .from(auditLog)
    .where(and(eq(auditLog.entity, entity), eq(auditLog.entityId, entityId)))
    .orderBy(desc(auditLog.createdAt), desc(auditLog.id));
}
