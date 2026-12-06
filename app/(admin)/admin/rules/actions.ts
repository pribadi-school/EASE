"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { updateSettings } from "@/lib/db/repos/settings";
import { DEFAULT_INVIGILATOR_RULES, DEFAULT_STUDENT_RULES } from "@/lib/exam-rules";
import { logAudit } from "@/lib/audit";
import { backWith } from "@/lib/admin/flash";

/** Saves the invigilator or the student rules; "Restore the starting text" puts the default text back. */
export async function saveRulesAction(fd: FormData) {
  await requireAdmin();
  const which = fd.get("which") === "student" ? "student" : "invigilator";
  const reset = fd.get("reset") === "1";
  const fallback = which === "student" ? DEFAULT_STUDENT_RULES : DEFAULT_INVIGILATOR_RULES;
  const text = reset ? fallback : String(fd.get("text") ?? "").replace(/\r/g, "").trim().slice(0, 20000);
  await updateSettings(getDb(), which === "student" ? { student_rules: text } : { invigilator_rules: text });
  await logAudit({ actorRole: "admin", actorId: null, action: `rules.${which}`, entity: "settings", entityId: null });
  revalidatePath("/", "layout");
  backWith(`/admin/rules#${which}`, "msg", reset ? "The starting text is back." : which === "student" ? "Student rules saved." : "Invigilator rules saved.");
}
