"use server";

import { revalidatePath } from "next/cache";
import { requireSupervisor } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { clearSignature, discardDraft, saveDraft, saveSignature, submitReport, type ReportDto } from "@/lib/db/repos/reports";
import { validateUpload } from "@/lib/domain/upload";
import type { DraftPayload } from "@/lib/domain/types";
import { logAudit } from "@/lib/audit";

export type SaveResult = { ok: true; version: number; savedAt: string } | { ok: false; conflict: true; current: ReportDto } | { ok: false; locked: true };

export async function saveDraftAction(reportId: number, payload: DraftPayload, version: number, saveId: string): Promise<SaveResult> {
  const u = await requireSupervisor();
  const res = await saveDraft(getDb(), reportId, u.supervisorId, payload, version, saveId);
  if (res.ok) await logAudit({ actorRole: "supervisor", actorId: u.supervisorId, action: "report.save", entity: "exam_report", entityId: reportId });
  return res;
}

export async function saveSignatureAction(reportId: number, dataUrl: string): Promise<{ ok: true; fileId: number } | { ok: false; message: string }> {
  const u = await requireSupervisor();
  const m = dataUrl.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return { ok: false, message: "The signature couldn't be read. Clear it and draw again." };
  const png = Buffer.from(m[1], "base64");
  const v = validateUpload({ mime: "image/png", size: png.length }, "signature");
  if (!v.ok) return v;
  const fileId = await saveSignature(getDb(), reportId, u.supervisorId, png);
  await logAudit({ actorRole: "supervisor", actorId: u.supervisorId, action: "report.signature", entity: "exam_report", entityId: reportId });
  return { ok: true, fileId };
}

export async function clearSignatureAction(reportId: number): Promise<void> {
  const u = await requireSupervisor();
  await clearSignature(getDb(), reportId, u.supervisorId);
}

export async function discardDraftAction(reportId: number): Promise<{ ok: true } | { ok: false; message: string }> {
  const u = await requireSupervisor();
  const res = await discardDraft(getDb(), reportId, u.supervisorId);
  if (!res.ok) return { ok: false, message: "This report is already submitted, so it can't be cleared. Ask the exam officer to unlock it." };
  await logAudit({ actorRole: "supervisor", actorId: u.supervisorId, action: "report.discard", entity: "exam_report", entityId: reportId });
  revalidatePath("/invigilator");
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function submitReportAction(reportId: number) {
  const u = await requireSupervisor();
  const res = await submitReport(getDb(), reportId, u.supervisorId);
  if (res.ok) {
    await logAudit({ actorRole: "supervisor", actorId: u.supervisorId, action: "report.submit", entity: "exam_report", entityId: reportId });
    revalidatePath("/invigilator");
    revalidatePath("/admin", "layout");
  }
  return res;
}
