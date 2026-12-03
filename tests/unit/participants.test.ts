import { describe, expect, test } from "vitest";
import { neededRoomSessions, participantsFor } from "@/lib/domain/participants";
import { CHECKLIST } from "@/lib/checklist";
import { rooms, students, timetable } from "../fixtures/small";

describe("participantsFor", () => {
  test("a room with two subject/time groups returns both, earliest-ending grade first", () => {
    const groups = participantsFor({ date: "2026-12-07", session: 1, roomNumber: 2 }, students, timetable);
    expect(groups.map((g) => [g.subject, g.end, g.grades])).toEqual([
      ["Biology", "09:30", [9]],
      ["Biology", "10:00", [11]],
    ]);
    expect(groups[0].students.map((s) => s.nis)).toEqual(["1004", "1011"]);
  });

  test("students whose grade has no exam that session are left out", () => {
    const groups = participantsFor({ date: "2026-12-07", session: 2, roomNumber: 1 }, students, timetable);
    const nis = groups.flatMap((g) => g.students.map((s) => s.nis));
    expect(nis).toEqual(["1003", "1012"]);
  });

  test("students are ordered by class then name", () => {
    const groups = participantsFor({ date: "2026-12-07", session: 1, roomNumber: 1 }, students, timetable);
    expect(groups[0].students.map((s) => s.name)).toEqual(["Ana", "Bea"]);
  });
});

describe("neededRoomSessions", () => {
  test("a room whose students have no exam that session needs no supervisor", () => {
    const needed = neededRoomSessions(rooms, students, timetable);
    expect(needed).toContainEqual({ date: "2026-12-07", session: 1, roomNumber: 3 });
    expect(needed).not.toContainEqual({ date: "2026-12-07", session: 2, roomNumber: 3 });
    expect(needed).not.toContainEqual({ date: "2026-12-08", session: 1, roomNumber: 3 });
  });

  test("is sorted by date, session, room", () => {
    const needed = neededRoomSessions(rooms, students, timetable);
    expect(needed.slice(0, 4)).toEqual([
      { date: "2026-12-07", session: 1, roomNumber: 1 },
      { date: "2026-12-07", session: 1, roomNumber: 2 },
      { date: "2026-12-07", session: 1, roomNumber: 3 },
      { date: "2026-12-07", session: 2, roomNumber: 1 },
    ]);
  });
});

describe("CHECKLIST", () => {
  test("has the 10 procedure items with English and Indonesian labels", () => {
    expect(CHECKLIST).toHaveLength(10);
    for (const item of CHECKLIST) {
      expect(item.en.length).toBeGreaterThan(5);
      expect(item.id.length).toBeGreaterThan(5);
    }
    expect(CHECKLIST.find((i) => i.key === "live_caption")?.en).toBe("Turned off Live Caption (for exams with listening)");
  });
});
