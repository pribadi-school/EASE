import Papa from "papaparse";
import { asc } from "drizzle-orm";
import type { Db } from "../client";
import { examReports } from "../schema";
import { listStudents } from "./students";
import { getReport } from "./reports";
import { loadAssignments } from "./roster";
import { loadCorridor } from "./corridor";
import { listAbsences } from "./absences";

export type ExportTable = "participants" | "attendance" | "reports" | "roster" | "absences";

const toCsv = (fields: string[], rows: (string | number | null)[][]) => "﻿" + Papa.unparse({ fields, data: rows.map((r) => r.map((v) => v ?? "")) }, { newline: "\r\n" }) + "\r\n";

/** UTF-8 CSV (with BOM so Excel shows names correctly) for backups. */
export async function exportCsv(db: Db, table: ExportTable): Promise<string> {
  if (table === "participants") {
    const list = await listStudents(db);
    return toCsv(
      ["nis", "name", "class", "level", "grade", "room", "email"],
      list.map((s) => [s.nis, s.name, s.className, s.level, s.grade, s.roomNumber ?? null, s.email]),
    );
  }

  if (table === "roster") {
    const rooms = (await loadAssignments(db)).map((x) => ({ date: x.date, session: x.session, order: x.roomNumber, room: String(x.roomNumber), name: x.supervisorName }));
    const corridor = (await loadCorridor(db)).map((c) => ({ date: c.date, session: c.session, order: c.gender === "F" ? 1000 : 1001, room: c.gender === "F" ? "corridor (female)" : "corridor (male)", name: c.supervisorName }));
    const all = [...rooms, ...corridor].sort((x, y) => x.date.localeCompare(y.date) || x.session - y.session || x.order - y.order);
    return toCsv(["date", "session", "room", "invigilator"], all.map((x) => [x.date, x.session, x.room, x.name]));
  }

  if (table === "absences") {
    const a = await listAbsences(db);
    return toCsv(
      ["date", "session", "room", "homeroom", "nis", "name", "class", "subject", "reason", "note", "invigilator", "report_status"],
      a.map((x) => [x.date, x.session, x.roomNumber, x.homeroom, x.nis, x.name, x.className, x.subject, x.reason, x.note, x.supervisor, x.reportStatus]),
    );
  }

  const ids = (await db.select({ id: examReports.id }).from(examReports).orderBy(asc(examReports.id))).map((r) => r.id);
  const reports = [];
  for (const id of ids) reports.push(await getReport(db, id));
  reports.sort((a, b) => a.date.localeCompare(b.date) || a.session - b.session || a.roomNumber - b.roomNumber);

  if (table === "attendance") {
    const rows: (string | number | null)[][] = [];
    for (const r of reports) {
      for (const g of r.participants) {
        for (const s of g.students) {
          const a = r.attendance[s.nis];
          rows.push([r.date, r.session, r.roomNumber, s.nis, s.name, s.className, g.subject, a?.status ?? null, a?.reason ?? null, a?.note ?? null, r.status]);
        }
      }
    }
    return toCsv(["date", "session", "room", "nis", "name", "class", "subject", "status", "reason", "note", "report_status"], rows);
  }

  return toCsv(
    ["date", "session", "room", "invigilator", "status", "submitted_at_utc", "actual_start", "actual_end", "registered", "present", "absent", "notes"],
    reports.map((r) => {
      const st = r.participants.flatMap((g) => g.students);
      return [
        r.date,
        r.session,
        r.roomNumber,
        r.supervisorName,
        r.status,
        r.submittedAt,
        r.actualStart,
        r.actualEnd,
        st.length,
        st.filter((s) => r.attendance[s.nis]?.status === "present").length,
        st.filter((s) => r.attendance[s.nis]?.status === "absent").length,
        r.notes,
      ];
    }),
  );
}


