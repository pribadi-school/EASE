"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { applyAutoAssign, saveAssignment } from "@/lib/db/repos/roster";
import { saveCorridor } from "@/lib/db/repos/corridor";
import type { SupervisorGender } from "@/lib/domain/types";
import { logAudit } from "@/lib/audit";
import { backWith, str } from "@/lib/admin/flash";

const MESSAGES: Record<string, string> = {
  GENDER_MISMATCH: "Female invigilators take Putri rooms and male invigilators take Putra rooms.",
  DOUBLE_BOOKED: "That invigilator is already in another room this session.",
  ON_CORRIDOR: "That teacher is on corridor duty this session. Change the corridor first.",
  IN_A_ROOM: "That teacher is invigilating a room this session. Choose someone who is free.",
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

export async function saveCorridorAction(sessionId: number, gender: SupervisorGender, supervisorId: number | null): Promise<{ ok: true } | { ok: false; message: string }> {
  await requireAdmin();
  if (gender !== "F" && gender !== "M") return { ok: false, message: MESSAGES.NOT_FOUND };
  const res = await saveCorridor(getDb(), sessionId, gender, supervisorId);
  if (!res.ok) return { ok: false, message: res.reason === "GENDER_MISMATCH" ? "The female corridor needs a female teacher, the male corridor a male teacher." : MESSAGES[res.reason] };
  await logAudit({ actorRole: "admin", actorId: null, action: supervisorId ? "corridor.assign" : "corridor.clear", entity: "session", entityId: sessionId });
  revalidatePath("/admin", "layout");
  revalidatePath("/invigilator");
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
