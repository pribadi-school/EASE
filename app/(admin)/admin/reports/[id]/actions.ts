"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { unlockReport } from "@/lib/db/repos/reports";
import { logAudit } from "@/lib/audit";
import { backWith, num } from "@/lib/admin/flash";

export async function unlockReportAction(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  await unlockReport(getDb(), id);
  await logAudit({ actorRole: "admin", actorId: null, action: "report.unlock", entity: "exam_report", entityId: id });
  revalidatePath("/admin", "layout");
  backWith(`/admin/reports/${id}`, "msg", "Report unlocked. The invigilator can edit and submit it again.");
}
