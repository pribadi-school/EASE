import { describe, expect, test } from "vitest";
import { autoAssign, loadByGroup, validateAssignment } from "@/lib/domain/roster";
import { neededRoomSessions } from "@/lib/domain/participants";
import type { Assignment } from "@/lib/domain/types";
import { rooms, students, supervisors, timetable } from "../fixtures/small";

const key = { date: "2026-12-07", session: 1 as const };

describe("validateAssignment", () => {
  test("a male supervisor can't take a girls' room", () => {
    expect(validateAssignment({ ...key, roomNumber: 1, supervisorName: "Ma" }, [], rooms, supervisors)).toBe("GENDER_MISMATCH");
  });
  test("a female supervisor can't take a boys' room", () => {
    expect(validateAssignment({ ...key, roomNumber: 3, supervisorName: "Fa" }, [], rooms, supervisors)).toBe("GENDER_MISMATCH");
  });
  test("the same supervisor can't be in two rooms in one session", () => {
    const others: Assignment[] = [{ ...key, roomNumber: 1, supervisorName: "Fa" }];
    expect(validateAssignment({ ...key, roomNumber: 2, supervisorName: "Fa" }, others, rooms, supervisors)).toBe("DOUBLE_BOOKED");
  });
  test("the same supervisor in another session is fine", () => {
    const others: Assignment[] = [{ ...key, roomNumber: 1, supervisorName: "Fa" }];
    expect(validateAssignment({ date: "2026-12-07", session: 2, roomNumber: 2, supervisorName: "Fa" }, others, rooms, supervisors)).toBeNull();
  });
  test("re-saving the same cell isn't a double booking", () => {
    const others: Assignment[] = [{ ...key, roomNumber: 1, supervisorName: "Fa" }];
    expect(validateAssignment({ ...key, roomNumber: 1, supervisorName: "Fa" }, others, rooms, supervisors)).toBeNull();
  });
});

describe("autoAssign", () => {
  const needed = neededRoomSessions(rooms, students, timetable);

  test("fills every needed room-session without breaking the rules", () => {
    const out = autoAssign(needed, rooms, supervisors, []);
    expect(out).toHaveLength(needed.length);
    for (const a of out) {
      expect(validateAssignment(a, out.filter((o) => o !== a), rooms, supervisors)).toBeNull();
    }
  });

  test("keeps assignments the admin already made", () => {
    const fixed: Assignment[] = [{ date: "2026-12-07", session: 1, roomNumber: 1, supervisorName: "Fc" }];
    const out = autoAssign(needed, rooms, supervisors, fixed);
    expect(out).toContainEqual(fixed[0]);
    expect(out.filter((a) => a.date === "2026-12-07" && a.session === 1 && a.roomNumber === 1)).toHaveLength(1);
  });

  test("spreads duties evenly within each gender group", () => {
    const out = autoAssign(needed, rooms, supervisors, []);
    const load = loadByGroup(out, supervisors);
    expect(load.spread.F).toBeLessThanOrEqual(1);
    expect(load.spread.M).toBeLessThanOrEqual(1);
  });
});
