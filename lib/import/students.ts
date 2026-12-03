import ExcelJS from "exceljs";
import { levelOfGrade } from "@/lib/domain/subjects";
import type { ImportIssue, ImportResult, RoomGender, RoomRow, StudentRow } from "@/lib/domain/types";
import { sheetRows, squash } from "./cells";

const ROOM_TAB = /^(\d+)-(\d+)-(\S+) (PUTRI|PUTRA)$/i;
const HOMEROOM_CELL = /^(\d+)\/(\w+)$/;

/**
 * Parses the original student workbook: one tab per room named like
 * "1-22-7A PUTRI", a "1/7A" header cell, then a NO./NIS/NAMES/CLASS table.
 */
export async function parseStudentWorkbook(buf: ArrayBuffer | Buffer): Promise<ImportResult<{ rooms: RoomRow[]; students: StudentRow[] }>> {
  const wb = new ExcelJS.Workbook();
  // exceljs accepts Buffer or ArrayBuffer at runtime; its types only list Buffer.
  await wb.xlsx.load(buf as unknown as ArrayBuffer);

  const rooms: RoomRow[] = [];
  const students: StudentRow[] = [];
  const warnings: ImportIssue[] = [];
  const errors: ImportIssue[] = [];
  const seen = new Map<string, string>();

  for (const ws of wb.worksheets) {
    const m = ws.name.trim().match(ROOM_TAB);
    if (!m) continue;
    const sheet = ws.name;
    const number = Number(m[1]);
    const capacity = Number(m[2]);
    const tabHomeroom = m[3].toUpperCase();
    const gender = m[4].toUpperCase() as RoomGender;
    const rows = sheetRows(ws);

    const headerIdx = rows.findIndex((r) => {
      const u = r.map((c) => c.toUpperCase());
      return u.includes("NO.") && u.includes("NIS") && u.includes("NAMES") && u.includes("CLASS");
    });
    if (headerIdx < 0) {
      errors.push({ code: "NO_TABLE", message: `Couldn't find the NO. / NIS / NAMES / CLASS header.`, sheet });
      continue;
    }

    let homeroom = tabHomeroom;
    for (const r of rows.slice(0, headerIdx)) {
      const hit = r.map((c) => c.match(HOMEROOM_CELL)).find(Boolean);
      if (hit) {
        homeroom = hit[2].toUpperCase();
        break;
      }
    }
    if (homeroom !== tabHomeroom) {
      warnings.push({
        code: "HOMEROOM_MISMATCH",
        message: `Tab name says homeroom ${tabHomeroom} but the sheet header says ${homeroom}. Using ${homeroom}.`,
        sheet,
      });
    }
    rooms.push({ number, capacity, homeroomClass: homeroom, gender });

    const header = rows[headerIdx].map((c) => c.toUpperCase());
    const col = { nis: header.indexOf("NIS"), name: header.indexOf("NAMES"), cls: header.indexOf("CLASS") };

    for (let i = headerIdx + 1; i < rows.length; i++) {
      const r = rows[i];
      const nis = (r[col.nis] ?? "").replace(/\s/g, "");
      if (!nis) break;
      const name = squash(r[col.name] ?? "");
      const className = (r[col.cls] ?? "").replace(/\s/g, "").toUpperCase();
      const gm = className.match(/^(\d{1,2})[A-Z]$/);
      const row = i + 1;
      if (!gm || !name) {
        errors.push({ code: "BAD_ROW", message: `Row ${row} needs a name and a class like 9A.`, sheet, row });
        continue;
      }
      const grade = Number(gm[1]);
      if (grade < 7 || grade > 12) {
        errors.push({ code: "BAD_GRADE", message: `Class ${className} isn't between grade 7 and 12.`, sheet, row });
        continue;
      }
      const prev = seen.get(nis);
      if (prev) {
        errors.push({ code: "DUPLICATE_NIS", message: `NIS ${nis} appears in both ${prev} and ${sheet}.`, sheet, row });
        continue;
      }
      seen.set(nis, sheet);
      students.push({ nis, name, className, grade, level: levelOfGrade(grade), roomNumber: number });
    }
  }

  if (rooms.length === 0) {
    errors.push({ code: "NO_ROOM_TABS", message: 'No room tabs found. Tabs should be named like "1-22-7A PUTRI".' });
  }
  rooms.sort((a, b) => a.number - b.number);
  return { data: { rooms, students }, warnings, errors };
}
