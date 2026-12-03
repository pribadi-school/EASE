import { describe, expect, test } from "vitest";
import ExcelJS from "exceljs";
import { buildTemplate, TEMPLATE_KINDS, templateFilename } from "@/lib/import/templates";
import { parseUpload, type UploadKind } from "@/lib/import/upload";

const sheetNames = async (buf: Buffer) => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  return wb.worksheets.map((w) => w.name);
};

describe("import templates", () => {
  test("there is one template for every kind of import", () => {
    expect([...TEMPLATE_KINDS].sort()).toEqual(["rooms-csv", "schedule", "student-emails", "students-csv", "students-workbook", "supervisors"]);
  });

  test("each template imports without errors when uploaded back unchanged (it matches the importer)", async () => {
    for (const kind of TEMPLATE_KINDS as readonly UploadKind[]) {
      const res = await parseUpload(kind, await buildTemplate(kind), templateFilename(kind), 2027);
      expect(res.errors, kind).toEqual([]);
    }
  });

  test("the example data in each template is read as real rows", async () => {
    const up = async (k: UploadKind) => (await parseUpload(k, await buildTemplate(k), templateFilename(k), 2027)).parsed;
    expect(await up("students-workbook")).toMatchObject({ rooms: expect.arrayContaining([expect.objectContaining({ gender: "PUTRI" }), expect.objectContaining({ gender: "PUTRA" })]) });
    const wb = (await up("students-workbook")) as { students: { nis: string; className: string }[]; rooms: unknown[] };
    expect(wb.rooms.length).toBeGreaterThanOrEqual(2);
    expect(wb.students.length).toBeGreaterThanOrEqual(6);
    expect(new Set(wb.students.map((s) => s.className)).size).toBeGreaterThan(2); // a room mixes classes
    expect(((await up("students-csv")) as { students: unknown[] }).students.length).toBeGreaterThanOrEqual(3);
    expect(((await up("rooms-csv")) as { rooms: unknown[] }).rooms.length).toBeGreaterThanOrEqual(2);
    const em = (await up("student-emails")) as { rows: { className: string | null }[] };
    expect(em.rows.map((r) => r.className)).toEqual(["7A", "7A", "10B"]);
    const sup = (await up("supervisors")) as { supervisors: { gender: string }[] };
    expect(new Set(sup.supervisors.map((s) => s.gender))).toEqual(new Set(["F", "M"]));
  });

  test("the schedule template starts on the date it is given and covers five days", async () => {
    const buf = await buildTemplate("schedule", { firstDay: "2027-01-04" });
    const res = await parseUpload("schedule", buf, "x.xlsx", 2027);
    const dates = [...new Set((res.parsed as { timetable: { date: string }[] }).timetable.map((e) => e.date))];
    expect(dates).toEqual(["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08"]);
  });

  test("the sheet the importer reads comes first, and every template has a Read me tab", async () => {
    expect((await sheetNames(await buildTemplate("students-csv")))[0]).toBe("Students");
    expect((await sheetNames(await buildTemplate("rooms-csv")))[0]).toBe("Rooms");
    expect((await sheetNames(await buildTemplate("supervisors")))[0]).toBe("Invigilators");
    expect((await sheetNames(await buildTemplate("schedule")))[0]).toBe("Schedule");
    for (const kind of TEMPLATE_KINDS as readonly UploadKind[]) expect(await sheetNames(await buildTemplate(kind))).toContain("Read me");
  });

  test("file names say what they are", () => {
    expect(templateFilename("students-workbook")).toBe("EASE_template_students_by_room.xlsx");
    expect(templateFilename("schedule")).toBe("EASE_template_schedule.xlsx");
  });
});
