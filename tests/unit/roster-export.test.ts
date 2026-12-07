import ExcelJS from "exceljs";
import { describe, expect, test } from "vitest";
import { buildRoster, dutiesByInvigilator, fileSafe, type RosterInput } from "@/lib/roster-export/build";
import { buildRosterXlsx } from "@/lib/roster-export/xlsx";
import { rooms, students, supervisors, timetable } from "../fixtures/small";

const input: RosterInput = {
  rooms: rooms.map((r, i) => ({ ...r, id: i + 1 })), // room numbers 1–3 get ids 1–3
  students,
  timetable,
  sessions: [
    { id: 1, date: "2026-12-07", number: 1, defaultStart: "08:00", defaultEnd: "10:00" },
    { id: 2, date: "2026-12-07", number: 2, defaultStart: "10:30", defaultEnd: "12:00" },
    { id: 3, date: "2026-12-08", number: 1, defaultStart: "08:00", defaultEnd: "10:00" },
    { id: 4, date: "2026-12-08", number: 2, defaultStart: "10:30", defaultEnd: "12:00" },
  ],
  supervisors,
  assignments: [
    { sessionId: 1, roomId: 1, supervisorName: "Fb" },
    { sessionId: 1, roomId: 3, supervisorName: "Ma" },
    { sessionId: 3, roomId: 2, supervisorName: "Fa" },
  ],
  corridor: [
    { sessionId: 1, gender: "F", supervisorName: "Fc" },
    { sessionId: 1, gender: "M", supervisorName: "Mb" },
  ],
};

describe("duty roster export", () => {
  const roster = buildRoster(input);

  test("one grid per day: corridor rows first, then only rooms with an exam that day", () => {
    expect(roster.days.map((d) => d.date)).toEqual(["2026-12-07", "2026-12-08"]);
    expect(roster.days[0].rows.map((r) => r.label)).toEqual(["Corridor", "Corridor", "Room 1 – 7A", "Room 2 – 11A", "Room 3 – 7B"]);
    // Only grade 11 sits on 8 December, so room 3 (grade 7) has nothing that day.
    expect(roster.days[1].rows.map((r) => r.label)).toEqual(["Corridor", "Corridor", "Room 1 – 7A", "Room 2 – 11A"]);
  });

  test("cells show the invigilator, 'not assigned' and 'no exam' apart", () => {
    const room3 = roster.days[0].rows.find((r) => r.label === "Room 3 – 7B")!;
    expect(room3.cells[0]).toMatchObject({ noExam: false, name: "Ma", subjects: "Grade 7: Science" });
    expect(room3.cells[1]).toMatchObject({ noExam: true, name: null });
    const room2 = roster.days[0].rows.find((r) => r.label === "Room 2 – 11A")!;
    expect(room2.cells[0]).toMatchObject({ noExam: false, name: null });
    expect(roster.days[0].rows[0].cells[0].name).toBe("Fc");
  });

  test("every duty is listed once, by date and session", () => {
    // 7 Dec: S1 2 corridor + 3 rooms, S2 2 + 2; 8 Dec: S1 2 + 2, S2 2 + 2.
    expect(roster.duties).toHaveLength(17);
    expect(roster.duties[0]).toMatchObject({ date: "2026-12-07", session: 1, duty: "Corridor", invigilator: "Fc", gender: "F" });
    const people = dutiesByInvigilator(roster.duties);
    expect(people.map((p) => p.name)).toEqual(["Fa", "Fb", "Fc", "Ma", "Mb"]);
    expect(people.find((p) => p.name === "Fa")!.duties[0]).toMatchObject({ date: "2026-12-08", place: "Room 2 – 11A" });
  });

  test("the Excel file has real dates, a session column and the names", async () => {
    const buf = await buildRosterXlsx(roster, { periodName: "EASE 1", schoolName: "Test School", academicYear: "2026/2027" });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Roster by day", "All duties", "By invigilator"]);
    const list = wb.getWorksheet("All duties")!;
    expect(list.getRow(4).values).toEqual([undefined, "Date", "Session", "Time", "Invigilator", "Duty", "Room", "Subjects"]);
    const first = list.getRow(5);
    expect(first.getCell(1).value).toBeInstanceOf(Date);
    expect((first.getCell(1).value as Date).toISOString().slice(0, 10)).toBe("2026-12-07");
    expect(first.getCell(1).numFmt).toBe("ddd, d mmm yyyy");
    expect(first.getCell(2).value).toBe("Session 1");
    expect(first.getCell(4).value).toBe("Fc");
    const byName = wb.getWorksheet("By invigilator")!;
    expect(byName.getRow(4).getCell(1).value).toBe("Invigilator");
    expect(byName.getRow(5).getCell(1).value).toBe("Fa");
    expect(byName.getRow(5).getCell(2).value).toBeInstanceOf(Date);
  });

  test("file names are safe", () => {
    expect(fileSafe("A-EASE 1")).toBe("A_EASE_1");
    expect(fileSafe("  ")).toBe("EASE");
  });
});
