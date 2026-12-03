import { describe, expect, test } from "vitest";
import { parseScheduleGrid } from "@/lib/import/schedule";
import { parseSupervisors } from "@/lib/import/supervisors";
import { parseCleanCsv } from "@/lib/import/csv";
import { realScheduleGrid } from "../fixtures/schedule-grid";

describe("parseScheduleGrid on the real schedule", () => {
  const res = parseScheduleGrid(realScheduleGrid, 2026);

  test("produces 55 entries with no errors or warnings", () => {
    expect(res.errors).toEqual([]);
    expect(res.warnings).toEqual([]);
    expect(res.data).toHaveLength(55);
  });

  test("Friday grade 9 Pendidikan Pancasila is session 2 from 10:00", () => {
    expect(res.data).toContainEqual({ date: "2026-12-11", session: 2, grade: 9, subject: "Pendidikan Pancasila", start: "10:00", end: "12:00" });
  });

  test("Thursday SMP Arabic runs to 12:30", () => {
    expect(res.data).toContainEqual({ date: "2026-12-10", session: 2, grade: 7, subject: "Arabic", start: "10:30", end: "12:30" });
  });

  test("Mathematic is renamed and grade 7 has nothing on Wednesday session 2", () => {
    expect(res.data.some((e) => e.subject === "Mathematic")).toBe(false);
    expect(res.data.filter((e) => e.subject === "Mathematics")).toHaveLength(6);
    expect(res.data.some((e) => e.date === "2026-12-09" && e.session === 2 && e.grade === 7)).toBe(false);
  });

  test("Arabic in an SMA column is flagged", () => {
    const grid = [realScheduleGrid[0], ["Thursday, 10 December", "10.30 - 12.00", "", "", "", "Arabic"]];
    expect(parseScheduleGrid(grid, 2026).warnings.map((w) => w.code)).toEqual(["SUBJECT_LEVEL"]);
  });

  test("an unreadable time is an error naming the row", () => {
    const grid = [realScheduleGrid[0], ["Monday, 7 December", "8 to 10", "English"]];
    const out = parseScheduleGrid(grid, 2026);
    expect(out.errors[0]).toMatchObject({ code: "BAD_TIME", row: 2 });
  });
});

describe("parseSupervisors", () => {
  test("keeps valid rows and reports a bad gender", () => {
    const res = parseSupervisors([
      ["Nama Pengawas", "Gender"],
      ["A", "F"],
      ["B", "X"],
      ["", ""],
    ]);
    expect(res.data).toEqual([{ name: "A", gender: "F" }]);
    expect(res.errors.map((e) => e.code)).toEqual(["BAD_GENDER"]);
  });
  test("reads the new 'Invigilator name' heading too", () => {
    const res = parseSupervisors([
      ["Invigilator name", "Gender"],
      ["C", "M"],
    ]);
    expect(res.errors).toEqual([]);
    expect(res.data).toEqual([{ name: "C", gender: "M" }]);
  });
});

describe("parseCleanCsv", () => {
  test("students CSV", () => {
    const res = parseCleanCsv("students", "room,nis,name,class,email\n2,990507001,Test Student,9A,\n");
    expect(res.errors).toEqual([]);
    expect(res.data).toEqual([
      { nis: "990507001", name: "Test Student", className: "9A", grade: 9, level: "SMP", roomNumber: 2, email: null },
    ]);
  });

  test("schedule CSV normalises subjects", () => {
    const res = parseCleanCsv("schedule", "date,session,grade,subject,start,end\n2026-12-08,1,10,Mathematic,08:00,10:00\n");
    expect(res.data).toEqual([{ date: "2026-12-08", session: 1, grade: 10, subject: "Mathematics", start: "08:00", end: "10:00" }]);
  });

  test("missing column is an error", () => {
    const res = parseCleanCsv("rooms", "number,capacity\n1,22\n");
    expect(res.errors[0].code).toBe("MISSING_COLUMN");
  });
});

describe("parseCleanCsv students duplicates", () => {
  test("the same NIS or email twice in one file is an error", () => {
    const res = parseCleanCsv("students", "room,nis,name,class,email\n1,1,A,7A,a@x.id\n1,1,B,7A,b@x.id\n1,2,C,7A,A@x.id\n");
    expect(res.errors.map((e) => e.code)).toEqual(["DUPLICATE_NIS", "DUPLICATE_EMAIL"]);
  });
});
