"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { deleteRoom, saveRoom } from "@/lib/db/repos/rooms";
import { logAudit } from "@/lib/audit";
import { backWith, num, str } from "@/lib/admin/flash";

export async function saveRoomAction(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id") || undefined;
  const res = await saveRoom(getDb(), {
    id,
    number: num(fd, "number"),
    name: str(fd, "name"),
    capacity: num(fd, "capacity"),
    homeroomClass: str(fd, "homeroomClass"),
    gender: str(fd, "gender") === "PUTRA" ? "PUTRA" : "PUTRI",
  });
  if (!res.ok) backWith(id ? `/admin/rooms?edit=${id}` : "/admin/rooms?add=1", "err", res.reason);
  await logAudit({ actorRole: "admin", actorId: null, action: id ? "room.update" : "room.create", entity: "room", entityId: res.id });
  revalidatePath("/admin/rooms");
  backWith("/admin/rooms", "msg", "Room saved");
}

export async function deleteRoomAction(fd: FormData) {
  await requireAdmin();
  const id = num(fd, "id");
  const res = await deleteRoom(getDb(), id);
  if (!res.ok) backWith("/admin/rooms", "err", res.reason);
  await logAudit({ actorRole: "admin", actorId: null, action: "room.delete", entity: "room", entityId: id });
  revalidatePath("/admin/rooms");
  backWith("/admin/rooms", "msg", "Room deleted");
}
