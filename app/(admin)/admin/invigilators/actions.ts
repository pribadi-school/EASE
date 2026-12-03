"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { deleteSupervisor, saveSupervisor } from "@/lib/db/repos/supervisors";
import { logAudit } from "@/lib/audit";
import { backWith, num, str } from "@/lib/admin/flash";

export async function saveSupervisorAction(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id") || undefined;
  const res = await saveSupervisor(getDb(), {
    id,
    name: str(fd, "name"),
    gender: str(fd, "gender") === "M" ? "M" : "F",
    isActive: fd.get("isActive") === "on",
  });
  if (!res.ok) backWith(id ? `/admin/invigilators?edit=${id}` : "/admin/invigilators?add=1", "err", res.reason === "NAME_TAKEN" ? "That name is already on the list." : "Enter a name.");
  await logAudit({ actorRole: "admin", actorId: null, action: id ? "supervisor.update" : "supervisor.create", entity: "supervisor", entityId: res.id });
  revalidatePath("/admin/invigilators");
  backWith("/admin/invigilators", "msg", "Invigilator saved");
}

export async function deleteSupervisorAction(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const res = await deleteSupervisor(getDb(), id);
  if (!res.ok) backWith("/admin/invigilators", "err", "This invigilator has duties or reports. Untick “Active” instead so they no longer appear at sign-in.");
  await logAudit({ actorRole: "admin", actorId: null, action: "supervisor.delete", entity: "supervisor", entityId: id });
  revalidatePath("/admin/invigilators");
  backWith("/admin/invigilators", "msg", "Invigilator deleted");
}
