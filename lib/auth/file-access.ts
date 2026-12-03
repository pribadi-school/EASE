import { and, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { examReports } from "@/lib/db/schema";

type Viewer = { role: "admin" } | { role: "supervisor"; supervisorId: number } | { role: "student"; studentId: number };

/**
 * Who may open a stored file: the admin sees everything; a supervisor sees
 * only signatures on their own reports; evidence is admin-only; the logo is public.
 */
export async function canAccessFile(db: Db, viewer: Viewer, file: { id: number; kind: "signature" | "evidence" | "logo" }): Promise<boolean> {
  if (viewer.role === "admin" || file.kind === "logo") return true;
  if (file.kind === "signature" && viewer.role === "supervisor") {
    const [own] = await db
      .select({ id: examReports.id })
      .from(examReports)
      .where(and(eq(examReports.signatureFileId, file.id), eq(examReports.supervisorId, viewer.supervisorId)));
    return Boolean(own);
  }
  return false;
}
