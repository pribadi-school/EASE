import { beforeEach, describe, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { resetDb, testDb } from "../helpers/db";
import * as s from "@/lib/db/schema";
import { deleteStudent, saveStudent } from "@/lib/db/repos/students";
import { applyStudentImport, currentStudentLinks, emailConflicts, mergeStudents } from "@/lib/db/repos/imports";
import { deleteSupervisor } from "@/lib/db/repos/supervisors";

async function setup() {
  const db = testDb();
  const [p] = await db.insert(s.examPeriods).values({ name: "A-EASE 1", semester: 1, academicYear: "2026/2027", startDate: "2026-12-07", endDate: "2026-12-11" }).$returningId();
  const [room] = await db.insert(s.rooms).values({ periodId: p.id, number: 1, name: "Ruang 1", capacity: 22, homeroomClass: "7A", gender: "PUTRI" }).$returningId();
  const [day] = await db.insert(s.examDays).values({ periodId: p.id, date: "2026-12-07" }).$returningId();
  const [ses] = await db.insert(s.sessions).values({ dayId: day.id, number: 1, defaultStart: "08:00", defaultEnd: "10:00" }).$returningId();
  const [sup] = await db.insert(s.supervisors).values({ name: "Fa", gender: "F" }).$returningId();
  const a = await saveStudent(db, { nis: "A1", name: "Ana", email: null, className: "7A", roomId: room.id });
  const b = await saveStudent(db, { nis: "B1", name: "Bea", email: null, className: "7A", roomId: room.id });
  if (!a.ok || !b.ok) throw new Error("setup failed");
  const [rep] = await db.insert(s.examReports).values({ sessionId: ses.id, roomId: room.id, supervisorId: sup.id }).$returningId();
  await db.insert(s.attendance).values({ reportId: rep.id, studentId: a.id, status: "present" });
  return { periodId: p.id, roomId: room.id, a: a.id, b: b.id, sup: sup.id };
}

describe("master data repos", () => {
  beforeEach(resetDb);

  test("a student marked only in an unsubmitted report is deleted; the mark goes with them", async () => {
    const ids = await setup();
    expect(await deleteStudent(testDb(), ids.a)).toEqual({ ok: true, archived: false });
    expect(await testDb().select().from(s.students).where(eq(s.students.id, ids.a))).toHaveLength(0);
    expect(await testDb().select().from(s.attendance)).toHaveLength(0);
  });

  test("a student without attendance can be deleted", async () => {
    const ids = await setup();
    expect(await deleteStudent(testDb(), ids.b)).toEqual({ ok: true, archived: false });
  });

  test("re-importing without a student who has attendance keeps them and their attendance", async () => {
    const ids = await setup();
    const result = await applyStudentImport(testDb(), ids.periodId, {
      rooms: [{ number: 1, capacity: 22, homeroomClass: "7A", gender: "PUTRI" }],
      students: [{ nis: "C1", name: "Cia", className: "7A", grade: 7, level: "SMP", roomNumber: 1 }],
    });
    expect(result).toMatchObject({ created: 1, removed: 1, keptFlagged: ["A1"] });
    const links = await currentStudentLinks(testDb());
    expect(links.map((l) => l.nis).sort()).toEqual(["A1", "C1"]);
    expect(await testDb().select().from(s.attendance)).toHaveLength(1);
  });

  test("an invigilator with a started report is deleted from the lists but kept for that report", async () => {
    const ids = await setup();
    expect(await deleteSupervisor(testDb(), ids.sup)).toEqual({ ok: true, removedDuties: 0, keptReports: 1 });
    const [row] = await testDb().select().from(s.supervisors).where(eq(s.supervisors.id, ids.sup));
    expect(row).toMatchObject({ isActive: false, deletedAt: expect.any(String) });
  });
});

describe("student import safety", () => {
  beforeEach(resetDb);

  test("a kept student (has attendance) is taken out of their room so supervisors no longer see them", async () => {
    const ids = await setup();
    await applyStudentImport(testDb(), ids.periodId, {
      rooms: [{ number: 1, capacity: 22, homeroomClass: "7A", gender: "PUTRI" }],
      students: [{ nis: "C1", name: "Cia", className: "7A", grade: 7, level: "SMP", roomNumber: 1 }],
    });
    const [a] = await testDb().select().from(s.students).where(eq(s.students.nis, "A1"));
    expect(a.roomId).toBeNull();
  });

  test("an email that belongs to another student is refused and that student is untouched", async () => {
    const ids = await setup();
    await testDb().update(s.students).set({ email: "a1@pribadidepok.sch.id" }).where(eq(s.students.nis, "A1"));
    await expect(
      mergeStudents(testDb(), ids.periodId, [{ nis: "Z9", name: "Zed", className: "7A", grade: 7, level: "SMP", roomNumber: 1, email: "a1@pribadidepok.sch.id" }], [
        { number: 1, capacity: 22, homeroomClass: "7A", gender: "PUTRI" },
      ]),
    ).rejects.toThrow(/a1@pribadidepok.sch.id/);
    const [a] = await testDb().select().from(s.students).where(eq(s.students.nis, "A1"));
    expect(a.name).toBe("Ana");
    expect(await testDb().select().from(s.students).where(eq(s.students.nis, "Z9"))).toHaveLength(0);
  });

  test("the preview lists emails already used by another student", async () => {
    const ids = await setup();
    void ids;
    await testDb().update(s.students).set({ email: "a1@pribadidepok.sch.id" }).where(eq(s.students.nis, "A1"));
    const issues = await emailConflicts(testDb(), [{ nis: "Z9", name: "Zed", className: "7A", grade: 7, level: "SMP", roomNumber: 1, email: "A1@pribadidepok.sch.id" }]);
    expect(issues.map((i) => i.code)).toEqual(["EMAIL_TAKEN"]);
  });
});
