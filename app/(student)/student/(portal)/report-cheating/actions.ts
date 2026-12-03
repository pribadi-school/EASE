"use server";

import { requireStudent } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { createCheatingReport } from "@/lib/db/repos/cheating";
import { storeFile } from "@/lib/db/repos/files";
import { validateUpload } from "@/lib/domain/upload";
import { logAudit } from "@/lib/audit";

export type CheatingState = { ok?: boolean; error?: string };

export async function submitCheatingReport(_: CheatingState, fd: FormData): Promise<CheatingState> {
  const u = await requireStudent();
  const db = getDb();
  let evidenceFileId: number | null = null;
  const file = fd.get("evidence");
  if (file instanceof File && file.size > 0) {
    const v = validateUpload({ mime: file.type, size: file.size }, "evidence");
    if (!v.ok) return { error: v.message };
    evidenceFileId = await storeFile(db, { kind: "evidence", mime: file.type, data: Buffer.from(await file.arrayBuffer()), createdByRole: "student", createdById: u.studentId });
  }
  const res = await createCheatingReport(db, u.studentId, {
    date: String(fd.get("date") ?? ""),
    session: Number(fd.get("session")),
    roomNumber: Number(fd.get("room")),
    subject: String(fd.get("subject") ?? ""),
    description: String(fd.get("description") ?? ""),
    evidenceFileId,
  });
  if (!res.ok) return { error: res.message };
  await logAudit({ actorRole: "student", actorId: u.studentId, action: "cheating.create", entity: "cheating_report", entityId: res.id });
  return { ok: true };
}
