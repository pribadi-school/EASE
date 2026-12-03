import ExcelJS from "exceljs";
import { addDays, isoDate } from "@/lib/domain/dates";
import type { UploadKind } from "./upload";

/**
 * Blank-but-filled-in example files for each kind of import. The officer can
 * share one with whoever prepares the data for the next exam. Every template
 * is checked in tests by importing it back, so it always matches the importer.
 */

export const TEMPLATE_KINDS = ["students-workbook", "students-csv", "student-emails", "rooms-csv", "supervisors", "schedule"] as const satisfies readonly UploadKind[];

const FILENAMES: Record<UploadKind, string> = {
  "students-workbook": "EASE_template_students_by_room.xlsx",
  "students-csv": "EASE_template_students_list.xlsx",
  "student-emails": "EASE_template_student_emails.xlsx",
  "rooms-csv": "EASE_template_rooms.xlsx",
  supervisors: "EASE_template_invigilators.xlsx",
  schedule: "EASE_template_schedule.xlsx",
};

export const templateFilename = (kind: UploadKind) => FILENAMES[kind];

const NAVY = "FF1F3A5F";
const TINT = "FFE8F3FC";
const GREY = "FF5B6675";

function styleHeader(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  row.alignment = { vertical: "middle" };
  row.height = 22;
}

function widths(ws: ExcelJS.Worksheet, w: number[]) {
  w.forEach((width, i) => (ws.getColumn(i + 1).width = width));
}

/** A "Read me" tab: what the file is for, how to fill it in, what each column means. */
function readMe(wb: ExcelJS.Workbook, title: string, steps: string[], columns: [string, string][]) {
  const ws = wb.addWorksheet("Read me");
  widths(ws, [28, 90]);
  ws.getCell("A1").value = title;
  ws.getCell("A1").font = { bold: true, size: 15, color: { argb: NAVY } };
  ws.getCell("A2").value = "Template for the EASE exam app. Keep the first row (the header) exactly as it is.";
  ws.getCell("A2").font = { italic: true, color: { argb: GREY } };
  let r = 4;
  ws.getCell(`A${r}`).value = "How to use it";
  ws.getCell(`A${r}`).font = { bold: true, color: { argb: NAVY } };
  steps.forEach((t, i) => {
    r++;
    ws.getCell(`A${r}`).value = `${i + 1}.`;
    ws.getCell(`A${r}`).alignment = { horizontal: "right", vertical: "top" };
    ws.getCell(`B${r}`).value = t;
    ws.getCell(`B${r}`).alignment = { wrapText: true, vertical: "top" };
  });
  r += 2;
  ws.getCell(`A${r}`).value = "Columns";
  ws.getCell(`A${r}`).font = { bold: true, color: { argb: NAVY } };
  for (const [name, meaning] of columns) {
    r++;
    ws.getCell(`A${r}`).value = name;
    ws.getCell(`A${r}`).font = { bold: true };
    ws.getCell(`A${r}`).alignment = { vertical: "top" };
    ws.getCell(`B${r}`).value = meaning;
    ws.getCell(`B${r}`).alignment = { wrapText: true, vertical: "top" };
    ws.getCell(`A${r}`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: TINT } };
  }
  r += 2;
  ws.getCell(`A${r}`).value = "The people and dates in the example rows are made up. Delete them before you import.";
  ws.getCell(`A${r}`).font = { bold: true, color: { argb: "FFC62828" } };
}

/** A dropdown of allowed values for a column, rows 2 to 200. */
function dropdown(ws: ExcelJS.Worksheet, col: string, values: string[], label: string) {
  for (let i = 2; i <= 200; i++) {
    ws.getCell(`${col}${i}`).dataValidation = { type: "list", allowBlank: true, formulae: [`"${values.join(",")}"`], showErrorMessage: true, errorTitle: label, error: `Choose ${values.join(" or ")}.` };
  }
}

const text = (ws: ExcelJS.Worksheet, col: string, rows: number) => {
  for (let i = 2; i <= rows; i++) ws.getCell(`${col}${i}`).numFmt = "@";
};

async function toBuffer(wb: ExcelJS.Workbook): Promise<Buffer> {
  return Buffer.from(await wb.xlsx.writeBuffer());
}

function studentsByRoom(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  const rooms: { tab: string; homeroom: string; students: [string, string, string][] }[] = [
    {
      tab: "1-22-7A PUTRI",
      homeroom: "1/7A",
      students: [
        ["990000001", "Example Student One", "7A"],
        ["990000002", "Example Student Two", "7A"],
        ["990000003", "Example Student Three", "8A"],
      ],
    },
    {
      tab: "6-18-9B PUTRA",
      homeroom: "6/9B",
      students: [
        ["990000004", "Example Student Four", "9B"],
        ["990000005", "Example Student Five", "10B"],
        ["990000006", "Example Student Six", "11B"],
      ],
    },
  ];
  for (const room of rooms) {
    const ws = wb.addWorksheet(room.tab);
    widths(ws, [7, 16, 36, 9]);
    ws.getCell("A1").value = "STUDENTS LIST FINAL EXAM";
    ws.getCell("A2").value = "1st SEMESTER ACADEMIC YEAR 2026/2027";
    ws.getCell("A3").value = "PRIBADI BILINGUAL BOARDING SCHOOL";
    ws.getCell("A1").font = { bold: true, size: 13 };
    ws.getCell("D4").value = room.homeroom;
    ws.getCell("D4").font = { bold: true };
    const header = ws.getRow(5);
    header.values = ["NO.", "NIS", "NAMES", "CLASS"];
    styleHeader(header);
    room.students.forEach(([nis, name, cls], i) => {
      const row = ws.getRow(6 + i);
      row.values = [i + 1, nis, name, cls];
      row.getCell(2).numFmt = "@";
    });
  }
  readMe(
    wb,
    "Students by room (one tab per room)",
    [
      "Make one tab per exam room. Name the tab like 1-22-7A PUTRI: room number, capacity, homeroom class, then PUTRI (girls) or PUTRA (boys), separated by dashes and one space.",
      "In cell D4 of each tab write the room number and homeroom, like 1/7A. If it differs from the tab name, D4 wins and the app shows a warning.",
      "From row 6 down, list each student of that room: NO., NIS, NAMES and CLASS (for example 9A). A room can mix several classes.",
      "Leave no empty row inside the list: the list ends at the first row without an NIS.",
      "Delete the example tabs and rows, upload the file under Admin → Import → Student workbook, and check the preview.",
    ],
    [
      ["Tab name", "Room number - capacity - homeroom class, then PUTRI or PUTRA. Example: 3-22-12A PUTRI."],
      ["NIS", "The student's unique number. Keep it as text; it must be different for every student."],
      ["NAMES", "Full name."],
      ["CLASS", "Grade number and letter, 7A to 12B. Grades 7–9 are SMP, 10–12 are SMA."],
    ],
  );
  return wb;
}

function studentsList(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Students");
  widths(ws, [8, 16, 36, 9, 34]);
  styleHeader(ws.addRow(["room", "nis", "name", "class", "email"]));
  ws.addRow([1, "990000001", "Example Student One", "7A", "example.one@pribadidepok.sch.id"]);
  ws.addRow([1, "990000002", "Example Student Two", "8A", ""]);
  ws.addRow([6, "990000003", "Example Student Three", "10B", ""]);
  text(ws, "B", 4);
  ws.views = [{ state: "frozen", ySplit: 1 }];
  readMe(
    wb,
    "Students list (one sheet)",
    [
      "Use the Students tab: one row per student, under the header row.",
      "Fill the email column when you know it. It is what lets a student sign in with their school Google account.",
      "Upload it under Admin → Import → Students list. Students are added or updated by NIS; nobody is removed.",
      "The rooms must already exist (import the Rooms file first).",
    ],
    [
      ["room", "The room number the student sits in all week."],
      ["nis", "The student's unique number, kept as text."],
      ["name", "Full name."],
      ["class", "Grade number and letter, for example 9A."],
      ["email", "School email address (optional)."],
    ],
  );
  return wb;
}

function studentEmails(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  const classes: [string, [string, string][]][] = [
    [
      "7A",
      [
        ["Example Student One", "example.one@pribadidepok.sch.id"],
        ["Example Student Two", "example.two@pribadidepok.sch.id"],
      ],
    ],
    ["10B", [["Example Student Three", "example.three@pribadidepok.sch.id"]]],
  ];
  for (const [tab, rows] of classes) {
    const ws = wb.addWorksheet(tab);
    widths(ws, [36, 40]);
    styleHeader(ws.addRow(["name", "email"]));
    for (const r of rows) ws.addRow(r);
    ws.views = [{ state: "frozen", ySplit: 1 }];
  }
  readMe(
    wb,
    "Student emails (one tab per class)",
    [
      "Easiest: you don't need this template. In admin.google.com → Directory → Users, filter to the students, press Download users, choose CSV, and upload that file as it is. Teachers and suspended accounts in it are skipped.",
      "Or make one tab per class, named like 7A or 10B, with each student's name and school email. A single tab with the columns name, class and email works too.",
      "Names are matched to the student list, ignoring capitals, accents and punctuation. Write each name as it appears under Admin → Participants; the preview lists every name it couldn't match.",
      "Upload it under Admin → Import → Student emails. Only emails change; rooms, NIS and classes stay as they are. You can import again after fixing a few names.",
      "The file contains student names and emails: delete it after the import and don't share it.",
    ],
    [
      ["Tab name", "The class, for example 7A. Grades 7–12."],
      ["name", "The student's full name, as in the student list."],
      ["email", "The student's school Google account, ending in @pribadidepok.sch.id."],
    ],
  );
  return wb;
}

function roomsList(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Rooms");
  widths(ws, [10, 11, 12, 10]);
  styleHeader(ws.addRow(["number", "capacity", "homeroom", "gender"]));
  ws.addRow([1, 22, "7A", "PUTRI"]);
  ws.addRow([2, 20, "11A", "PUTRI"]);
  ws.addRow([6, 18, "9B", "PUTRA"]);
  dropdown(ws, "D", ["PUTRI", "PUTRA"], "Gender");
  ws.views = [{ state: "frozen", ySplit: 1 }];
  readMe(
    wb,
    "Exam rooms (one sheet)",
    [
      "Use the Rooms tab: one row per exam room.",
      "Girls' rooms are PUTRI and boys' rooms are PUTRA. Female invigilators are only placed in PUTRI rooms and male invigilators in PUTRA rooms.",
      "Upload it under Admin → Import → Rooms.",
    ],
    [
      ["number", "Room number (1, 2, 3 …)."],
      ["capacity", "How many students the room holds."],
      ["homeroom", "The homeroom class that normally uses it, for example 7A. Invigilators see it as “Room 1 – 7A”."],
      ["gender", "PUTRI or PUTRA."],
    ],
  );
  return wb;
}

function supervisorsList(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Invigilators");
  widths(ws, [34, 10]);
  styleHeader(ws.addRow(["Invigilator name", "Gender"]));
  ws.addRow(["Example Teacher One", "F"]);
  ws.addRow(["Example Teacher Two", "M"]);
  dropdown(ws, "B", ["F", "M"], "Gender");
  ws.views = [{ state: "frozen", ySplit: 1 }];
  readMe(
    wb,
    "Invigilators (one sheet)",
    [
      "Use the Invigilators tab: one row per teacher who can invigilate.",
      "Gender decides which rooms they can be given: F for girls' rooms (PUTRI), M for boys' rooms (PUTRA).",
      "Upload it under Admin → Import → Invigilators.",
    ],
    [
      ["Invigilator name", "The invigilator's full name, as it should appear in the name list at sign-in. (The older heading “Nama Pengawas” also works.)"],
      ["Gender", "F or M."],
    ],
  );
  return wb;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "2027-01-04" → "Monday, 4 January" (the label style of the original schedule). */
function dayHeading(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${d} ${MONTHS[m - 1]}`;
}

function nextMonday(from: Date): string {
  const iso = from.toISOString().slice(0, 10);
  const dow = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return addDays(iso, ((8 - dow) % 7) || 7);
}

function schedule(firstDay: string): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Schedule");
  widths(ws, [24, 16, 20, 20, 20, 20, 20, 20]);
  styleHeader(ws.addRow(["Day/Date", "Time", "Grade 7", "Grade 8", "Grade 9", "Grade 10", "Grade 11", "Grade 12"]));
  const days: [string, string][] = [
    ["English", "Religion"],
    ["Mathematics", "Bahasa Indonesia"],
    ["Biology", "IPS"],
    ["Physics", "Chemistry"],
    ["Pendidikan Pancasila", "Science"],
  ];
  days.forEach(([s1, s2], i) => {
    const date = addDays(firstDay, i);
    ws.addRow([dayHeading(date), "08.00 - 10.00", "", "", "", s1, s1, s1]); // SMA, session 1
    ws.addRow(["", "08.00 - 09.30", s1, s1, s1]); // SMP, session 1
    ws.addRow(["", "10.30 - 12.00", s2, s2, s2, s2, s2, s2]);
  });
  ws.views = [{ state: "frozen", ySplit: 1 }];
  readMe(
    wb,
    "Exam schedule (grid)",
    [
      "Use the Schedule tab. Each row is one time block of one day; each Grade column holds the subject that grade sits in that block.",
      "Write the day only on the first row of that day, like Monday, 7 December. The year comes from the exam dates in Settings.",
      "Write the time as 08.00 - 10.00. SMP and SMA can have different times on the same day: use one row per time block.",
      "Leave a grade's cell empty when it has no exam in that block.",
      "Spell each subject the same way every time. The app creates a subject for every new name. Use Arabic for grades 7–9 and Arabic/Turkish for grades 10–12.",
      "Upload it under Admin → Import → Exam schedule (or in Settings). It replaces the whole timetable, and exam days no longer used are removed.",
      "Instead of this grid you can also use a simple list with the columns date (2027-01-04), session (1–3), grade, subject, start (08:00) and end (10:00).",
    ],
    [
      ["Day/Date", "Weekday and date, only on the first row of each day."],
      ["Time", "Start and end, like 08.00 - 10.00."],
      ["Grade 7 … Grade 12", "The subject for that grade in that time block, or empty."],
    ],
  );
  return wb;
}

/** Builds the template workbook for one kind of import. `firstDay` (YYYY-MM-DD) sets the dates in the schedule example. */
export async function buildTemplate(kind: UploadKind, opts: { firstDay?: string } = {}): Promise<Buffer> {
  switch (kind) {
    case "students-workbook":
      return toBuffer(studentsByRoom());
    case "students-csv":
      return toBuffer(studentsList());
    case "student-emails":
      return toBuffer(studentEmails());
    case "rooms-csv":
      return toBuffer(roomsList());
    case "supervisors":
      return toBuffer(supervisorsList());
    case "schedule":
      return toBuffer(schedule(opts.firstDay && isoDate(opts.firstDay) ? opts.firstDay : nextMonday(new Date())));
  }
}
