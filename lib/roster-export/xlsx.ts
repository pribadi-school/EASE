import ExcelJS from "exceljs";
import { dayLabel } from "@/lib/format";
import { NOT_ASSIGNED, dutiesByInvigilator, type Roster, type RosterDuty } from "./build";

const NAVY = "FF1F3A5F";
const TINT = "FFE8F3FC";
const PINK = "FFFDF3F3";
const BLUE = "FFF1F6FB";
const GREY = "FF5B6675";
const RED = "FFC62828";
const LINE = "FFC9D3DE";
const DATE_FMT = "ddd, d mmm yyyy"; // Mon, 7 Dec 2026

const thin = { style: "thin" as const, color: { argb: LINE } };
const box: Partial<ExcelJS.Borders> = {
  top: thin,
  left: thin,
  bottom: thin,
  right: thin,
};
const fill = (argb: string): ExcelJS.Fill => ({
  type: "pattern",
  pattern: "solid",
  fgColor: { argb },
});

/** A real Excel date (so it sorts and filters), shown as "Mon, 7 Dec 2026". */
const excelDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

function header(row: ExcelJS.Row) {
  row.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = fill(NAVY);
    c.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    c.border = box;
  });
  row.height = 22;
}

function titleRows(ws: ExcelJS.Worksheet, title: string, sub: string, span: number) {
  ws.mergeCells(1, 1, 1, span);
  ws.getCell(1, 1).value = title;
  ws.getCell(1, 1).font = { bold: true, size: 15, color: { argb: NAVY } };
  ws.mergeCells(2, 1, 2, span);
  ws.getCell(2, 1).value = sub;
  ws.getCell(2, 1).font = { italic: true, color: { argb: GREY } };
}

/** Sheet 1: one block per day, like the Duty roster page (rooms down, sessions across). */
function gridSheet(wb: ExcelJS.Workbook, roster: Roster, title: string, sub: string) {
  const ws = wb.addWorksheet("Roster by day", {
    views: [{ showGridLines: false }],
    pageSetup: {
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      paperSize: 9,
    },
  });
  const maxSessions = Math.max(1, ...roster.days.map((d) => d.sessions.length));
  ws.getColumn(1).width = 22;
  for (let i = 0; i < maxSessions; i++) ws.getColumn(i + 2).width = 34;
  titleRows(ws, title, sub, maxSessions + 1);

  let r = 4;
  for (const day of roster.days) {
    ws.mergeCells(r, 1, r, maxSessions + 1);
    const dc = ws.getCell(r, 1);
    dc.value = dayLabel(day.date);
    dc.font = { bold: true, size: 13, color: { argb: NAVY } };
    dc.fill = fill(TINT);
    ws.getRow(r).height = 22;
    r++;
    const h = ws.getRow(r);
    h.values = ["Room", ...day.sessions.map((s) => `Session ${s.number}\n${s.start}–${s.end}`)];
    header(h);
    h.height = 32;
    r++;
    for (const row of day.rows) {
      const x = ws.getRow(r);
      const first = x.getCell(1);
      first.value = {
        richText: [
          { text: row.label, font: { bold: true } },
          { text: `\n${row.group}`, font: { size: 9, color: { argb: GREY } } },
        ],
      };
      row.cells.forEach((c, i) => {
        const cell = x.getCell(i + 2);
        if (c.noExam) {
          cell.value = "No exam";
          cell.font = { italic: true, color: { argb: GREY } };
        } else if (!c.name) {
          cell.value = c.subjects
            ? {
                richText: [
                  {
                    text: NOT_ASSIGNED,
                    font: { bold: true, color: { argb: RED } },
                  },
                  {
                    text: `\n${c.subjects}`,
                    font: { size: 9, color: { argb: GREY } },
                  },
                ],
              }
            : NOT_ASSIGNED;
          if (!c.subjects) cell.font = { bold: true, color: { argb: RED } };
        } else {
          cell.value = {
            richText: [
              { text: c.name, font: { bold: true } },
              ...(c.subjects
                ? [
                    {
                      text: `\n${c.subjects}`,
                      font: { size: 9, color: { argb: GREY } },
                    },
                  ]
                : []),
            ],
          };
        }
      });
      for (let i = 1; i <= day.sessions.length + 1; i++) {
        const cell = x.getCell(i);
        cell.alignment = { vertical: "top", wrapText: true };
        cell.border = box;
        if (row.kind === "corridor") cell.fill = fill(row.group.startsWith("Female") ? PINK : BLUE);
      }
      x.height = row.kind === "corridor" ? 30 : 44;
      r++;
    }
    r++;
  }
}

type ListCol = "date" | "session" | "time" | "name" | "duty" | "room" | "subjects";
const LIST_COLUMNS: Record<ListCol, { header: string; width: number }> = {
  date: { header: "Date", width: 18 },
  session: { header: "Session", width: 10 },
  time: { header: "Time", width: 13 },
  name: { header: "Invigilator", width: 30 },
  duty: { header: "Duty", width: 10 },
  room: { header: "Room", width: 16 },
  subjects: { header: "Subjects", width: 60 },
};

/** Sheets 2 and 3: one duty per row, with a filter on every column. */
function listSheet(wb: ExcelJS.Workbook, name: string, title: string, sub: string, rows: RosterDuty[], groupByName: boolean) {
  const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 4 }], pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });
  // By invigilator: the name comes first; otherwise the date does.
  const cols: ListCol[] = groupByName ? ["name", "date", "session", "time", "duty", "room", "subjects"] : ["date", "session", "time", "name", "duty", "room", "subjects"];
  const at = (c: ListCol) => cols.indexOf(c) + 1;
  cols.forEach((c, i) => (ws.getColumn(i + 1).width = LIST_COLUMNS[c].width));
  titleRows(ws, title, sub, cols.length);
  const h = ws.getRow(4);
  h.values = cols.map((c) => LIST_COLUMNS[c].header);
  header(h);
  let r = 5;
  let prev: string | null = null;
  for (const d of rows) {
    const x = ws.getRow(r);
    const values: Record<ListCol, ExcelJS.CellValue> = {
      date: excelDate(d.date),
      session: `Session ${d.session}`,
      time: `${d.start}–${d.end}`,
      name: d.invigilator ?? NOT_ASSIGNED,
      duty: d.duty,
      room: d.duty === "Corridor" ? "Corridor" : d.place.replace(/^Room /, ""),
      subjects: d.subjects,
    };
    x.values = cols.map((c) => values[c]);
    x.getCell(at("date")).numFmt = DATE_FMT;
    x.getCell(at("session")).alignment = { horizontal: "center" };
    x.getCell(at("time")).alignment = { horizontal: "center" };
    x.getCell(at("name")).font = d.invigilator ? { bold: true } : { bold: true, color: { argb: RED } };
    x.getCell(at("subjects")).alignment = { wrapText: true, vertical: "top" };
    // A line between invigilators (sheet 3) or between days (sheet 2) makes the list easy to scan.
    const key = groupByName ? (d.invigilator ?? "") : d.date;
    for (let i = 1; i <= cols.length; i++) {
      const c = x.getCell(i);
      c.border = { ...box, ...(prev !== null && key !== prev ? { top: { style: "medium", color: { argb: NAVY } } } : {}) };
      if (d.duty === "Corridor") c.fill = fill(TINT);
    }
    prev = key;
    r++;
  }
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: Math.max(4, r - 1), column: cols.length } };
}

export async function buildRosterXlsx(roster: Roster, opts: { periodName: string; schoolName: string; academicYear: string }): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "EASE";
  wb.created = new Date();
  const title = `Invigilator duty roster · ${opts.periodName}`;
  const sub = `${opts.schoolName} · ${opts.academicYear}`;
  gridSheet(wb, roster, title, sub);
  listSheet(wb, "All duties", title, `${sub} · every duty by date and session`, roster.duties, false);
  const byName = dutiesByInvigilator(roster.duties).flatMap((x) => x.duties);
  const unassigned = roster.duties.filter((d) => !d.invigilator);
  listSheet(wb, "By invigilator", title, `${sub} · each invigilator's duties (A–Z)`, [...byName, ...unassigned], true);
  return Buffer.from(await wb.xlsx.writeBuffer());
}
