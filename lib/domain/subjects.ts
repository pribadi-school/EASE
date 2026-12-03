import type { ImportIssue, Level } from "./types";

/** Spellings in the source sheets that should be stored under another name. */
const ALIASES: Record<string, string> = {
  Mathematic: "Mathematics",
};

/** Subjects that exist only at one level (user decision: SMP sits Arabic, SMA sits Arabic/Turkish). */
const LEVEL_ONLY: Record<string, Level> = {
  Arabic: "SMP",
  "Arabic/Turkish": "SMA",
};

export function normalizeSubject(raw: string): string {
  const clean = raw.trim().replace(/\s+/g, " ");
  return ALIASES[clean] ?? clean;
}

export function levelOfGrade(grade: number): Level {
  return grade <= 9 ? "SMP" : "SMA";
}

export function subjectLevel(subject: string): Level | null {
  return LEVEL_ONLY[subject] ?? null;
}

export function subjectLevelWarning(subject: string, grade: number): ImportIssue | null {
  const only = LEVEL_ONLY[subject];
  if (!only || only === levelOfGrade(grade)) return null;
  return {
    code: "SUBJECT_LEVEL",
    message: `${subject} is an ${only} subject but is scheduled for grade ${grade}.`,
  };
}
