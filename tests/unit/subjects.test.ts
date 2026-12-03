import { describe, expect, test } from "vitest";
import { levelOfGrade, normalizeSubject, subjectLevelWarning } from "@/lib/domain/subjects";

describe("normalizeSubject", () => {
  test("renames Mathematic to Mathematics", () => {
    expect(normalizeSubject("Mathematic")).toBe("Mathematics");
  });
  test("trims and collapses spaces", () => {
    expect(normalizeSubject("  Bahasa  Indonesia ")).toBe("Bahasa Indonesia");
  });
  test("keeps Arabic/Turkish as its own subject", () => {
    expect(normalizeSubject("Arabic/Turkish")).toBe("Arabic/Turkish");
  });
});

describe("levelOfGrade", () => {
  test("7–9 are SMP, 10–12 are SMA", () => {
    expect(levelOfGrade(9)).toBe("SMP");
    expect(levelOfGrade(10)).toBe("SMA");
  });
});

describe("subjectLevelWarning", () => {
  test("Arabic in SMA is flagged", () => {
    expect(subjectLevelWarning("Arabic", 10)?.code).toBe("SUBJECT_LEVEL");
  });
  test("Arabic/Turkish in SMP is flagged", () => {
    expect(subjectLevelWarning("Arabic/Turkish", 8)?.code).toBe("SUBJECT_LEVEL");
  });
  test("Arabic/Turkish in SMA is fine", () => {
    expect(subjectLevelWarning("Arabic/Turkish", 11)).toBeNull();
  });
  test("other subjects are fine at any level", () => {
    expect(subjectLevelWarning("English", 7)).toBeNull();
  });
});
