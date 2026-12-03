import { asc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "../client";
import { examRules, pointers, subjects } from "../schema";
import { examInfoText } from "@/lib/domain/pointers";

export interface SubjectInfo {
  subjectId: number;
  subject: string;
  level: "SMP" | "SMA" | null;
  rules: string | null;
  allowedMaterials: string | null;
  prohibitedMaterials: string | null;
  /** The exam password code. Shown to the admin and to supervisors on duty for the subject only. */
  examCode: string | null;
  durationMinutes: number | null;
  driveUrl: string | null;
  /** The exam information as one text (what the admin types; older separate boxes joined in). */
  info: string;
}

const infoColumns = {
  subjectId: subjects.id,
  subject: subjects.name,
  level: subjects.level,
  rules: examRules.rules,
  allowedMaterials: examRules.allowedMaterials,
  prohibitedMaterials: examRules.prohibitedMaterials,
  examCode: examRules.examCode,
  durationMinutes: examRules.durationMinutes,
  driveUrl: pointers.driveUrl,
};

/** Every subject with its exam information and pointer link (admin and the student pointers list). */
export async function listSubjectInfo(db: Db): Promise<SubjectInfo[]> {
  const rows = await db
    .select(infoColumns)
    .from(subjects)
    .leftJoin(examRules, eq(examRules.subjectId, subjects.id))
    .leftJoin(pointers, eq(pointers.subjectId, subjects.id))
    .orderBy(asc(subjects.name));
  return rows.map((r) => ({ ...r, info: examInfoText(r) }));
}

/**
 * Exam information for just these subjects. A supervisor's page asks for the
 * subjects in their own rooms only, so other subjects' exam codes never reach it.
 */
export async function examInfoForSubjects(db: Db, subjectNames: string[]): Promise<SubjectInfo[]> {
  if (!subjectNames.length) return [];
  const rows = await db
    .select(infoColumns)
    .from(subjects)
    .leftJoin(examRules, eq(examRules.subjectId, subjects.id))
    .leftJoin(pointers, eq(pointers.subjectId, subjects.id))
    .where(inArray(subjects.name, subjectNames))
    .orderBy(asc(subjects.name));
  return rows.map((r) => ({ ...r, info: examInfoText(r) }));
}

/**
 * Saves a subject's exam information as one text (rules, codes, reminders: whatever the
 * admin pastes). The older separate boxes are emptied, their content now lives in the text.
 */
export async function saveExamText(db: Db, subjectId: number, text: string) {
  const values = { rules: text.trim().slice(0, 10000), allowedMaterials: "", prohibitedMaterials: null, examCode: null, durationMinutes: null };
  await db.insert(examRules).values({ subjectId, ...values }).onDuplicateKeyUpdate({ set: values });
}

const blankToNull = (v: string, max: number) => v.trim().slice(0, max) || null;

export async function saveExamInfo(
  db: Db,
  input: {
    subjectId: number;
    rules: string;
    allowedMaterials: string;
    prohibitedMaterials: string;
    examCode: string;
    durationMinutes: number | null;
  },
) {
  const values = {
    rules: input.rules.trim().slice(0, 10000),
    allowedMaterials: input.allowedMaterials.trim().slice(0, 5000),
    prohibitedMaterials: blankToNull(input.prohibitedMaterials, 5000),
    examCode: blankToNull(input.examCode, 100),
    durationMinutes: input.durationMinutes && input.durationMinutes > 0 ? Math.round(input.durationMinutes) : null,
  };
  await db.insert(examRules).values({ subjectId: input.subjectId, ...values }).onDuplicateKeyUpdate({ set: values });
}

const DRIVE = /^https:\/\/(drive|docs)\.google\.com\//;

/**
 * Saves every subject's pointer link in one go. An empty box removes that
 * subject's link. If any link isn't a Google Drive/Docs link, nothing is saved
 * and the subjects to fix are returned.
 */
export async function savePointers(
  db: Db,
  entries: { subjectId: number; url: string }[],
): Promise<{ ok: true; saved: number; cleared: number } | { ok: false; bad: number[] }> {
  const clean = entries.map((e) => ({ subjectId: e.subjectId, url: e.url.trim() }));
  const bad = clean.filter((e) => e.url && (!DRIVE.test(e.url) || e.url.length > 500)).map((e) => e.subjectId);
  if (bad.length) return { ok: false, bad };
  let saved = 0;
  let cleared = 0;
  await db.transaction(async (tx) => {
    for (const e of clean) {
      if (!e.url) {
        const [res] = await tx.delete(pointers).where(eq(pointers.subjectId, e.subjectId));
        cleared += res.affectedRows;
        continue;
      }
      await tx.insert(pointers).values({ subjectId: e.subjectId, driveUrl: e.url }).onDuplicateKeyUpdate({ set: { driveUrl: sql`VALUES(\`drive_url\`)` } });
      saved++;
    }
  });
  return { ok: true, saved, cleared };
}
