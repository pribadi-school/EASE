import type { StudentRow } from "@/lib/domain/types";

export interface StudentImportPlan {
  create: StudentRow[];
  update: StudentRow[];
  /** NIS no longer in the file and with no records: safe to delete. */
  removeSafe: string[];
  /** NIS no longer in the file but with attendance or reports: kept, shown as a warning. */
  keepFlagged: string[];
}

export function planStudentImport(incoming: StudentRow[], current: { nis: string; hasAttendance: boolean }[]): StudentImportPlan {
  const known = new Set(current.map((c) => c.nis));
  const incomingNis = new Set(incoming.map((s) => s.nis));
  const missing = current.filter((c) => !incomingNis.has(c.nis));
  return {
    create: incoming.filter((s) => !known.has(s.nis)),
    update: incoming.filter((s) => known.has(s.nis)),
    removeSafe: missing.filter((m) => !m.hasAttendance).map((m) => m.nis),
    keepFlagged: missing.filter((m) => m.hasAttendance).map((m) => m.nis),
  };
}
