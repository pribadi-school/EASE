import { existsSync } from "node:fs";
import { beforeAll, describe, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { resetDb, testDb } from "../helpers/db";
import * as s from "@/lib/db/schema";
import { loadSeedSources, SEED_DIR } from "@/lib/seed/sources";
import { seedAll } from "@/lib/db/repos/seed";
import { getStudentHome } from "@/lib/db/repos/student-portal";

describe.skipIf(!existsSync(SEED_DIR))("student portal on the real data", () => {
  beforeAll(async () => {
    await resetDb();
    await seedAll(testDb(), await loadSeedSources());
  });

  /** First student of a class (no real names or NIS in the test code). */
  const firstOf = async (className: string) => (await testDb().select({ id: s.students.id }).from(s.students).where(eq(s.students.className, className)))[0].id;

  test("a grade 7 student sees only grade 7 exams: nothing on Friday or Wednesday session 2", async () => {
    const h = await getStudentHome(testDb(), await firstOf("7A"));
    expect(h.student.className).toBe("7A");
    expect(h.room).toMatchObject({ number: 1, gender: "PUTRI" }); // all of 7A sits in room 1
    expect(h.timetable.every((e) => e.grade === 7)).toBe(true);
    expect(h.timetable.some((e) => e.date === "2026-12-11")).toBe(false);
    expect(h.timetable.some((e) => e.date === "2026-12-09" && e.session === 2)).toBe(false);
    expect(h.timetable).toHaveLength(7);
  });

  test("a grade 9 student sees Business Studies on Wednesday session 2", async () => {
    const h = await getStudentHome(testDb(), await firstOf("9A"));
    expect(h.timetable).toContainEqual(expect.objectContaining({ date: "2026-12-09", session: 2, subject: "Business Studies" }));
    expect(h.room.gender).toBe("PUTRI");
  });
});
