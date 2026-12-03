"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { deleteSubject, saveSubject } from "@/lib/db/repos/subjects";
import { logAudit } from "@/lib/audit";
import { backWith, num, str } from "@/lib/admin/flash";

export async function saveSubjectAction(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id") || undefined;
  const lv = str(fd, "level");
  const res = await saveSubject(getDb(), { id, name: str(fd, "name"), level: lv === "SMP" || lv === "SMA" ? lv : null });
  if (!res.ok) backWith(id ? `/admin/subjects?edit=${id}` : "/admin/subjects?add=1", "err", res.reason);
  await logAudit({ actorRole: "admin", actorId: null, action: id ? "subject.update" : "subject.create", entity: "subject", entityId: res.id });
  revalidatePath("/admin/subjects");
  backWith("/admin/subjects", "msg", "Subject saved");
}

export async function deleteSubjectAction(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const res = await deleteSubject(getDb(), id);
  if (!res.ok) backWith("/admin/subjects", "err", res.reason);
  await logAudit({ actorRole: "admin", actorId: null, action: "subject.delete", entity: "subject", entityId: id });
  revalidatePath("/", "layout");
  backWith("/admin/subjects", "msg", `Subject deleted${res.timetable ? `, with ${res.timetable} timetable entr${res.timetable === 1 ? "y" : "ies"}` : ""}, its exam information and pointer link.`);
}
