import { describe, expect, test } from "vitest";
import { nextHeading, pickNext } from "@/lib/domain/schedule";

const duties = [
  { id: "mon-1", date: "2026-12-07", start: "08:00", end: "09:30" },
  { id: "mon-2", date: "2026-12-07", start: "10:30", end: "12:00" },
  { id: "tue-1", date: "2026-12-08", start: "08:00", end: "09:30" },
];

describe("pickNext", () => {
  test("a duty going on right now comes first", () => {
    expect(pickNext(duties, "2026-12-07", "08:45")).toEqual({ item: duties[0], state: "now", afterFirstToday: false });
  });
  test("between duties, the next one today", () => {
    expect(pickNext(duties, "2026-12-07", "09:30")).toEqual({ item: duties[1], state: "today", afterFirstToday: true });
  });
  test("after the last duty of the day, the first one of a later day", () => {
    expect(pickNext(duties, "2026-12-07", "13:00")).toEqual({ item: duties[2], state: "upcoming", afterFirstToday: false });
  });
  test("before exam week, the very first duty", () => {
    expect(pickNext([...duties].reverse(), "2026-12-03", "10:00")).toEqual({ item: duties[0], state: "upcoming", afterFirstToday: false });
  });
  test("nothing once the week is over", () => {
    expect(pickNext(duties, "2026-12-12", "08:00")).toBeNull();
  });
});

describe("nextHeading", () => {
  const at = (date: string, time: string) => nextHeading(pickNext(duties, date, time)!);
  test("on an exam day it says Today's exam until the first session is over", () => {
    expect(at("2026-12-07", "06:30")).toEqual({ title: "Today's exam", live: false });
    expect(at("2026-12-07", "08:15")).toEqual({ title: "Today's exam", live: true });
  });
  test("after the first session it says Next exam", () => {
    expect(at("2026-12-07", "09:45")).toEqual({ title: "Next exam", live: false });
    expect(at("2026-12-07", "11:00")).toEqual({ title: null, live: true });
    expect(at("2026-12-07", "12:30")).toEqual({ title: "Next exam", live: false });
  });
  test("before exam week it says Next exam", () => {
    expect(at("2026-12-03", "10:00")).toEqual({ title: "Next exam", live: false });
  });
});
