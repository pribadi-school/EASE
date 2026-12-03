import type { ParticipantGroup } from "./types";

export interface SubjectGroup {
  subject: string;
  /** every grade in the room that sits this subject */
  grades: number[];
  /** the grade groups, each with its own time (SMP and SMA can finish at different times) */
  slots: { grades: number[]; start: string; end: string }[];
}

/**
 * Exam rules belong to a subject, not to a grade group. A room whose grades all
 * sit the same subject gets one set of rules; a room with different subjects
 * gets one set per subject.
 */
export function groupBySubject(groups: ParticipantGroup[]): SubjectGroup[] {
  const out: SubjectGroup[] = [];
  for (const g of groups) {
    let s = out.find((x) => x.subject === g.subject);
    if (!s) {
      s = { subject: g.subject, grades: [], slots: [] };
      out.push(s);
    }
    s.slots.push({ grades: g.grades, start: g.start, end: g.end });
    s.grades = [...new Set([...s.grades, ...g.grades])].sort((a, b) => a - b);
  }
  return out;
}
