import { describe, expect, test } from "vitest";
import { formatTimeWib, sessionNumberFor, todayInJakarta } from "@/lib/domain/time";

describe("todayInJakarta", () => {
  test("00:30 WIB on Monday is already Monday even though UTC is still Sunday", () => {
    expect(todayInJakarta(new Date("2026-12-06T17:30:00Z"))).toBe("2026-12-07");
  });
  test("23:59 WIB is still the same day", () => {
    expect(todayInJakarta(new Date("2026-12-07T16:59:00Z"))).toBe("2026-12-07");
  });
});

describe("sessionNumberFor", () => {
  test("blocks before 10:00 are session 1", () => {
    expect(sessionNumberFor("08:00")).toBe(1);
  });
  test("10:00 starts session 2 (Friday grade 9 Pendidikan Pancasila)", () => {
    expect(sessionNumberFor("10:00")).toBe(2);
    expect(sessionNumberFor("10:30")).toBe(2);
  });
  test("13:00 onwards is session 3", () => {
    expect(sessionNumberFor("13:00")).toBe(3);
  });
});

describe("formatTimeWib", () => {
  test("uses a dot separator", () => {
    expect(formatTimeWib("08:00")).toBe("08.00");
    expect(formatTimeWib("10:30:00")).toBe("10.30");
  });
});
