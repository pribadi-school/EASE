import { describe, expect, test } from "vitest";
import { groupBySubject } from "@/lib/domain/rules";
import { participantsFor } from "@/lib/domain/participants";
import type { ParticipantGroup, StudentRow, TimetableRow } from "@/lib/domain/types";

const group = (subject: string, grades: number[], start: string, end: string): ParticipantGroup => ({ subject, grades, start, end, students: [] });

describe("groupBySubject", () => {
  test("the same subject for every grade gives one set of rules, with each grade group's time", () => {
    const out = groupBySubject([group("Biology", [9], "08:00", "09:30"), group("Biology", [10, 11, 12], "08:00", "10:00")]);
    expect(out).toEqual([
      {
        subject: "Biology",
        grades: [9, 10, 11, 12],
        slots: [
          { grades: [9], start: "08:00", end: "09:30" },
          { grades: [10, 11, 12], start: "08:00", end: "10:00" },
        ],
      },
    ]);
  });

  test("different subjects in different grades keep their own rules", () => {
    const out = groupBySubject([group("Science", [7, 8], "08:00", "09:30"), group("Biology", [9], "08:00", "09:30")]);
    expect(out.map((g) => [g.subject, g.grades])).toEqual([
      ["Science", [7, 8]],
      ["Biology", [9]],
    ]);
  });

  test("a mixed room: grade 9 Business Studies and grades 10–12 IPS", () => {
    const out = groupBySubject([group("Business Studies", [9], "10:30", "12:00"), group("IPS", [10, 11, 12], "10:30", "12:00")]);
    expect(out).toHaveLength(2);
  });

  test("works on what participantsFor returns", () => {
    const st = (nis: string, grade: number): StudentRow => ({ nis, name: nis, className: `${grade}A`, grade, level: grade <= 9 ? "SMP" : "SMA", roomNumber: 2 });
    const tt: TimetableRow[] = [
      { date: "2026-12-09", session: 1, grade: 9, subject: "Biology", start: "08:00", end: "09:30" },
      { date: "2026-12-09", session: 1, grade: 10, subject: "Biology", start: "08:00", end: "10:00" },
    ];
    const groups = participantsFor({ date: "2026-12-09", session: 1, roomNumber: 2 }, [st("a", 9), st("b", 10)], tt);
    expect(groupBySubject(groups)).toHaveLength(1);
  });
});
