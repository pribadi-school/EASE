import { readFile } from "node:fs/promises";
import path from "node:path";
import Papa from "papaparse";
import { parseCleanCsv } from "@/lib/import/csv";
import { parseScheduleGrid } from "@/lib/import/schedule";
import type { ImportIssue, RoomRow, StudentRow, SupervisorRow, TimetableRow } from "@/lib/domain/types";

export const SEED_DIR = path.join(process.cwd(), "data", "seed", "source");

export interface SeedInput {
  period: { name: string; semester: number; academicYear: string; startDate: string; endDate: string };
  rooms: RoomRow[];
  students: StudentRow[];
  supervisors: SupervisorRow[];
  timetable: TimetableRow[];
}

/** Reads the real seed files (kept out of git) and runs them through the importers. */
export async function loadSeedSources(dir = SEED_DIR): Promise<SeedInput & { warnings: ImportIssue[]; errors: ImportIssue[] }> {
  const read = (f: string) => readFile(path.join(dir, f), "utf8");
  const rooms = parseCleanCsv("rooms", await read("rooms.csv"));
  const students = parseCleanCsv("students", await read("students.csv"));
  const supervisors = parseCleanCsv("supervisors", await read("supervisors.csv"));
  const grid = Papa.parse<string[]>(await read("schedule-grid.csv"), { skipEmptyLines: true }).data;
  const timetable = parseScheduleGrid(grid, 2026);
  const all = [rooms, students, supervisors, timetable];
  return {
    period: { name: "A-EASE 1", semester: 1, academicYear: "2026/2027", startDate: "2026-12-07", endDate: "2026-12-11" },
    rooms: rooms.data,
    students: students.data,
    supervisors: supervisors.data,
    timetable: timetable.data,
    warnings: all.flatMap((r) => r.warnings),
    errors: all.flatMap((r) => r.errors),
  };
}
