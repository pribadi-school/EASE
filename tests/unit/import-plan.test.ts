import { describe, expect, test } from "vitest";
import { planStudentImport } from "@/lib/import/plan";
import type { StudentRow } from "@/lib/domain/types";

const row = (nis: string): StudentRow => ({ nis, name: `S${nis}`, className: "9A", grade: 9, level: "SMP", roomNumber: 1 });

describe("planStudentImport", () => {
  test("students missing from the new file are deleted only if they have no attendance", () => {
    const plan = planStudentImport([row("C")], [
      { nis: "A", hasAttendance: true },
      { nis: "B", hasAttendance: false },
    ]);
    expect(plan.keepFlagged).toEqual(["A"]);
    expect(plan.removeSafe).toEqual(["B"]);
  });

  test("new NIS are created, existing NIS are updated", () => {
    const plan = planStudentImport([row("A"), row("C")], [{ nis: "A", hasAttendance: false }]);
    expect(plan.create.map((s) => s.nis)).toEqual(["C"]);
    expect(plan.update.map((s) => s.nis)).toEqual(["A"]);
    expect(plan.removeSafe).toEqual([]);
  });
});
