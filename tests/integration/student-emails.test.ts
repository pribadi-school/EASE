import { beforeEach, describe, expect, test } from "vitest";
import { asc } from "drizzle-orm";
import { resetDb, testDb } from "../helpers/db";
import * as s from "@/lib/db/schema";
import { saveStudent } from "@/lib/db/repos/students";
import { applyStudentEmails, studentsForEmailMatch } from "@/lib/db/repos/imports";
import { planStudentEmails } from "@/lib/domain/email-match";

const D = "pribadidepok.sch.id";

describe("student email import", () => {
  beforeEach(resetDb);

  test("matches the Admin Console rows, saves only emails, and lets two students swap addresses", async () => {
    const db = testDb();
    const a = await saveStudent(db, { nis: "A1", name: "Ana Example", email: "b@pribadidepok.sch.id", className: "7A", roomId: null });
    const b = await saveStudent(db, { nis: "B1", name: "Bea Example", email: "a@pribadidepok.sch.id", className: "7A", roomId: null });
    const c = await saveStudent(db, { nis: "C1", name: "Cay Example", email: null, className: "8B", roomId: null });
    if (!a.ok || !b.ok || !c.ok) throw new Error("setup failed");

    const plan = planStudentEmails(
      [
        { name: "Ana Example", email: "a@pribadidepok.sch.id", className: "7A", active: true, row: 2 },
        { name: "Bea Example", email: "b@pribadidepok.sch.id", className: "7A", active: true, row: 3 },
        { name: "Example Cay", email: "cay@pribadidepok.sch.id", className: null, active: true, row: 4 },
        { name: "A Teacher", email: "teacher@pribadidepok.sch.id", className: null, active: true, row: 5 },
      ],
      await studentsForEmailMatch(db),
      D,
    );
    expect(plan.issues).toEqual([]);
    expect(plan.ignored).toBe(1);
    expect(await applyStudentEmails(db, plan.updates)).toBe(3);

    const rows = await db.select({ nis: s.students.nis, name: s.students.name, className: s.students.className, email: s.students.email }).from(s.students).orderBy(asc(s.students.nis));
    expect(rows).toEqual([
      { nis: "A1", name: "Ana Example", className: "7A", email: "a@pribadidepok.sch.id" },
      { nis: "B1", name: "Bea Example", className: "7A", email: "b@pribadidepok.sch.id" },
      { nis: "C1", name: "Cay Example", className: "8B", email: "cay@pribadidepok.sch.id" },
    ]);
  });

  test("a failure saves nothing", async () => {
    const db = testDb();
    const a = await saveStudent(db, { nis: "A1", name: "Ana Example", email: null, className: "7A", roomId: null });
    const b = await saveStudent(db, { nis: "B1", name: "Bea Example", email: "taken@pribadidepok.sch.id", className: "7A", roomId: null });
    if (!a.ok || !b.ok) throw new Error("setup failed");
    // Bypasses the planner, which would have refused this: the second update hits the unique index.
    await expect(
      applyStudentEmails(db, [
        { studentId: a.id, email: "new@pribadidepok.sch.id" },
        { studentId: a.id + 1000, email: "x@pribadidepok.sch.id" },
        { studentId: a.id, email: "taken@pribadidepok.sch.id" },
      ]),
    ).rejects.toThrow();
    const [ana] = await db.select({ email: s.students.email }).from(s.students).orderBy(asc(s.students.nis));
    expect(ana.email).toBeNull();
  });
});
