import { and, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "../client";
import { attendance, examDays, examReports, rooms, sessions, students, subjects, supervisorAssignments, supervisors, timetableEntries } from "../schema";
import { participantsFor } from "@/lib/domain/participants";
import { canSubmit, payloadOf, sanitizeDraftPayload, type CanSubmit } from "@/lib/domain/report";
import { hhmm } from "@/lib/domain/time";
import type { AttendanceEntry, ChecklistAnswer, ChecklistKey, DraftPayload, ParticipantGroup, RoomGender, SessionNo } from "@/lib/domain/types";
export { payloadOf };
import { ForbiddenError } from "@/lib/errors";
import { deleteFile, storeFile } from "./files";


export interface ReportDto {
  id: number;
  sessionId: number;
  roomId: number;
  supervisorId: number;
  supervisorName: string;
  status: "draft" | "submitted";
  version: number;
  lastSaveId: string | null;
  actualStart: string | null;
  actualEnd: string | null;
  checklist: Partial<Record<ChecklistKey, ChecklistAnswer>>;
  notes: string;
  signatureFileId: number | null;
  submittedAt: string | null;
  updatedAt: string;
  unlockedCount: number;
  date: string;
  session: SessionNo;
  roomNumber: number;
  roomName: string;
  roomHomeroom: string;
  roomGender: RoomGender;
  participants: ParticipantGroup[];
  /** keyed by NIS, only for current participants */
  attendance: Record<string, AttendanceEntry>;
}

/**
 * True once a report has anything in it. Opening the form creates an empty
 * row; that alone doesn't make it a draft ("Not started" until something is filled in).
 */
export const reportStarted = sql<number>`(${examReports.status} = 'submitted'
  OR ${examReports.actualStart} IS NOT NULL OR ${examReports.actualEnd} IS NOT NULL
  OR ${examReports.signatureFileId} IS NOT NULL
  OR COALESCE(${examReports.notes}, '') <> '' OR COALESCE(${examReports.checklist}, '{}') NOT IN ('{}', '')
  OR EXISTS (SELECT 1 FROM attendance a WHERE a.report_id = ${examReports.id}))`;

/** Report status per "sessionId|roomId" (started reports only). */
export async function listReportStatuses(db: Db): Promise<Map<string, "draft" | "submitted">> {
  const rows = await db.select({ sessionId: examReports.sessionId, roomId: examReports.roomId, status: examReports.status }).from(examReports).where(reportStarted);
  return new Map(rows.map((r) => [`${r.sessionId}|${r.roomId}`, r.status]));
}

const nowUtc = () => new Date().toISOString().slice(0, 19).replace("T", " ");

async function headerFor(db: Db, reportId: number) {
  const [row] = await db
    .select({
      r: examReports,
      date: examDays.date,
      session: sessions.number,
      roomNumber: rooms.number,
      roomName: rooms.name,
      roomHomeroom: rooms.homeroomClass,
      roomGender: rooms.gender,
      supervisorName: supervisors.name,
    })
    .from(examReports)
    .innerJoin(sessions, eq(examReports.sessionId, sessions.id))
    .innerJoin(examDays, eq(sessions.dayId, examDays.id))
    .innerJoin(rooms, eq(examReports.roomId, rooms.id))
    .innerJoin(supervisors, eq(examReports.supervisorId, supervisors.id))
    .where(eq(examReports.id, reportId));
  return row ?? null;
}

/** Students of one room who sit an exam in one session, grouped by subject and time. */
async function participantsOf(db: Db, date: string, session: SessionNo, roomNumber: number) {
  const roomStudents = await db
    .select({ id: students.id, nis: students.nis, name: students.name, className: students.className, grade: students.grade, level: students.level, email: students.email })
    .from(students)
    .innerJoin(rooms, eq(students.roomId, rooms.id))
    .where(eq(rooms.number, roomNumber));
  const tt = await db
    .select({ grade: timetableEntries.grade, subject: subjects.name, start: timetableEntries.startTime, end: timetableEntries.endTime })
    .from(timetableEntries)
    .innerJoin(sessions, eq(timetableEntries.sessionId, sessions.id))
    .innerJoin(examDays, eq(sessions.dayId, examDays.id))
    .innerJoin(subjects, eq(timetableEntries.subjectId, subjects.id))
    .where(and(eq(examDays.date, date), eq(sessions.number, session)));
  const groups = participantsFor(
    { date, session, roomNumber },
    roomStudents.map((s) => ({ ...s, roomNumber })),
    tt.map((e) => ({ date, session, grade: e.grade, subject: e.subject, start: hhmm(e.start), end: hhmm(e.end) })),
  );
  const idByNis = new Map(roomStudents.map((s) => [s.nis, s.id]));
  return { groups, idByNis };
}

function parseChecklist(raw: string | null): ReportDto["checklist"] {
  if (!raw) return {};
  try {
    return sanitizeDraftPayload({ checklist: JSON.parse(raw) }).checklist;
  } catch {
    return {};
  }
}

function parseSnapshot(raw: string | null): ParticipantGroup[] | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? (v as ParticipantGroup[]) : null;
  } catch {
    return null;
  }
}

/**
 * Full report with participants and attendance. A submitted report shows the
 * participants frozen at submission, so later re-imports don't change it.
 */
export async function getReport(db: Db, reportId: number): Promise<ReportDto> {
  const h = await headerFor(db, reportId);
  if (!h) throw new ForbiddenError("That report doesn't exist.");
  const r = h.r;
  const frozen = r.status === "submitted" ? parseSnapshot(r.snapshot) : null;
  const groups = frozen ?? (await participantsOf(db, h.date, h.session as SessionNo, h.roomNumber)).groups;
  const wanted = new Set(groups.flatMap((g) => g.students.map((s) => s.nis)));
  const rows = await db
    .select({ nis: students.nis, status: attendance.status, reason: attendance.reason, note: attendance.note })
    .from(attendance)
    .innerJoin(students, eq(attendance.studentId, students.id))
    .where(eq(attendance.reportId, reportId));
  const att: Record<string, AttendanceEntry> = {};
  for (const a of rows) if (wanted.has(a.nis)) att[a.nis] = { status: a.status, reason: a.reason, note: a.note };
  return {
    id: r.id,
    sessionId: r.sessionId,
    roomId: r.roomId,
    supervisorId: r.supervisorId,
    supervisorName: h.supervisorName,
    status: r.status,
    version: r.version,
    lastSaveId: r.lastSaveId,
    actualStart: r.actualStart ? hhmm(r.actualStart) : null,
    actualEnd: r.actualEnd ? hhmm(r.actualEnd) : null,
    checklist: parseChecklist(r.checklist),
    notes: r.notes ?? "",
    signatureFileId: r.signatureFileId,
    submittedAt: r.submittedAt,
    updatedAt: r.updatedAt,
    unlockedCount: r.unlockedCount,
    date: h.date,
    session: h.session as SessionNo,
    roomNumber: h.roomNumber,
    roomName: h.roomName,
    roomHomeroom: h.roomHomeroom,
    roomGender: h.roomGender,
    participants: groups,
    attendance: att,
  };
}

async function assertOnDuty(db: Db, sessionId: number, roomId: number, supervisorId: number) {
  const [a] = await db
    .select({ id: supervisorAssignments.id })
    .from(supervisorAssignments)
    .where(and(eq(supervisorAssignments.sessionId, sessionId), eq(supervisorAssignments.roomId, roomId), eq(supervisorAssignments.supervisorId, supervisorId)));
  if (!a) throw new ForbiddenError("This room isn't on your duty list.");
}

async function assertOwner(db: Db, reportId: number, supervisorId: number) {
  const [r] = await db.select({ sessionId: examReports.sessionId, roomId: examReports.roomId, supervisorId: examReports.supervisorId }).from(examReports).where(eq(examReports.id, reportId));
  if (!r || r.supervisorId !== supervisorId) throw new ForbiddenError("This report belongs to another invigilator.");
  await assertOnDuty(db, r.sessionId, r.roomId, supervisorId);
}

/** Opens (creating if needed) the report for a duty of this supervisor. */
export async function getOrCreateDraft(db: Db, sessionId: number, roomId: number, supervisorId: number): Promise<ReportDto> {
  await assertOnDuty(db, sessionId, roomId, supervisorId);
  const find = () => db.select({ id: examReports.id }).from(examReports).where(and(eq(examReports.sessionId, sessionId), eq(examReports.roomId, roomId)));
  let [row] = await find();
  if (!row) {
    try {
      [row] = await db.insert(examReports).values({ sessionId, roomId, supervisorId }).$returningId();
    } catch (e) {
      if ((e as { cause?: { code?: string } }).cause?.code !== "ER_DUP_ENTRY") throw e;
      [row] = await find(); // opened on two devices at once
    }
  }
  return getReport(db, row.id);
}

export type SaveDraftResult = { ok: true; version: number; savedAt: string } | { ok: false; conflict: true; current: ReportDto } | { ok: false; locked: true };

/**
 * Optimistic save: only applies on top of the version the client last saw.
 * `saveId` identifies the client's save attempt: if the client retries after
 * losing the answer to a save that did land, the server recognises its own
 * last save and applies the retry on top of it instead of reporting a conflict.
 * Whatever the client sends is sanitised first.
 */
export async function saveDraft(db: Db, reportId: number, supervisorId: number, rawPayload: DraftPayload, version: number, saveId?: string): Promise<SaveDraftResult> {
  await assertOwner(db, reportId, supervisorId);
  const h = await headerFor(db, reportId);
  if (!h) throw new ForbiddenError();
  if (h.r.status === "submitted") return { ok: false, locked: true };
  const payload = sanitizeDraftPayload(rawPayload);
  const id = typeof saveId === "string" && saveId.length <= 40 ? saveId : null;
  const base = Number.isInteger(version) ? version : -1;
  const effective = id && h.r.lastSaveId === id && h.r.version === base + 1 ? h.r.version : base;
  const { idByNis, groups } = await participantsOf(db, h.date, h.session as SessionNo, h.roomNumber);
  const allowed = new Set(groups.flatMap((g) => g.students.map((s) => s.nis)));

  const applied = await db.transaction(async (tx) => {
    const [res] = await tx
      .update(examReports)
      .set({
        actualStart: payload.actualStart,
        actualEnd: payload.actualEnd,
        checklist: JSON.stringify(payload.checklist),
        notes: payload.notes,
        lastSaveId: id,
        version: sql`${examReports.version} + 1`,
      })
      .where(and(eq(examReports.id, reportId), eq(examReports.version, effective), eq(examReports.status, "draft")));
    if (res.affectedRows === 0) return false;
    const rows = Object.entries(payload.attendance)
      .filter(([nis]) => allowed.has(nis) && idByNis.has(nis))
      .map(([nis, a]) => ({ reportId, studentId: idByNis.get(nis)!, status: a.status, reason: a.reason ?? null, note: a.note ?? null }));
    if (rows.length) {
      await tx
        .insert(attendance)
        .values(rows)
        .onDuplicateKeyUpdate({ set: { status: sql`VALUES(\`status\`)`, reason: sql`VALUES(\`reason\`)`, note: sql`VALUES(\`note\`)` } });
    }
    return true;
  });

  if (!applied) {
    const current = await getReport(db, reportId);
    return current.status === "submitted" ? { ok: false, locked: true } : { ok: false, conflict: true, current };
  }
  const [after] = await db.select({ version: examReports.version, updatedAt: examReports.updatedAt }).from(examReports).where(eq(examReports.id, reportId));
  return { ok: true, version: after.version, savedAt: after.updatedAt };
}

export async function saveSignature(db: Db, reportId: number, supervisorId: number, png: Buffer): Promise<number> {
  await assertOwner(db, reportId, supervisorId);
  return db.transaction(async (tx) => {
    const [r] = await tx.select({ status: examReports.status, sig: examReports.signatureFileId }).from(examReports).where(eq(examReports.id, reportId));
    if (r.status === "submitted") throw new ForbiddenError("This report is already submitted.");
    const id = await storeFile(tx, { kind: "signature", mime: "image/png", data: png, createdByRole: "supervisor", createdById: supervisorId });
    await tx.update(examReports).set({ signatureFileId: id }).where(eq(examReports.id, reportId));
    if (r.sig) await deleteFile(tx, r.sig);
    return id;
  });
}

export async function clearSignature(db: Db, reportId: number, supervisorId: number): Promise<void> {
  await assertOwner(db, reportId, supervisorId);
  const [r] = await db.select({ status: examReports.status, sig: examReports.signatureFileId }).from(examReports).where(eq(examReports.id, reportId));
  if (r.status === "submitted" || !r.sig) return;
  await db.update(examReports).set({ signatureFileId: null }).where(eq(examReports.id, reportId));
  await deleteFile(db, r.sig);
}

/**
 * Submits if complete, freezing the participant list. Calling it again on a
 * submitted report returns the same result.
 */
export async function submitReport(db: Db, reportId: number, supervisorId: number): Promise<{ ok: true; submittedAt: string } | Exclude<CanSubmit, { ok: true }>> {
  await assertOwner(db, reportId, supervisorId);
  const r = await getReport(db, reportId);
  if (r.status === "submitted") return { ok: true, submittedAt: r.submittedAt! };
  const check = canSubmit(payloadOf(r), r.participants.flatMap((g) => g.students.map((s) => s.nis)));
  if (!check.ok) return check;
  await db
    .update(examReports)
    .set({ status: "submitted", submittedAt: nowUtc(), snapshot: JSON.stringify(r.participants) })
    .where(and(eq(examReports.id, reportId), eq(examReports.status, "draft"), eq(examReports.version, r.version)));
  const [after] = await db.select({ status: examReports.status, submittedAt: examReports.submittedAt }).from(examReports).where(eq(examReports.id, reportId));
  if (after.status !== "submitted") return submitReport(db, reportId, supervisorId); // changed meanwhile: check again
  return { ok: true, submittedAt: after.submittedAt! };
}

/**
 * The invigilator throws away an unfinished report: times, attendance,
 * checklist, notes and signature are erased and the duty is "Not started"
 * again. The version goes up, so a form still open on another device reloads.
 */
export async function discardDraft(db: Db, reportId: number, supervisorId: number): Promise<{ ok: true } | { ok: false; locked: true }> {
  await assertOwner(db, reportId, supervisorId);
  return db.transaction(async (tx) => {
    const [r] = await tx.select({ status: examReports.status, sig: examReports.signatureFileId }).from(examReports).where(eq(examReports.id, reportId));
    if (!r || r.status !== "draft") return { ok: false, locked: true } as const;
    const [res] = await tx
      .update(examReports)
      .set({ actualStart: null, actualEnd: null, checklist: null, notes: null, signatureFileId: null, lastSaveId: null, version: sql`${examReports.version} + 1` })
      .where(and(eq(examReports.id, reportId), eq(examReports.status, "draft")));
    if (res.affectedRows === 0) return { ok: false, locked: true } as const;
    await tx.delete(attendance).where(eq(attendance.reportId, reportId));
    if (r.sig) await deleteFile(tx, r.sig);
    return { ok: true } as const;
  });
}

/** Admin: return a submitted report to draft (it follows the live participant list again). */
export async function unlockReport(db: Db, reportId: number): Promise<void> {
  await db
    .update(examReports)
    .set({ status: "draft", snapshot: null, unlockedAt: nowUtc(), unlockedCount: sql`${examReports.unlockedCount} + 1`, version: sql`${examReports.version} + 1` })
    .where(and(eq(examReports.id, reportId), eq(examReports.status, "submitted")));
}


/** Supervisor's duties with report status, for "My schedule". */
export async function dutiesOf(db: Db, supervisorId: number) {
  const rows = await db
    .select({
      sessionId: supervisorAssignments.sessionId,
      roomId: supervisorAssignments.roomId,
      date: examDays.date,
      session: sessions.number,
      roomNumber: rooms.number,
      roomName: rooms.name,
      roomHomeroom: rooms.homeroomClass,
      roomGender: rooms.gender,
    })
    .from(supervisorAssignments)
    .innerJoin(sessions, eq(supervisorAssignments.sessionId, sessions.id))
    .innerJoin(examDays, eq(sessions.dayId, examDays.id))
    .innerJoin(rooms, eq(supervisorAssignments.roomId, rooms.id))
    .where(eq(supervisorAssignments.supervisorId, supervisorId));
  const statuses = await listReportStatuses(db);
  return rows
    .map((r) => ({ ...r, session: r.session as SessionNo, status: statuses.get(`${r.sessionId}|${r.roomId}`) ?? ("not_started" as const) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.session - b.session);
}

/** Students of the given ids (used to resolve names in absent lists). */
export async function studentsByIds(db: Db, ids: number[]) {
  if (!ids.length) return [];
  return db.select().from(students).where(inArray(students.id, ids));
}
