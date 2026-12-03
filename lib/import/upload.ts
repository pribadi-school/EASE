import ExcelJS from "exceljs";
import Papa from "papaparse";
import type { ImportIssue, RoomRow, StudentRow, SupervisorRow, TimetableRow } from "@/lib/domain/types";
import type { EmailRow } from "@/lib/domain/email-match";
import { sheetRows } from "./cells";
import { parseCleanCsv } from "./csv";
import { parseStudentEmails } from "./emails";
import { parseScheduleGrid } from "./schedule";
import { parseStudentWorkbook } from "./students";
import { parseSupervisors } from "./supervisors";

export type UploadKind = "students-workbook" | "students-csv" | "student-emails" | "rooms-csv" | "supervisors" | "schedule";

export type Parsed =
  | { kind: "students-workbook"; rooms: RoomRow[]; students: StudentRow[] }
  | { kind: "students-csv"; students: StudentRow[] }
  | { kind: "student-emails"; rows: EmailRow[] }
  | { kind: "rooms-csv"; rooms: RoomRow[] }
  | { kind: "supervisors"; supervisors: SupervisorRow[] }
  | { kind: "schedule"; timetable: TimetableRow[] };

export interface ParsedUpload {
  parsed: Parsed;
  warnings: ImportIssue[];
  errors: ImportIssue[];
}

const isXlsx = (name: string) => /\.xlsx$/i.test(name);

async function firstSheetRows(buf: Buffer, preferred: RegExp): Promise<string[][]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const ws = wb.worksheets.find((w) => preferred.test(w.name)) ?? wb.worksheets[0];
  return ws ? sheetRows(ws) : [];
}

const csvRows = (text: string) => Papa.parse<string[]>(text.replace(/^﻿/, ""), { skipEmptyLines: true }).data;

/** Parses an uploaded file of the given kind; never writes anything. */
export async function parseUpload(kind: UploadKind, buf: Buffer, filename: string, year: number): Promise<ParsedUpload> {
  /** The file as CSV text: an .xlsx contributes the tab that matches `preferred`, else its first tab. */
  const flatText = async (preferred: RegExp) => (isXlsx(filename) ? Papa.unparse(await firstSheetRows(buf, preferred)) : buf.toString("utf8"));
  switch (kind) {
    case "students-workbook": {
      if (!isXlsx(filename)) return { parsed: { kind, rooms: [], students: [] }, warnings: [], errors: [{ code: "WRONG_FILE", message: "Upload the .xlsx workbook with one tab per room." }] };
      const r = await parseStudentWorkbook(buf);
      return { parsed: { kind, ...r.data }, warnings: r.warnings, errors: r.errors };
    }
    case "students-csv": {
      const r = parseCleanCsv("students", await flatText(/student|siswa|peserta/i));
      return { parsed: { kind, students: r.data }, warnings: r.warnings, errors: r.errors };
    }
    case "student-emails": {
      const r = await parseStudentEmails(buf, filename);
      return { parsed: { kind, rows: r.data }, warnings: r.warnings, errors: r.errors };
    }
    case "rooms-csv": {
      const r = parseCleanCsv("rooms", await flatText(/room|ruang/i));
      return { parsed: { kind, rooms: r.data }, warnings: r.warnings, errors: r.errors };
    }
    case "supervisors": {
      const rows = isXlsx(filename) ? await firstSheetRows(buf, /invigilator|supervisor|teacher|pengawas/i) : csvRows(buf.toString("utf8"));
      const r = parseSupervisors(rows);
      return { parsed: { kind, supervisors: r.data }, warnings: r.warnings, errors: r.errors };
    }
    case "schedule": {
      const rows = isXlsx(filename) ? await firstSheetRows(buf, /schedule|jadwal/i) : csvRows(buf.toString("utf8"));
      const header = (rows[0] ?? []).map((c) => c.trim().toLowerCase());
      if (header.includes("date") && header.includes("subject")) {
        const r = parseCleanCsv("schedule", Papa.unparse(rows));
        return { parsed: { kind, timetable: r.data }, warnings: r.warnings, errors: r.errors };
      }
      const r = parseScheduleGrid(rows, year);
      return { parsed: { kind, timetable: r.data }, warnings: r.warnings, errors: r.errors };
    }
  }
}
