"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { listSubjectInfo, savePointers } from "@/lib/db/repos/rules";
import { saveSubject } from "@/lib/db/repos/subjects";
import { ARABIC } from "@/lib/domain/pointers";
import { subjectLevel } from "@/lib/domain/subjects";
import { logAudit } from "@/lib/audit";
import { backWith } from "@/lib/admin/flash";

/** One button saves every subject's link (boxes are named url_<subjectId>). */
export async function savePointersAction(fd: FormData) {
  await requireAdmin();
  const db = getDb();
  const entries = [...fd.entries()]
    .filter(([k]) => k.startsWith("url_"))
    .map(([k, v]) => ({ subjectId: Number(k.slice(4)), url: String(v) }))
    .filter((e) => Number.isInteger(e.subjectId));
  // SMA Arabic/Turkish uses the Arabic subject's link for Arabic. Without an SMP Arabic subject the page
  // offers a separate box; the Arabic subject is created to hold that link.
  const newArabic = String(fd.get("new_arabic") ?? "").trim();
  if (newArabic) {
    const created = await saveSubject(db, { name: ARABIC, level: subjectLevel(ARABIC) });
    const id = created.ok ? created.id : (await listSubjectInfo(db)).find((s) => s.subject === ARABIC)?.subjectId;
    if (id) entries.push({ subjectId: id, url: newArabic });
  }
  const res = await savePointers(db, entries);
  if (!res.ok) {
    const names = (await listSubjectInfo(db)).filter((s) => res.bad.includes(s.subjectId)).map((s) => s.subject);
    backWith("/admin/pointers", "err", `Nothing was saved. Check the link for: ${names.join(", ")}. Use a Google Drive or Google Docs link.`);
  }
  await logAudit({ actorRole: "admin", actorId: null, action: "pointer.save_all", entity: "subject", entityId: null });
  revalidatePath("/", "layout");
  backWith("/admin/pointers", "msg", `Saved ${res.saved} link${res.saved === 1 ? "" : "s"}${res.cleared ? `, removed ${res.cleared}` : ""}.`);
}
