import { beforeEach, describe, expect, test } from "vitest";
import { resetDb, testDb } from "../helpers/db";
import * as s from "@/lib/db/schema";
import { listSubjectInfo, savePointers } from "@/lib/db/repos/rules";

const link = (n: number) => `https://drive.google.com/file/d/${"a".repeat(20)}${n}/view`;

describe("saving all pointer links at once", () => {
  let ids: number[];
  beforeEach(async () => {
    await resetDb();
    const rows = await testDb().insert(s.subjects).values([{ name: "Biology" }, { name: "Chemistry" }, { name: "English" }]).$returningId();
    ids = rows.map((r) => r.id);
  });

  const urlOf = async (id: number) => (await listSubjectInfo(testDb())).find((x) => x.subjectId === id)?.driveUrl ?? null;

  test("every filled-in link is saved in one go", async () => {
    const res = await savePointers(testDb(), [
      { subjectId: ids[0], url: link(1) },
      { subjectId: ids[1], url: ` ${link(2)} ` },
      { subjectId: ids[2], url: "" },
    ]);
    expect(res).toEqual({ ok: true, saved: 2, cleared: 0 });
    expect(await urlOf(ids[0])).toBe(link(1));
    expect(await urlOf(ids[1])).toBe(link(2));
    expect(await urlOf(ids[2])).toBeNull();
  });

  test("one bad link means nothing is saved, and the bad subjects are named", async () => {
    const res = await savePointers(testDb(), [
      { subjectId: ids[0], url: link(1) },
      { subjectId: ids[1], url: "https://example.com/not-drive" },
    ]);
    expect(res).toMatchObject({ ok: false, bad: [ids[1]] });
    expect(await urlOf(ids[0])).toBeNull();
  });

  test("emptying a box removes that subject's link", async () => {
    await savePointers(testDb(), [{ subjectId: ids[0], url: link(1) }]);
    const res = await savePointers(testDb(), [{ subjectId: ids[0], url: "" }]);
    expect(res).toEqual({ ok: true, saved: 0, cleared: 1 });
    expect(await urlOf(ids[0])).toBeNull();
  });

  test("saving again with the same links changes nothing", async () => {
    await savePointers(testDb(), [{ subjectId: ids[0], url: link(1) }]);
    expect(await savePointers(testDb(), [{ subjectId: ids[0], url: link(1) }])).toEqual({ ok: true, saved: 1, cleared: 0 });
    expect(await urlOf(ids[0])).toBe(link(1));
  });
});
