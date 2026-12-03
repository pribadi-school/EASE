import { describe, expect, test } from "vitest";
import { groupAbsencesByStudent, type AbsenceRow } from "@/lib/domain/absences";

const row = (over: Partial<AbsenceRow>): AbsenceRow => ({
  reportId: 1,
  reportStatus: "submitted",
  date: "2026-12-07",
  session: 1,
  roomNumber: 1,
  homeroom: "7A",
  studentId: 1,
  nis: "1001",
  name: "Ana",
  className: "7A",
  subject: "English",
  reason: "sick",
  note: null,
  supervisor: "Fa",
  ...over,
});

describe("groupAbsencesByStudent", () => {
  test("a student absent several times appears once, with each occasion in date order", () => {
    const out = groupAbsencesByStudent([
      row({ date: "2026-12-08", session: 2, subject: "Bahasa Indonesia" }),
      row({ date: "2026-12-07", session: 1 }),
      row({ date: "2026-12-07", session: 2, subject: "Religion", reason: "permission" }),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ nis: "1001", count: 3 });
    expect(out[0].occasions.map((o) => [o.date, o.session])).toEqual([
      ["2026-12-07", 1],
      ["2026-12-07", 2],
      ["2026-12-08", 2],
    ]);
  });

  test("students with the most absences come first, then by name", () => {
    const out = groupAbsencesByStudent([
      row({ studentId: 2, nis: "1002", name: "Bea" }),
      row({ studentId: 1, nis: "1001", name: "Ana" }),
      row({ studentId: 3, nis: "1003", name: "Cia", session: 1 }),
      row({ studentId: 3, nis: "1003", name: "Cia", session: 2 }),
    ]);
    expect(out.map((s) => [s.name, s.count])).toEqual([
      ["Cia", 2],
      ["Ana", 1],
      ["Bea", 1],
    ]);
  });

  test("nothing absent gives an empty list", () => {
    expect(groupAbsencesByStudent([])).toEqual([]);
  });
});
