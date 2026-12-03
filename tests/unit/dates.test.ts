import { describe, expect, test } from "vitest";
import { addDays, daysBetween, isoDate, shiftAll } from "@/lib/domain/dates";

describe("date helpers", () => {
  test("addDays crosses month and year ends", () => {
    expect(addDays("2026-12-28", 5)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  test("daysBetween", () => {
    expect(daysBetween("2026-12-07", "2026-12-14")).toBe(7);
    expect(daysBetween("2026-12-14", "2026-12-07")).toBe(-7);
  });
  test("isoDate only accepts real calendar dates", () => {
    expect(isoDate("2026-12-07")).toBe(true);
    expect(isoDate("2026-02-30")).toBe(false);
    expect(isoDate("07/12/2026")).toBe(false);
  });
  test("shiftAll moves every day by the same amount so the first day lands on the new date", () => {
    const days = [
      { id: 1, date: "2026-12-07" },
      { id: 2, date: "2026-12-08" },
      { id: 3, date: "2026-12-11" },
    ];
    expect(shiftAll(days, "2026-12-14")).toEqual([
      { dayId: 1, date: "2026-12-14" },
      { dayId: 2, date: "2026-12-15" },
      { dayId: 3, date: "2026-12-18" },
    ]);
  });
});
