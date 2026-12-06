import { describe, expect, test } from "vitest";
import { DEFAULT_INVIGILATOR_RULES, DEFAULT_STUDENT_RULES, parseRules, rulesVersion } from "@/lib/exam-rules";

describe("exam rules text", () => {
  test("headings, numbered rules and points under a rule", () => {
    const blocks = parseRules("Before the exam:\n1. Come early.\n2. You must not:\na) talk;\nb) copy.\n\nDuring the exam:\n1. Stay calm.");
    expect(blocks).toEqual([
      { type: "heading", text: "Before the exam" },
      { type: "list", items: [{ n: "1", text: "Come early.", sub: [] }, { n: "2", text: "You must not:", sub: ["talk;", "copy."] }] },
      { type: "heading", text: "During the exam" },
      { type: "list", items: [{ n: "1", text: "Stay calm.", sub: [] }] },
    ]);
  });

  test("the starting texts read as expected", () => {
    const inv = parseRules(DEFAULT_INVIGILATOR_RULES);
    expect(inv.filter((b) => b.type === "heading").map((b) => (b as { text: string }).text)).toEqual(["Before the exam starts", "During the exam"]);
    expect(inv.filter((b) => b.type === "list").map((b) => (b as { items: unknown[] }).items.length)).toEqual([9, 7]);
    const stu = parseRules(DEFAULT_STUDENT_RULES);
    expect(stu).toHaveLength(1);
    const items = (stu[0] as { items: { sub: string[] }[] }).items;
    expect(items).toHaveLength(7);
    expect(items[4].sub).toHaveLength(4);
  });

  test("the starting texts hold no real password", () => {
    expect(DEFAULT_INVIGILATOR_RULES).toContain("[default password]");
    expect(DEFAULT_INVIGILATOR_RULES).not.toMatch(/Pribadi\w*\d{2}!/);
  });

  test("a changed text gets a new version, so students are asked again", () => {
    expect(rulesVersion("a")).toBe(rulesVersion("a"));
    expect(rulesVersion("a")).not.toBe(rulesVersion("b"));
  });
});
