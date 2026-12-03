import { describe, expect, test } from "vitest";
import { parseStudentWorkbook } from "@/lib/import/students";
import { makeDuplicateNisWorkbook, makeStudentWorkbook } from "../fixtures/workbook";

describe("parseStudentWorkbook", () => {
  test("reads room tabs only, using the homeroom from inside the sheet", async () => {
    const res = await parseStudentWorkbook(await makeStudentWorkbook());
    expect(res.errors).toEqual([]);
    expect(res.data.rooms).toEqual([
      { number: 1, capacity: 22, homeroomClass: "7A", gender: "PUTRI" },
      { number: 3, capacity: 22, homeroomClass: "12A", gender: "PUTRI" },
    ]);
    expect(res.warnings.map((w) => w.code)).toEqual(["HOMEROOM_MISMATCH"]);
  });

  test("reads students with NIS as text, trimmed names, class and grade from CLASS", async () => {
    const res = await parseStudentWorkbook(await makeStudentWorkbook());
    expect(res.data.students).toHaveLength(4);
    expect(res.data.students[2]).toEqual({
      nis: "990507004",
      name: "Test Student Three",
      className: "9A",
      grade: 9,
      level: "SMP",
      roomNumber: 3,
    });
    expect(res.data.students[3]).toMatchObject({ nis: "990510006", grade: 12, level: "SMA" });
  });

  test("ignores a stray cell above the table", async () => {
    const res = await parseStudentWorkbook(await makeStudentWorkbook());
    expect(res.data.students.filter((s) => s.roomNumber === 3)).toHaveLength(2);
  });

  test("the same NIS in two rooms is an error", async () => {
    const res = await parseStudentWorkbook(await makeDuplicateNisWorkbook());
    expect(res.errors.map((e) => e.code)).toContain("DUPLICATE_NIS");
  });
});
