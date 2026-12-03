"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { applyAutoAssign, saveAssignment } from "@/lib/db/repos/roster";
import { logAudit } from "@/lib/audit";
import { backWith, str } from "@/lib/admin/flash";

const MESSAGES: Record<string, string> = {
  GENDER_MISMATCH: "Female invigilators take Putri rooms and male invigilators take Putra rooms.",
  DOUBLE_BOOKED: "That invigilator is already in another room this session.",
  REPORT_SUBMITTED: "This room's report is already submitted, so its invigilator can't change. Unlock the report first.",
  HAS_DRAFT: "The invigilator has started this report. Choose another invigilator instead of clearing it.",
  NOT_FOUND: "That room or invigilator no longer exists.",
};

export async function saveAssignmentAction(sessionId: number, roomId: number, supervisorId: number | null): Promise<{ ok: true } | { ok: false; message: string }> {
  await requireAdmin();
  const res = await saveAssignment(getDb(), sessionId, roomId, supervisorId);
  if (!res.ok) return { ok: false, message: MESSAGES[res.reason] };
  await logAudit({ actorRole: "admin", actorId: null, action: supervisorId ? "roster.assign" : "roster.clear", entity: "session", entityId: sessionId });
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function autoAssignAction(fd: FormData) {
  await requireAdmin();
  const res = await applyAutoAssign(getDb());
  await logAudit({ actorRole: "admin", actorId: null, action: "roster.auto", entity: "roster", entityId: null });
  revalidatePath("/admin", "layout");
  const day = str(fd, "day");
  const base = day ? `/admin/roster?day=${day}` : "/admin/roster";
  backWith(base, res.unfilled ? "err" : "msg", res.unfilled ? `Added ${res.added} duties, but ${res.unfilled} room-session(s) have no free invigilator.` : `Added ${res.added} duties. Every room that needs an invigilator now has one.`);
}
