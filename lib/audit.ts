import "server-only";
import { headers } from "next/headers";
import { getDb } from "@/lib/db/client";
import { insertAudit, type AuditEntry } from "@/lib/db/repos/audit";

/** Records who did what from which device (supervisors share one password). */
export async function logAudit(entry: Omit<AuditEntry, "ip" | "userAgent">): Promise<void> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip");
  await insertAudit(getDb(), { ...entry, ip, userAgent: h.get("user-agent") });
}
