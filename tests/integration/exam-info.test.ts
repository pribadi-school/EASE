import { beforeEach, describe, expect, test } from "vitest";
import { resetDb, testDb } from "../helpers/db";
import * as s from "@/lib/db/schema";
import { examInfoForSubjects, listSubjectInfo, saveExamInfo, saveExamText } from "@/lib/db/repos/rules";

describe("exam information per subject", () => {
  let ids: Record<string, number>;
  beforeEach(async () => {
    await resetDb();
    const rows = await testDb().insert(s.subjects).values([{ name: "Biology" }, { name: "Chemistry" }, { name: "English" }]).$returningId();
    ids = { Biology: rows[0].id, Chemistry: rows[1].id, English: rows[2].id };
  });

  const biology = {
    subjectId: 0,
    rules: "Start together.\nNo talking.",
    allowedMaterials: "School Chromebook, pen",
    prohibitedMaterials: "Phones, smart watches, notes",
    examCode: "BIO-7731",
    durationMinutes: 120,
  };

  test("rules, allowed tools, prohibited tools, the exam code and the duration are all saved", async () => {
    await saveExamInfo(testDb(), { ...biology, subjectId: ids.Biology });
    const info = (await listSubjectInfo(testDb())).find((x) => x.subject === "Biology")!;
    expect(info).toMatchObject({
      rules: "Start together.\nNo talking.",
      allowedMaterials: "School Chromebook, pen",
      prohibitedMaterials: "Phones, smart watches, notes",
      examCode: "BIO-7731",
      durationMinutes: 120,
    });
  });

  test("saving again replaces the values, and an emptied field becomes empty", async () => {
    await saveExamInfo(testDb(), { ...biology, subjectId: ids.Biology });
    await saveExamInfo(testDb(), { ...biology, subjectId: ids.Biology, examCode: "  ", prohibitedMaterials: "", durationMinutes: null });
    const info = (await listSubjectInfo(testDb())).find((x) => x.subject === "Biology")!;
    expect(info.examCode).toBeNull();
    expect(info.prohibitedMaterials).toBeNull();
    expect(info.durationMinutes).toBeNull();
    expect(info.rules).toBe("Start together.\nNo talking.");
  });

  test("a supervisor's lookup returns only the subjects in their rooms (other codes stay out)", async () => {
    await saveExamInfo(testDb(), { ...biology, subjectId: ids.Biology });
    await saveExamInfo(testDb(), { ...biology, subjectId: ids.Chemistry, examCode: "CHEM-0001" });
    const got = await examInfoForSubjects(testDb(), ["Biology"]);
    expect(got.map((g) => g.subject)).toEqual(["Biology"]);
    expect(JSON.stringify(got)).not.toContain("CHEM-0001");
  });

  test("asking for no subjects returns nothing", async () => {
    expect(await examInfoForSubjects(testDb(), [])).toEqual([]);
  });

  test("a subject without information still appears, with empty fields", async () => {
    const got = await examInfoForSubjects(testDb(), ["English"]);
    expect(got).toEqual([expect.objectContaining({ subject: "English", rules: null, examCode: null, prohibitedMaterials: null })]);
  });

  test("information is one text per subject; what was typed in the old separate boxes is kept in it", async () => {
    await saveExamInfo(testDb(), { ...biology, subjectId: ids.Biology });
    const [old] = await examInfoForSubjects(testDb(), ["Biology"]);
    expect(old.info).toBe(
      "Start together.\nNo talking.\n\nAllowed: School Chromebook, pen\n\nProhibited: Phones, smart watches, notes\n\nExam password code: BIO-7731\n\nDuration: 120 minutes",
    );

    await saveExamText(testDb(), ids.Biology, "  Exam password code: BIO-9000\nBring a pen.  ");
    const [now] = await examInfoForSubjects(testDb(), ["Biology"]);
    expect(now).toMatchObject({ info: "Exam password code: BIO-9000\nBring a pen.", examCode: null, prohibitedMaterials: null, durationMinutes: null });
    // another subject's invigilators still only get their own subject
    expect((await examInfoForSubjects(testDb(), ["Chemistry"])).map((x) => x.info)).toEqual([""]);
    expect((await listSubjectInfo(testDb())).find((x) => x.subject === "English")?.info).toBe("");
  });
});
