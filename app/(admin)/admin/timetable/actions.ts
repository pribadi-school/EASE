"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { addDay, deleteEntry, deleteSession, saveEntry, saveSession } from "@/lib/db/repos/timetable";
import { logAudit } from "@/lib/audit";
import { backWith, num, str } from "@/lib/admin/flash";

const back = (fd: FormData) => `/admin/timetable?day=${encodeURIComponent(str(fd, "date"))}`;

export async function addDayAction(fd: FormData) {
  await requireAdmin();
  const res = await addDay(getDb(), str(fd, "date"));
  if (!res.ok) backWith("/admin/timetable", "err", res.reason);
  revalidatePath("/admin/timetable");
  backWith(back(fd), "msg", "Exam day added");
}

export async function saveSessionAction(fd: FormData) {
  await requireAdmin();
  const res = await saveSession(getDb(), { dayId: num(fd, "dayId"), number: num(fd, "number"), start: str(fd, "start"), end: str(fd, "end") });
  if (!res.ok) backWith(back(fd), "err", res.reason);
  await logAudit({ actorRole: "admin", actorId: null, action: "session.save", entity: "exam_day", entityId: num(fd, "dayId") });
  revalidatePath("/admin/timetable");
  backWith(back(fd), "msg", "Session saved");
}

export async function deleteSessionAction(fd: FormData) {
  await requireAdmin();
  const res = await deleteSession(getDb(), num(fd, "sessionId"));
  if (!res.ok) backWith(back(fd), "err", res.reason);
  revalidatePath("/admin/timetable");
  backWith(back(fd), "msg", "Session removed");
}

export async function saveEntryAction(fd: FormData) {
  await requireAdmin();
  const res = await saveEntry(getDb(), {
    sessionId: num(fd, "sessionId"),
    grade: num(fd, "grade"),
    subjectId: num(fd, "subjectId"),
    start: str(fd, "start"),
    end: str(fd, "end"),
  });
  if (!res.ok) backWith(back(fd), "err", res.reason);
  await logAudit({ actorRole: "admin", actorId: null, action: "timetable.save", entity: "session", entityId: num(fd, "sessionId") });
  revalidatePath("/admin", "layout");
  backWith(back(fd), "msg", "Timetable updated");
}

export async function deleteEntryAction(fd: FormData) {
  await requireAdmin();
  await deleteEntry(getDb(), num(fd, "sessionId"), num(fd, "grade"));
  await logAudit({ actorRole: "admin", actorId: null, action: "timetable.delete", entity: "session", entityId: num(fd, "sessionId") });
  revalidatePath("/admin", "layout");
  backWith(back(fd), "msg", "Exam removed");
}
