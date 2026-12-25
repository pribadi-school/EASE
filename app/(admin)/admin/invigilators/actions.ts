"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { deleteSupervisor, saveSupervisor } from "@/lib/db/repos/supervisors";
import { saveSupervisorEmails } from "@/lib/db/repos/access";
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
  if (!res.ok) backWith("/admin/invigilators", "err", "That invigilator no longer exists.");
  await logAudit({ actorRole: "admin", actorId: null, action: "supervisor.delete", entity: "supervisor", entityId: id });
  revalidatePath("/", "layout");
  const parts = [
    res.removedDuties ? `${res.removedDuties} dut${res.removedDuties === 1 ? "y" : "ies"} removed from the roster (those rooms now need another invigilator)` : null,
    res.keptReports ? `${res.keptReports} exam report${res.keptReports === 1 ? "" : "s"} kept as records` : null,
  ].filter(Boolean);
  backWith("/admin/invigilators", "msg", `Invigilator deleted${parts.length ? `: ${parts.join("; ")}` : ""}.`);
}

/** The school emails that may sign in through Synapse (boxes are named email_<id>). */
export async function saveEmailsAction(fd: FormData) {
  await requireAdmin();
  const rows = [...fd.entries()]
    .filter(([k]) => k.startsWith("email_"))
    .map(([k, v]) => ({ id: Number(k.slice(6)), email: String(v) }))
    .filter((r) => Number.isInteger(r.id));
  const res = await saveSupervisorEmails(getDb(), rows, process.env.STUDENT_EMAIL_DOMAIN || "pribadidepok.sch.id");
  if (!res.ok) backWith("/admin/invigilators?emails=1", "err", `${res.message} Nothing was saved.`);
  await logAudit({ actorRole: "admin", actorId: null, action: "supervisor.emails", entity: "supervisor", entityId: null });
  revalidatePath("/admin/invigilators");
  backWith("/admin/invigilators?emails=1", "msg", "School emails saved");
}
