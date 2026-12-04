import { beforeEach, describe, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { resetDb, testDb } from "../helpers/db";
import { makeReportWorld, TINY_PNG } from "../helpers/report-world";
import * as s from "@/lib/db/schema";
import { countNewCheatingReports, createCheatingReport, listCheatingReports, updateCheatingReport } from "@/lib/db/repos/cheating";
import { storeFile, getFile } from "@/lib/db/repos/files";
import { canAccessFile } from "@/lib/auth/file-access";

describe("cheating reports", () => {
  let studentId: number;
  let otherStudentId: number;
  beforeEach(async () => {
    await resetDb();
    await makeReportWorld();
    const all = await testDb().select().from(s.students);
    studentId = all.find((x) => x.nis === "9001")!.id;
    otherStudentId = all.find((x) => x.nis === "9002")!.id;
  });

  const input = { date: "2026-12-09", session: 1, roomNumber: 2, subject: "Biology", description: "Someone at the back used a phone during the exam." };

  test("a student's report reaches the admin inbox with the reporter's identity", async () => {
    const res = await createCheatingReport(testDb(), studentId, input);
    expect(res.ok).toBe(true);
    const list = await listCheatingReports(testDb());
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ reporterNis: "9001", roomNumber: 2, session: 1, subject: "Biology", status: "new" });
  });

  test("the menu badge counts reports that are still new", async () => {
    expect(await countNewCheatingReports(testDb())).toBe(0);
    const a = await createCheatingReport(testDb(), studentId, input);
    await createCheatingReport(testDb(), otherStudentId, input);
    expect(await countNewCheatingReports(testDb())).toBe(2);
    if (!a.ok) throw new Error();
    await updateCheatingReport(testDb(), a.id, { status: "reviewed", adminNotes: "" });
    expect(await countNewCheatingReports(testDb())).toBe(1);
  });

  test("a very short description is refused", async () => {
    expect(await createCheatingReport(testDb(), studentId, { ...input, description: "phone" })).toEqual({ ok: false, message: "Describe what happened in a few words." });
  });

  test("admin can mark it reviewed and add notes", async () => {
    const res = await createCheatingReport(testDb(), studentId, input);
    if (!res.ok) throw new Error();
    await updateCheatingReport(testDb(), res.id, { status: "reviewed", adminNotes: "Talked to the supervisor." });
    const [row] = await testDb().select().from(s.cheatingReports).where(eq(s.cheatingReports.id, res.id));
    expect(row).toMatchObject({ status: "reviewed", adminNotes: "Talked to the supervisor." });
  });

  test("only the admin can open evidence; supervisors and other students can't", async () => {
    const db = testDb();
    const fileId = await storeFile(db, { kind: "evidence", mime: "image/png", data: TINY_PNG, createdByRole: "student", createdById: studentId });
    await createCheatingReport(db, studentId, { ...input, evidenceFileId: fileId });
    const f = (await getFile(db, fileId))!;
    expect(await canAccessFile(db, { role: "admin" }, f)).toBe(true);
    expect(await canAccessFile(db, { role: "supervisor", supervisorId: 1 }, f)).toBe(false);
    expect(await canAccessFile(db, { role: "student", studentId: otherStudentId }, f)).toBe(false);
  });

  test("a student can't attach someone else's upload", async () => {
    const db = testDb();
    const fileId = await storeFile(db, { kind: "evidence", mime: "image/png", data: TINY_PNG, createdByRole: "student", createdById: otherStudentId });
    expect(await createCheatingReport(db, studentId, { ...input, evidenceFileId: fileId })).toMatchObject({ ok: false });
  });
});
