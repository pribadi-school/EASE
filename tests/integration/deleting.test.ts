import { beforeEach, describe, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { resetDb, testDb } from "../helpers/db";
import { completePayload, makeReportWorld, TINY_PNG } from "../helpers/report-world";
import * as s from "@/lib/db/schema";
import { deleteSubject } from "@/lib/db/repos/subjects";
import { deleteStudent, findStudentByEmail, listStudents, saveStudent } from "@/lib/db/repos/students";
import { deleteSupervisor, findActiveSupervisor, listSupervisors, saveSupervisor } from "@/lib/db/repos/supervisors";
import { getOrCreateDraft, getReport, saveDraft, saveSignature, submitReport } from "@/lib/db/repos/reports";
import { saveExamText, savePointers, listSubjectInfo } from "@/lib/db/repos/rules";
import { saveCorridor } from "@/lib/db/repos/corridor";
import { loadDomain } from "@/lib/db/repos/domain";
import { applySupervisorImport } from "@/lib/db/repos/imports";

describe("deleting subjects, students and invigilators", () => {
  let w: Awaited<ReturnType<typeof makeReportWorld>>;
  beforeEach(async () => {
    await resetDb();
    w = await makeReportWorld();
  });

  const submitRoom2 = async () => {
    const r = await getOrCreateDraft(testDb(), w.sessionId, w.roomId, w.fa);
    await saveDraft(testDb(), r.id, w.fa, completePayload(w.nis), r.version);
    await saveSignature(testDb(), r.id, w.fa, TINY_PNG);
    expect((await submitReport(testDb(), r.id, w.fa)).ok).toBe(true);
    return r.id;
  };

  test("a subject goes with its timetable entries, exam information and pointer link; cheating reports stay", async () => {
    const [bio] = await listSubjectInfo(testDb());
    await saveExamText(testDb(), bio.subjectId, "Exam password code: X");
    await savePointers(testDb(), [{ subjectId: bio.subjectId, url: "https://drive.google.com/bio" }]);
    const [stu] = await testDb().select().from(s.students).where(eq(s.students.nis, "9001"));
    await testDb().insert(s.cheatingReports).values({ reporterStudentId: stu.id, subjectId: bio.subjectId, examDate: "2026-12-09", description: "Someone had notes" });
    const reportId = await submitRoom2();

    expect(await deleteSubject(testDb(), bio.subjectId)).toEqual({ ok: true, timetable: 2 });
    expect(await testDb().select().from(s.subjects)).toEqual([]);
    expect(await testDb().select().from(s.timetableEntries)).toEqual([]);
    expect(await testDb().select().from(s.examRules)).toEqual([]);
    expect(await testDb().select().from(s.pointers)).toEqual([]);
    const [cr] = await testDb().select().from(s.cheatingReports);
    expect(cr).toMatchObject({ subjectId: null, description: "Someone had notes" });
    // the submitted report still has its frozen participants and attendance
    const r = await getReport(testDb(), reportId);
    expect(r.participants.flatMap((g) => g.students.map((x) => x.nis))).toEqual(w.nis);
    expect(Object.keys(r.attendance)).toHaveLength(4);
  });

  test("an invigilator's room and corridor duties go with them; reports they only opened go too", async () => {
    await testDb().insert(s.supervisors).values({ name: "Fz", gender: "F" });
    const [fz] = await testDb().select().from(s.supervisors).where(eq(s.supervisors.name, "Fz"));
    await saveCorridor(testDb(), w.sessionId, "F", fz.id);
    await getOrCreateDraft(testDb(), w.sessionId, w.room3Id, w.fb); // opened, nothing filled in
    expect(await deleteSupervisor(testDb(), w.fb)).toEqual({ ok: true, removedDuties: 1, keptReports: 0 });
    expect(await deleteSupervisor(testDb(), fz.id)).toEqual({ ok: true, removedDuties: 1, keptReports: 0 });
    expect((await testDb().select().from(s.supervisors)).map((x) => x.name)).toEqual(["Fa"]);
    expect(await testDb().select().from(s.corridorDuties)).toEqual([]);
    expect((await testDb().select().from(s.examReports)).length).toBe(0);
  });

  test("an invigilator with a submitted report is hidden everywhere but the report keeps their name; adding the name back restores them", async () => {
    const reportId = await submitRoom2();
    expect(await deleteSupervisor(testDb(), w.fa)).toEqual({ ok: true, removedDuties: 1, keptReports: 1 });
    expect((await listSupervisors(testDb())).map((x) => x.name)).toEqual(["Fb"]);
    expect((await listSupervisors(testDb(), { includeDeleted: true })).map((x) => x.name)).toEqual(["Fa", "Fb"]);
    expect((await loadDomain(testDb())).supervisors.map((x) => x.name)).toEqual(["Fb"]);
    expect(await findActiveSupervisor(testDb(), w.fa)).toBeNull();
    expect(await getReport(testDb(), reportId)).toMatchObject({ supervisorName: "Fa", status: "submitted" });

    expect(await saveSupervisor(testDb(), { name: "Fa", gender: "F", isActive: true })).toEqual({ ok: true, id: w.fa });
    expect(await findActiveSupervisor(testDb(), w.fa)).not.toBeNull();
  });

  test("importing the invigilator list brings a deleted invigilator back", async () => {
    await submitRoom2();
    await deleteSupervisor(testDb(), w.fa);
    await applySupervisorImport(testDb(), [{ name: "Fa", gender: "F" }]);
    expect(await findActiveSupervisor(testDb(), w.fa)).not.toBeNull();
  });

  test("a student in a submitted report is kept for it but taken off every list, room and sign-in; the same NIS brings them back", async () => {
    const reportId = await submitRoom2();
    const [ana] = await testDb().select().from(s.students).where(eq(s.students.nis, "9001"));
    await testDb().update(s.students).set({ email: "ana@pribadidepok.sch.id" }).where(eq(s.students.id, ana.id));

    expect(await deleteStudent(testDb(), ana.id)).toEqual({ ok: true, archived: true });
    expect((await listStudents(testDb())).map((x) => x.nis)).not.toContain("9001");
    expect(await findStudentByEmail(testDb(), "ana@pribadidepok.sch.id")).toBeNull();
    expect((await loadDomain(testDb())).students.map((x) => x.nis)).not.toContain("9001");
    // the submitted report still shows her and her attendance
    const r = await getReport(testDb(), reportId);
    expect(r.attendance["9001"]).toMatchObject({ status: "present" });

    const back = await saveStudent(testDb(), { nis: "9001", name: "Ana", email: null, className: "9A", roomId: w.roomId });
    expect(back).toEqual({ ok: true, id: ana.id });
    expect((await listStudents(testDb())).map((x) => x.nis)).toContain("9001");
  });
});
