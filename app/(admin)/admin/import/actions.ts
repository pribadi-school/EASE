"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { activePeriod, listRooms } from "@/lib/db/repos/rooms";
import {
  applyRoomsImport,
  applyStudentEmails,
  applyStudentImport,
  applySupervisorImport,
  applyTimetableImport,
  currentStudentLinks,
  emailConflicts,
  mergeStudents,
  studentsForEmailMatch,
} from "@/lib/db/repos/imports";
import { planStudentEmails, type EmailPlan } from "@/lib/domain/email-match";
import { planStudentImport } from "@/lib/import/plan";
import { parseUpload, type UploadKind } from "@/lib/import/upload";
import { fetchGoogleFile } from "@/lib/import/google-link";
import { logAudit } from "@/lib/audit";
import type { ImportIssue } from "@/lib/domain/types";

export interface ImportState {
  stage: "idle" | "preview" | "done";
  kind?: UploadKind;
  fileName?: string;
  summary?: string[];
  sample?: { head: string[]; rows: string[][] };
  warnings?: ImportIssue[];
  errors?: ImportIssue[];
  message?: string;
}

const KINDS: UploadKind[] = ["students-workbook", "students-csv", "student-emails", "rooms-csv", "supervisors", "schedule"];
const DOMAIN = process.env.STUDENT_EMAIL_DOMAIN ?? "pribadidepok.sch.id";
/** Long lists of problems are cut, so the preview stays readable. */
const MAX_LISTED = 40;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "7A: Name, Name · 7B: Name" for the students who will still have no email. */
function byClass(list: { className: string; name: string }[]): string[] {
  const groups = new Map<string, string[]>();
  for (const s of list) groups.set(s.className, [...(groups.get(s.className) ?? []), s.name]);
  return [...groups].map(([c, names]) => `${c} (${names.length}): ${names.join(", ")}`);
}
const MAX = 4 * 1024 * 1024;

export async function runImport(_: ImportState, fd: FormData): Promise<ImportState> {
  await requireAdmin();
  const kind = String(fd.get("kind")) as UploadKind;
  const mode = String(fd.get("mode"));
  const file = fd.get("file");
  const link = String(fd.get("link") ?? "").trim();
  if (!KINDS.includes(kind)) return { stage: "idle", errors: [{ code: "KIND", message: "Choose what you're importing." }] };

  // The data comes either from an uploaded file or from a Google Sheets / Drive link.
  let buf: Buffer;
  let fileName: string;
  if (link) {
    const got = await fetchGoogleFile(link);
    if (!got.ok) return { stage: "idle", kind, errors: [{ code: "LINK", message: got.message }] };
    buf = got.buf;
    fileName = got.filename;
  } else {
    if (!(file instanceof File) || file.size === 0) return { stage: "idle", kind, errors: [{ code: "FILE", message: "Choose a file or paste a Google link." }] };
    if (file.size > MAX) return { stage: "idle", kind, errors: [{ code: "FILE", message: "That file is over 4 MB. Save it without extra tabs or as CSV." }] };
    buf = Buffer.from(await file.arrayBuffer());
    fileName = file.name;
  }

  const db = getDb();
  const period = await activePeriod(db).catch(() => null);
  const year = period ? Number(period.startDate.slice(0, 4)) : new Date().getFullYear();
  const { parsed, warnings, errors } = await parseUpload(kind, buf, fileName, year);
  const base = { kind, fileName: link ? "the Google file" : fileName, warnings, errors };

  const summary: string[] = [];
  let sample: ImportState["sample"];
  let emailPlan: EmailPlan | null = null;
  if (parsed.kind === "student-emails") {
    const plan = planStudentEmails(parsed.rows, await studentsForEmailMatch(db), DOMAIN);
    emailPlan = plan;
    const replacing = plan.updates.filter((u) => u.previous).length;
    const verb = (n: number, one: string, many: string) => (n === 1 ? one : many);
    summary.push(`${plural(plan.updates.length, "student")} will get an email${replacing ? ` (${replacing} ${verb(replacing, "replaces", "replace")} a different one)` : ""}`);
    if (plan.unchanged) summary.push(`${plural(plan.unchanged, "student")} already ${verb(plan.unchanged, "has", "have")} this email (no change)`);
    if (plan.ignored) summary.push(`${plural(plan.ignored, "account")} in the file ${verb(plan.ignored, "is not a student", "are not students")} in this exam, so ${verb(plan.ignored, "it was", "they were")} skipped (teachers, other grades)`);
    if (plan.inactive) summary.push(`${plural(plan.inactive, "suspended account")} skipped`);
    if (plan.issues.length) summary.push(`${plural(plan.issues.length, "row")} ${verb(plan.issues.length, "needs", "need")} attention (below); left out for now, fix and import again`);
    summary.push(`${plural(plan.withoutEmail.length, "student")} will still have no email${plan.withoutEmail.length > 0 && plan.withoutEmail.length <= 120 ? " (listed below by class)" : ""}`);
    warnings.push(...plan.issues.slice(0, MAX_LISTED));
    if (plan.issues.length > MAX_LISTED) warnings.push({ code: "MORE", message: `…and ${plan.issues.length - MAX_LISTED} more rows like these.` });
    if (plan.withoutEmail.length && plan.withoutEmail.length <= 120)
      warnings.push(...byClass(plan.withoutEmail).map((m) => ({ code: "NO_EMAIL", message: `Still without email, ${m}` })));
    if (!plan.updates.length)
      errors.push({ code: "NOTHING", message: plan.unchanged ? "Every student this file matches already has that email, so there is nothing new to save." : "No row in this file matched a student, so there is nothing to save." });
    sample = {
      head: ["Class", "Name", "NIS", "New email", "Replaces"],
      rows: plan.updates.slice(0, 12).map((u) => [u.className, u.name, u.nis, u.email, u.previous ?? "—"]),
    };
  } else if (parsed.kind === "students-workbook" || parsed.kind === "students-csv") {
    const plan = planStudentImport(parsed.students, await currentStudentLinks(db));
    errors.push(...(await emailConflicts(db, parsed.students)));
    if (parsed.kind === "students-workbook") summary.push(`${parsed.rooms.length} rooms`);
    summary.push(`${parsed.students.length} students: ${plan.create.length} new, ${plan.update.length} updated`);
    if (parsed.kind === "students-workbook") {
      if (plan.removeSafe.length) summary.push(`${plan.removeSafe.length} not in this file will be removed`);
      if (plan.keepFlagged.length)
        warnings.push({ code: "KEPT", message: `${plan.keepFlagged.length} student(s) not in this file already have attendance, so they'll be kept: ${plan.keepFlagged.join(", ")}` });
    }
    sample = { head: ["Room", "NIS", "Name", "Class"], rows: parsed.students.slice(0, 8).map((s) => [String(s.roomNumber), s.nis, s.name, s.className]) };
  } else if (parsed.kind === "rooms-csv") {
    summary.push(`${parsed.rooms.length} rooms`);
    sample = { head: ["Room", "Capacity", "Homeroom", "Gender"], rows: parsed.rooms.map((r) => [String(r.number), String(r.capacity), r.homeroomClass, r.gender]) };
  } else if (parsed.kind === "supervisors") {
    summary.push(`${parsed.supervisors.length} invigilators (${parsed.supervisors.filter((s) => s.gender === "F").length} F, ${parsed.supervisors.filter((s) => s.gender === "M").length} M)`);
    sample = { head: ["Name", "Gender"], rows: parsed.supervisors.slice(0, 8).map((s) => [s.name, s.gender]) };
  } else {
    const days = new Set(parsed.timetable.map((e) => e.date)).size;
    summary.push(`${parsed.timetable.length} timetable entries over ${days} day(s), ${new Set(parsed.timetable.map((e) => e.subject)).size} subjects`);
    summary.push("The timetable will be replaced by this file.");
    sample = { head: ["Date", "Session", "Grade", "Subject", "Time"], rows: parsed.timetable.slice(0, 10).map((e) => [e.date, String(e.session), String(e.grade), e.subject, `${e.start}–${e.end}`]) };
  }

  if (mode !== "commit" || errors.length > 0) return { stage: "preview", ...base, summary, sample };
  if (!period) return { stage: "preview", ...base, summary, sample, errors: [{ code: "PERIOD", message: "No active exam period. Ask the developer to run the seed first." }] };

  let message = "";
  try {
  if (parsed.kind === "student-emails") {
    if (!emailPlan?.updates.length) return { stage: "preview", ...base, summary, sample, errors: [{ code: "NOTHING", message: "There are no new emails to save." }] };
    message = `Saved the email of ${plural(await applyStudentEmails(db, emailPlan.updates), "student")}.${emailPlan.withoutEmail.length ? ` ${plural(emailPlan.withoutEmail.length, "student")} still have no email.` : ""}`;
  } else if (parsed.kind === "students-workbook") {
    const r = await applyStudentImport(db, period.id, parsed);
    message = `Imported ${parsed.rooms.length} rooms and ${parsed.students.length} students (${r.created} new, ${r.removed} removed${r.keptFlagged.length ? `, ${r.keptFlagged.length} kept` : ""}).`;
  } else if (parsed.kind === "students-csv") {
    const roomNumbers = new Set((await listRooms(db)).map((r) => r.number));
    const missing = [...new Set(parsed.students.map((s) => s.roomNumber))].filter((n) => !roomNumbers.has(n));
    if (missing.length) return { stage: "preview", ...base, summary, sample, errors: [{ code: "ROOM", message: `Room(s) ${missing.join(", ")} don't exist yet. Import rooms first.` }] };
    const rooms = (await listRooms(db)).map((r) => ({ number: r.number, capacity: r.capacity, homeroomClass: r.homeroomClass, gender: r.gender }));
    await mergeStudents(db, period.id, parsed.students, rooms);
    message = `Imported ${parsed.students.length} students.`;
  } else if (parsed.kind === "rooms-csv") {
    message = `Imported ${await applyRoomsImport(db, period.id, parsed.rooms)} rooms.`;
  } else if (parsed.kind === "supervisors") {
    message = `Imported ${await applySupervisorImport(db, parsed.supervisors)} invigilators.`;
  } else {
    message = `Imported ${await applyTimetableImport(db, period.id, parsed.timetable)} timetable entries.`;
  }
  } catch (e) {
    // Imports run in one transaction, so nothing was saved.
    return { stage: "preview", ...base, summary, sample, errors: [{ code: "SAVE", message: `Nothing was imported: ${(e as Error).message}` }] };
  }
  await logAudit({ actorRole: "admin", actorId: null, action: `import.${kind}`, entity: "import", entityId: null });
  revalidatePath("/admin", "layout");
  return { stage: "done", kind, fileName: base.fileName, message, warnings };
}
