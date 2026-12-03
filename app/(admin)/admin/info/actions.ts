"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { saveExamText } from "@/lib/db/repos/rules";
import { logAudit } from "@/lib/audit";
import { backWith, num, str } from "@/lib/admin/flash";

/** Saves one subject's exam information (a single text shown to that subject's invigilators). */
export async function saveExamInfoAction(fd: FormData) {
  await requireAdmin();
  const subjectId = num(fd, "subjectId");
  await saveExamText(getDb(), subjectId, str(fd, "info"));
  // The text may hold exam password codes: the audit log records that it was saved, never its content.
  await logAudit({ actorRole: "admin", actorId: null, action: "exam_info.save", entity: "subject", entityId: subjectId });
  revalidatePath("/", "layout");
  backWith(`/admin/info?at=s${subjectId}`, "msg", "Saved");
}
