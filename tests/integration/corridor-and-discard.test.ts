import { beforeEach, describe, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { resetDb, testDb } from "../helpers/db";
import { completePayload, makeReportWorld, TINY_PNG } from "../helpers/report-world";
import * as s from "@/lib/db/schema";
import { discardDraft, dutiesOf, getOrCreateDraft, getReport, listReportStatuses, saveDraft, saveSignature, submitReport } from "@/lib/db/repos/reports";
import { corridorDutiesOf, loadCorridor, saveCorridor } from "@/lib/db/repos/corridor";
import { applyAutoAssign, saveAssignment } from "@/lib/db/repos/roster";
import { exportCsv } from "@/lib/db/repos/export";

describe("corridor duty", () => {
  let w: Awaited<ReturnType<typeof makeReportWorld>>;
  let ma: number;
  let fc: number;
  beforeEach(async () => {
    await resetDb();
    w = await makeReportWorld();
    [{ id: ma }] = await testDb().insert(s.supervisors).values({ name: "Ma", gender: "M" }).$returningId();
    [{ id: fc }] = await testDb().insert(s.supervisors).values({ name: "Fc", gender: "F" }).$returningId();
  });

  test("one female and one male teacher per session, each shown with the other as partner", async () => {
    expect(await saveCorridor(testDb(), w.sessionId, "F", fc)).toEqual({ ok: true });
    expect(await saveCorridor(testDb(), w.sessionId, "M", ma)).toEqual({ ok: true });
    const mine = await corridorDutiesOf(testDb(), fc);
    expect(mine).toEqual([{ sessionId: w.sessionId, date: "2026-12-09", session: 1, start: "08:00", end: "10:00", gender: "F", partner: "Ma" }]);
    // choosing again replaces the teacher of that side
    [{ id: fc }] = await testDb().insert(s.supervisors).values({ name: "Fd", gender: "F" }).$returningId();
    await saveCorridor(testDb(), w.sessionId, "F", fc);
    expect((await loadCorridor(testDb())).map((c) => [c.gender, c.supervisorName]).sort()).toEqual([
      ["F", "Fd"],
      ["M", "Ma"],
    ]);
  });

  test("the wrong gender and a teacher already in a room are refused", async () => {
    expect(await saveCorridor(testDb(), w.sessionId, "M", fc)).toEqual({ ok: false, reason: "GENDER_MISMATCH" });
    expect(await saveCorridor(testDb(), w.sessionId, "F", w.fa)).toEqual({ ok: false, reason: "IN_A_ROOM" });
  });

  test("a corridor teacher can't be put in a room that session, and auto-assign skips them", async () => {
    await saveCorridor(testDb(), w.sessionId, "F", fc);
    expect(await saveAssignment(testDb(), w.sessionId, w.room3Id, fc)).toEqual({ ok: false, reason: "ON_CORRIDOR" });
    await saveAssignment(testDb(), w.sessionId, w.room3Id, null);
    await applyAutoAssign(testDb());
    const room3 = await testDb().select().from(s.supervisorAssignments).where(eq(s.supervisorAssignments.roomId, w.room3Id));
    expect(room3.map((a) => a.supervisorId)).toEqual([w.fb]);
  });

  test("clearing a corridor removes it, and the roster CSV lists corridor duties", async () => {
    await saveCorridor(testDb(), w.sessionId, "M", ma);
    expect(await exportCsv(testDb(), "roster")).toContain("2026-12-09,1,corridor (male),Ma");
    await saveCorridor(testDb(), w.sessionId, "M", null);
    expect(await loadCorridor(testDb())).toEqual([]);
  });
});

describe("clearing a draft report", () => {
  let w: Awaited<ReturnType<typeof makeReportWorld>>;
  beforeEach(async () => {
    await resetDb();
    w = await makeReportWorld();
  });

  test("only opening a report leaves the duty 'Not started'", async () => {
    await getOrCreateDraft(testDb(), w.sessionId, w.roomId, w.fa);
    expect((await dutiesOf(testDb(), w.fa))[0].status).toBe("not_started");
    expect((await listReportStatuses(testDb())).size).toBe(0);
  });

  test("an opened but empty report doesn't stop the admin clearing the duty", async () => {
    await getOrCreateDraft(testDb(), w.sessionId, w.roomId, w.fa);
    expect(await saveAssignment(testDb(), w.sessionId, w.roomId, null)).toEqual({ ok: true });
  });

  test("clearing erases everything and the duty is 'Not started' again", async () => {
    const r = await getOrCreateDraft(testDb(), w.sessionId, w.roomId, w.fa);
    const saved = await saveDraft(testDb(), r.id, w.fa, completePayload(w.nis, "9002"), r.version);
    await saveSignature(testDb(), r.id, w.fa, TINY_PNG);
    expect((await dutiesOf(testDb(), w.fa))[0].status).toBe("draft");

    expect(await discardDraft(testDb(), r.id, w.fa)).toEqual({ ok: true });
    const after = await getReport(testDb(), r.id);
    expect(after).toMatchObject({ status: "draft", actualStart: null, actualEnd: null, notes: "", checklist: {}, attendance: {}, signatureFileId: null });
    expect(after.version).toBeGreaterThan(saved.ok ? saved.version : 0);
    expect(await testDb().select().from(s.files)).toEqual([]);
    expect((await dutiesOf(testDb(), w.fa))[0].status).toBe("not_started");
    // a form still open with the old version gets a conflict instead of writing over the cleared report
    expect(await saveDraft(testDb(), r.id, w.fa, completePayload(w.nis), saved.ok ? saved.version : 0)).toMatchObject({ ok: false, conflict: true });
  });

  test("a submitted report can't be cleared", async () => {
    const r = await getOrCreateDraft(testDb(), w.sessionId, w.roomId, w.fa);
    await saveDraft(testDb(), r.id, w.fa, completePayload(w.nis), r.version);
    await saveSignature(testDb(), r.id, w.fa, TINY_PNG);
    expect((await submitReport(testDb(), r.id, w.fa)).ok).toBe(true);
    expect(await discardDraft(testDb(), r.id, w.fa)).toEqual({ ok: false, locked: true });
    expect((await getReport(testDb(), r.id)).status).toBe("submitted");
  });

  test("another invigilator can't clear it", async () => {
    const r = await getOrCreateDraft(testDb(), w.sessionId, w.roomId, w.fa);
    await expect(discardDraft(testDb(), r.id, w.fb)).rejects.toThrow();
  });
});
