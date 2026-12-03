import { describe, expect, test } from "vitest";
import { examInfoText, pointerLinksFor } from "@/lib/domain/pointers";

const urls: Record<string, string> = { Arabic: "https://drive.google.com/arabic", "Arabic/Turkish": "https://drive.google.com/turkish", English: "https://drive.google.com/en" };
const urlOf = (s: string) => urls[s] ?? null;

describe("pointer links", () => {
  test("SMA Arabic/Turkish has two links: Arabic (shared with SMP Arabic) and Turkish", () => {
    expect(pointerLinksFor("Arabic/Turkish", urlOf)).toEqual([
      { label: "Arabic", url: "https://drive.google.com/arabic" },
      { label: "Turkish", url: "https://drive.google.com/turkish" },
    ]);
  });
  test("other subjects have one link", () => {
    expect(pointerLinksFor("English", urlOf)).toEqual([{ label: "English", url: "https://drive.google.com/en" }]);
    expect(pointerLinksFor("Arabic", urlOf)).toEqual([{ label: "Arabic", url: "https://drive.google.com/arabic" }]);
    expect(pointerLinksFor("Science", urlOf)).toEqual([{ label: "Science", url: null }]);
  });
});

describe("exam information text", () => {
  const empty = { rules: null, allowedMaterials: null, prohibitedMaterials: null, examCode: null, durationMinutes: null };
  test("the single text is kept as it is", () => {
    expect(examInfoText({ ...empty, rules: "Bring a pen.\nCode: ABC" })).toBe("Bring a pen.\nCode: ABC");
  });
  test("information from the old separate boxes is joined, nothing is lost", () => {
    expect(examInfoText({ rules: "No talking", allowedMaterials: "Pen", prohibitedMaterials: "Phone", examCode: "X1", durationMinutes: 90 })).toBe(
      "No talking\n\nAllowed: Pen\n\nProhibited: Phone\n\nExam password code: X1\n\nDuration: 90 minutes",
    );
    expect(examInfoText(empty)).toBe("");
  });
});
