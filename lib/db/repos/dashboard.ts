import { and, inArray } from "drizzle-orm";
import type { Db } from "../client";
import { attendance, examReports } from "../schema";
import { neededRoomSessions } from "@/lib/domain/participants";
import type { SessionNo } from "@/lib/domain/types";
import { loadDomain } from "./domain";
import { loadAssignments } from "./roster";
import { reportStarted } from "./reports";

export type CellStatus = "not_started" | "draft" | "submitted";

export interface GridCell {
  needed: boolean;
  supervisor: string | null;
  status: CellStatus;
  reportId: number | null;
  sessionId: number;
  roomId: number;
}

export interface SubmissionGrid {
  date: string;
  rooms: number[];
  sessions: SessionNo[];
  /** keyed "room-session", e.g. "3-1" */
  cells: Record<string, GridCell>;
}

export async function getSubmissionGrid(db: Db, date: string): Promise<SubmissionGrid> {
  const d = await loadDomain(db);
  const sessionsOfDay = d.sessions.filter((s) => s.date === date);
  const needed = new Set(neededRoomSessions(d.rooms, d.students, d.timetable).map((n) => `${n.date}|${n.session}|${n.roomNumber}`));
  const assignments = await loadAssignments(db);
  const reports = sessionsOfDay.length
    ? await db
        .select({ id: examReports.id, sessionId: examReports.sessionId, roomId: examReports.roomId, status: examReports.status })
        .from(examReports)
        .where(and(inArray(examReports.sessionId, sessionsOfDay.map((s) => s.id)), reportStarted))
    : [];

  const cells: Record<string, GridCell> = {};
  for (const s of sessionsOfDay) {
    for (const r of d.rooms) {
      const a = assignments.find((x) => x.sessionId === s.id && x.roomId === r.id);
      const rep = reports.find((x) => x.sessionId === s.id && x.roomId === r.id);
      cells[`${r.number}-${s.number}`] = {
        needed: needed.has(`${date}|${s.number}|${r.number}`),
        supervisor: a?.supervisorName ?? null,
        status: rep ? rep.status : "not_started",
        reportId: rep?.id ?? null,
        sessionId: s.id,
        roomId: r.id,
      };
    }
  }
  return {
    date,
    rooms: d.rooms.map((r) => r.number),
    sessions: sessionsOfDay.map((s) => s.number),
    cells,
  };
}

export interface DashboardStats {
  needed: number;
  submitted: number;
  draft: number;
  notStarted: number;
  unassigned: number;
  attendancePct: number | null;
  present: number;
  absent: number;
  supervisorsOnDuty: number;
}

export async function getDashboardStats(db: Db, date: string): Promise<DashboardStats> {
  const grid = await getSubmissionGrid(db, date);
  const cells = Object.values(grid.cells).filter((c) => c.needed);
  const submittedIds = cells.filter((c) => c.status === "submitted" && c.reportId).map((c) => c.reportId!);
  let present = 0;
  let absent = 0;
  if (submittedIds.length) {
    const rows = await db.select({ status: attendance.status }).from(attendance).where(and(inArray(attendance.reportId, submittedIds)));
    present = rows.filter((r) => r.status === "present").length;
    absent = rows.filter((r) => r.status === "absent").length;
  }
  return {
    needed: cells.length,
    submitted: cells.filter((c) => c.status === "submitted").length,
    draft: cells.filter((c) => c.status === "draft").length,
    notStarted: cells.filter((c) => c.status === "not_started").length,
    unassigned: cells.filter((c) => !c.supervisor).length,
    attendancePct: present + absent ? Math.round((present / (present + absent)) * 100) : null,
    present,
    absent,
    supervisorsOnDuty: new Set(cells.map((c) => c.supervisor).filter(Boolean)).size,
  };
}

/** Report ids that are submitted for a day, ordered session → room (for the batch PDF). */
export async function submittedReportIdsForDay(db: Db, date: string): Promise<{ ids: number[]; missing: string[] }> {
  const g = await getSubmissionGrid(db, date);
  const ids: number[] = [];
  const missing: string[] = [];
  for (const s of g.sessions) {
    for (const r of g.rooms) {
      const c = g.cells[`${r}-${s}`];
      if (!c?.needed) continue;
      if (c.status === "submitted" && c.reportId) ids.push(c.reportId);
      else missing.push(`Ruang ${r} Sesi ${s}`);
    }
  }
  return { ids, missing };
}


