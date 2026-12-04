"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { updateCheatingReport } from "@/lib/db/repos/cheating";
import { logAudit } from "@/lib/audit";
import { backWith, num, str } from "@/lib/admin/flash";

export async function updateCheatingAction(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const st = str(fd, "status");
  await updateCheatingReport(getDb(), id, { status: st === "reviewed" || st === "resolved" ? st : "new", adminNotes: str(fd, "adminNotes") });
  await logAudit({ actorRole: "admin", actorId: null, action: "cheating.update", entity: "cheating_report", entityId: id });
  revalidatePath("/admin", "layout");
  backWith(`/admin/cheating#c${id}`, "msg", "Report updated");
}
