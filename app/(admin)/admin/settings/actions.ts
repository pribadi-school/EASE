"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { updateSettings } from "@/lib/db/repos/settings";
import { storeFile } from "@/lib/db/repos/files";
import { changeExamDates, listDays } from "@/lib/db/repos/timetable";
import { changeAdminPassword } from "@/lib/auth/admin-password";
import { isoDate, shiftAll } from "@/lib/domain/dates";
import { validateUpload } from "@/lib/domain/upload";
import { SETTING_KEYS, type Settings } from "@/lib/settings-defaults";
import { logAudit } from "@/lib/audit";
import { backWith, str } from "@/lib/admin/flash";

export async function saveSettingsAction(fd: FormData) {
  await requireAdmin();
  const patch: Partial<Settings> = {};
  for (const k of SETTING_KEYS) if (k !== "logo_file_id" && fd.has(k)) patch[k] = str(fd, k);
  if (!patch.exam_officer_name) backWith("/admin/settings?at=printed", "err", "Enter the Exam Officer's name.");
  const db = getDb();
  const logo = fd.get("logo");
  if (logo instanceof File && logo.size > 0) {
    const v = validateUpload({ mime: logo.type, size: logo.size }, "logo");
    if (!v.ok) backWith("/admin/settings?at=printed", "err", v.message);
    const id = await storeFile(db, { kind: "logo", mime: logo.type, data: Buffer.from(await logo.arrayBuffer()), createdByRole: "admin", createdById: null });
    patch.logo_file_id = String(id);
  }
  await updateSettings(db, patch);
  await logAudit({ actorRole: "admin", actorId: null, action: "settings.update", entity: "settings", entityId: null });
  revalidatePath("/", "layout");
  backWith("/admin/settings?at=printed", "msg", "Settings saved");
}

/** Sets each exam day to the date typed next to it (boxes are named day_<id>). */
export async function saveDatesAction(fd: FormData) {
  await requireAdmin();
  const changes = [...fd.entries()]
    .filter(([k]) => k.startsWith("day_"))
    .map(([k, v]) => ({ dayId: Number(k.slice(4)), date: String(v).trim() }))
    .filter((c) => Number.isInteger(c.dayId));
  const res = await changeExamDates(getDb(), changes);
  if (!res.ok) backWith("/admin/settings?at=dates", "err", res.message);
  await logAudit({ actorRole: "admin", actorId: null, action: "dates.change", entity: "exam_day", entityId: null });
  revalidatePath("/", "layout");
  backWith("/admin/settings?at=dates", "msg", "Exam dates saved. The timetable, roster and reports moved with them.");
}

/** Moves the whole exam week so its first day lands on the chosen date. */
export async function shiftWeekAction(fd: FormData) {
  await requireAdmin();
  const first = str(fd, "firstDay");
  if (!isoDate(first)) backWith("/admin/settings?at=dates", "err", "Choose the new first exam day.");
  const db = getDb();
  const res = await changeExamDates(db, shiftAll(await listDays(db), first));
  if (!res.ok) backWith("/admin/settings?at=dates", "err", res.message);
  await logAudit({ actorRole: "admin", actorId: null, action: "dates.shift", entity: "exam_day", entityId: null });
  revalidatePath("/", "layout");
  backWith("/admin/settings?at=dates", "msg", "The whole exam week was moved.");
}

export async function changePasswordAction(fd: FormData) {
  await requireAdmin();
  const res = await changeAdminPassword(getDb(), process.env.ADMIN_PASSWORD_HASH, {
    current: String(fd.get("current") ?? ""),
    next: String(fd.get("next") ?? ""),
    confirm: String(fd.get("confirm") ?? ""),
  });
  if (!res.ok) backWith("/admin/settings?at=password", "err", res.message);
  await logAudit({ actorRole: "admin", actorId: null, action: "admin.password_change", entity: "settings", entityId: null });
  backWith("/admin/settings?at=password", "msg", "Password changed. Use the new one next time you sign in.");
}
