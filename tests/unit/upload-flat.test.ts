import { describe, expect, test } from "vitest";
import ExcelJS from "exceljs";
import { parseUpload } from "@/lib/import/upload";

async function xlsx(rows: (string | number)[][], extraFirstTab = false): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  if (extraFirstTab) wb.addWorksheet("Notes").addRow(["ignore me"]);
  const ws = wb.addWorksheet("Data");
  for (const r of rows) ws.addRow(r);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

describe("students and rooms from an .xlsx file", () => {
  test("students: header names are case-insensitive and NIS numbers stay text", async () => {
    const buf = await xlsx([
      ["Room", "NIS", "Names", "Class", "Email"],
      [2, 990507001, "Test Student", "9A", "TEST@pribadidepok.sch.id"],
      [3, 990510002, "Other Student", "12B", ""],
    ]);
    const res = await parseUpload("students-csv", buf, "students.xlsx", 2026);
    expect(res.errors).toEqual([]);
    expect(res.parsed).toMatchObject({
      kind: "students-csv",
      students: [
        { nis: "990507001", name: "Test Student", className: "9A", grade: 9, roomNumber: 2, email: "test@pribadidepok.sch.id" },
        { nis: "990510002", name: "Other Student", className: "12B", grade: 12, level: "SMA", roomNumber: 3, email: null },
      ],
    });
  });

  test("rooms: a 'Homeroom Class' header works", async () => {
    const buf = await xlsx([
      ["Number", "Capacity", "Homeroom Class", "Gender"],
      [1, 22, "7A", "PUTRI"],
      [6, 18, "9B", "putra"],
    ]);
    const res = await parseUpload("rooms-csv", buf, "rooms.xlsx", 2026);
    expect(res.errors).toEqual([]);
    expect(res.parsed).toMatchObject({ rooms: [{ number: 1, capacity: 22, homeroomClass: "7A", gender: "PUTRI" }, { number: 6, capacity: 18, homeroomClass: "9B", gender: "PUTRA" }] });
  });

  test("the first tab is used when no tab name matches", async () => {
    const buf = await xlsx([["room", "nis", "name", "class"], [1, "1", "A", "7A"]]);
    expect((await parseUpload("students-csv", buf, "x.xlsx", 2026)).errors).toEqual([]);
  });

  test("a plain CSV still works", async () => {
    const res = await parseUpload("rooms-csv", Buffer.from("number,capacity,homeroom,gender\n1,22,7A,PUTRI\n"), "rooms.csv", 2026);
    expect(res.errors).toEqual([]);
  });

  test("a file missing a column says which one", async () => {
    const buf = await xlsx([["room", "nis", "name"], [1, "1", "A"]]);
    expect((await parseUpload("students-csv", buf, "x.xlsx", 2026)).errors[0]).toMatchObject({ code: "MISSING_COLUMN", message: expect.stringContaining("class") });
  });
});
