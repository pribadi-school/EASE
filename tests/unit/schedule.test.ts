import { describe, expect, test } from "vitest";
import { pickNext } from "@/lib/domain/schedule";

const duties = [
  { id: "mon-1", date: "2026-12-07", start: "08:00", end: "09:30" },
  { id: "mon-2", date: "2026-12-07", start: "10:30", end: "12:00" },
  { id: "tue-1", date: "2026-12-08", start: "08:00", end: "09:30" },
];

describe("pickNext", () => {
  test("a duty going on right now comes first", () => {
    expect(pickNext(duties, "2026-12-07", "08:45")).toEqual({ item: duties[0], state: "now" });
  });
  test("between duties, the next one today", () => {
    expect(pickNext(duties, "2026-12-07", "09:30")).toEqual({ item: duties[1], state: "today" });
  });
  test("after the last duty of the day, the first one of a later day", () => {
    expect(pickNext(duties, "2026-12-07", "13:00")).toEqual({ item: duties[2], state: "upcoming" });
  });
  test("before exam week, the very first duty", () => {
    expect(pickNext([...duties].reverse(), "2026-12-03", "10:00")).toEqual({ item: duties[0], state: "upcoming" });
  });
  test("nothing once the week is over", () => {
    expect(pickNext(duties, "2026-12-12", "08:00")).toBeNull();
  });
});
