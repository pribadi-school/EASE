"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { saveExamInfo } from "@/lib/db/repos/rules";
import { logAudit } from "@/lib/audit";
import { backWith, num, str } from "@/lib/admin/flash";

/** Saves one subject's exam information: rules, allowed and prohibited tools, exam code, duration. */
export async function saveExamInfoAction(fd: FormData) {
  await requireAdmin();
  const subjectId = num(fd, "subjectId");
  await saveExamInfo(getDb(), {
    subjectId,
    rules: str(fd, "rules"),
    allowedMaterials: str(fd, "allowedMaterials"),
    prohibitedMaterials: str(fd, "prohibitedMaterials"),
    examCode: str(fd, "examCode"),
    durationMinutes: num(fd, "durationMinutes") || null,
  });
  // The exam code is a secret: the audit log records that it was saved, never its value.
  await logAudit({ actorRole: "admin", actorId: null, action: "exam_info.save", entity: "subject", entityId: subjectId });
  revalidatePath("/", "layout");
  backWith(`/admin/info?at=s${subjectId}`, "msg", "Saved");
}
