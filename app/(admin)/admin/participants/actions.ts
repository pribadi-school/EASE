"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { deleteStudent, saveStudent } from "@/lib/db/repos/students";
import { logAudit } from "@/lib/audit";
import { backWith, num, str } from "@/lib/admin/flash";

export async function saveStudentAction(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id") || undefined;
  const res = await saveStudent(getDb(), {
    id,
    nis: str(fd, "nis"),
    name: str(fd, "name"),
    email: str(fd, "email") || null,
    className: str(fd, "className"),
    roomId: num(fd, "roomId") || null,
  });
  if (!res.ok) backWith(id ? `/admin/participants?edit=${id}` : "/admin/participants?add=1", "err", res.reason);
  await logAudit({ actorRole: "admin", actorId: null, action: id ? "student.update" : "student.create", entity: "student", entityId: res.id });
  revalidatePath("/admin/participants");
  backWith("/admin/participants", "msg", "Participant saved");
}

export async function deleteStudentAction(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const res = await deleteStudent(getDb(), id);
  if (!res.ok) backWith("/admin/participants", "err", "That participant no longer exists.");
  await logAudit({ actorRole: "admin", actorId: null, action: "student.delete", entity: "student", entityId: id });
  revalidatePath("/", "layout");
  backWith(
    "/admin/participants",
    "msg",
    res.archived ? "Participant deleted. Their attendance in submitted reports and any cheating report they sent are kept as records." : "Participant deleted.",
  );
}
