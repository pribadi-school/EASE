import { CHECKLIST } from "@/lib/checklist";
import type { AttendanceEntry, ChecklistAnswer, ChecklistKey, DraftPayload } from "./types";

export type SubmitGap = "attendance" | "reason" | "checklist" | "signature";
export type CanSubmit = { ok: true } | { ok: false; gap: SubmitGap; ref?: string };

/** What still blocks submitting, in the order the form shows it. */
export function canSubmit(d: DraftPayload, nisList: string[]): CanSubmit {
  for (const nis of nisList) {
    if (!d.attendance[nis]?.status) return { ok: false, gap: "attendance", ref: nis };
  }
  for (const nis of nisList) {
    const a = d.attendance[nis];
    if (a.status !== "absent") continue;
    if (!a.reason) return { ok: false, gap: "reason", ref: nis };
    if (a.reason === "other" && !a.note?.trim()) return { ok: false, gap: "reason", ref: nis };
  }
  for (const item of CHECKLIST) {
    if (!d.checklist[item.key as ChecklistKey]) return { ok: false, gap: "checklist", ref: item.key };
  }
  if (!d.hasSignature) return { ok: false, gap: "signature" };
  return { ok: true };
}

export interface LocalBackup {
  baseVersion: number;
  savedAt: string;
  unsent: boolean;
  /** id of a save that was sent but never confirmed (its response may have been lost) */
  pendingSaveId?: string | null;
}

/**
 * On reopening a report: use the browser's backup only if it holds edits
 * that never reached the server and were made on top of the version the
 * server still has — or on top of the version our own unconfirmed save
 * produced. Otherwise the server copy wins.
 */
export function pickRestoreSource(server: { version: number; updatedAt: string; lastSaveId?: string | null }, local: LocalBackup | null): "server" | "local" {
  if (!local || !local.unsent) return "server";
  if (local.baseVersion >= server.version) return "local";
  const ownSaveLanded = Boolean(local.pendingSaveId) && server.lastSaveId === local.pendingSaveId && server.version === local.baseVersion + 1;
  return ownSaveLanded ? "local" : "server";
}

const STATUSES = new Set(["present", "absent"]);
const REASONS = new Set(["sick", "permission", "no_info", "other"]);
const ANSWERS = new Set(["yes", "no", "na"]);
const KEYS = new Set<string>(CHECKLIST.map((c) => c.key));
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const hhmmOrNull = (v: unknown) => (typeof v === "string" && /^\d{2}:\d{2}$/.test(v) ? v : null);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Turns whatever a client sent into a well-formed draft (unknown keys and values are dropped). */
export function sanitizeDraftPayload(raw: unknown): DraftPayload {
  const r = isObj(raw) ? raw : {};
  const attendance: DraftPayload["attendance"] = {};
  if (isObj(r.attendance)) {
    for (const [nis, a] of Object.entries(r.attendance).slice(0, 200)) {
      if (!isObj(a) || nis.length > 20) continue;
      const status = STATUSES.has(a.status as string) ? (a.status as AttendanceEntry["status"]) : null;
      const absent = status === "absent";
      attendance[nis] = {
        status,
        reason: absent && REASONS.has(a.reason as string) ? (a.reason as AttendanceEntry["reason"]) : null,
        note: absent && typeof a.note === "string" && a.note ? a.note.slice(0, 500) : null,
      };
    }
  }
  const checklist: DraftPayload["checklist"] = {};
  if (isObj(r.checklist)) {
    for (const [k, v] of Object.entries(r.checklist)) if (KEYS.has(k) && ANSWERS.has(v as string)) checklist[k as ChecklistKey] = v as ChecklistAnswer;
  }
  return { actualStart: hhmmOrNull(r.actualStart), actualEnd: hhmmOrNull(r.actualEnd), attendance, checklist, notes: str(r.notes, 5000), hasSignature: r.hasSignature === true };
}

/** The editable part of a stored report. */
export function payloadOf(r: {
  actualStart: string | null;
  actualEnd: string | null;
  attendance: Record<string, AttendanceEntry>;
  checklist: Partial<Record<ChecklistKey, ChecklistAnswer>>;
  notes: string;
  signatureFileId: number | null;
}): DraftPayload {
  return { actualStart: r.actualStart, actualEnd: r.actualEnd, attendance: r.attendance, checklist: r.checklist, notes: r.notes, hasSignature: r.signatureFileId !== null };
}
