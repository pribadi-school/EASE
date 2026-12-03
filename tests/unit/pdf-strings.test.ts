import { describe, expect, test } from "vitest";
import { answerID, formatTanggalID, formatTanggalPendek, reasonID, statusID, timeRangeID } from "@/lib/pdf/strings";

describe("Indonesian PDF strings", () => {
  test("dates", () => {
    expect(formatTanggalID("2026-12-09")).toBe("Rabu, 9 Desember 2026");
    expect(formatTanggalID("2026-12-07")).toBe("Senin, 7 Desember 2026");
    expect(formatTanggalID("2026-12-11")).toBe("Jumat, 11 Desember 2026");
    expect(formatTanggalPendek("2026-12-09")).toBe("9 Desember 2026");
  });
  test("absence reasons", () => {
    expect(reasonID("sick")).toBe("Sakit");
    expect(reasonID("permission")).toBe("Izin");
    expect(reasonID("no_info")).toBe("Tanpa Keterangan");
    expect(reasonID("other")).toBe("Lainnya");
  });
  test("checklist answers and status", () => {
    expect(answerID("yes")).toBe("Ya");
    expect(answerID("no")).toBe("Tidak");
    expect(answerID("na")).toBe("Tidak berlaku");
    expect(statusID("present")).toBe("Hadir");
    expect(statusID("absent")).toBe("Tidak Hadir");
  });
  test("time ranges use dots and WIB", () => {
    expect(timeRangeID("08:00", "10:00")).toBe("08.00 – 10.00 WIB");
  });
});
