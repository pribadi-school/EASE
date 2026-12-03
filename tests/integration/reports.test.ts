import { beforeEach, describe, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { resetDb, testDb } from "../helpers/db";
import { completePayload, makeReportWorld, TINY_PNG } from "../helpers/report-world";
import * as s from "@/lib/db/schema";
import { getOrCreateDraft, getReport, saveDraft, saveSignature, submitReport, unlockReport } from "@/lib/db/repos/reports";
import { ForbiddenError } from "@/lib/errors";

describe("exam reports", () => {
  let w: Awaited<ReturnType<typeof makeReportWorld>>;
  beforeEach(async () => {
    await resetDb();
    w = await makeReportWorld();
  });

  test("opening a duty creates one draft with the room's participants grouped by subject and time", async () => {
    const a = await getOrCreateDraft(testDb(), w.sessionId, w.roomId, w.fa);
    const b = await getOrCreateDraft(testDb(), w.sessionId, w.roomId, w.fa);
    expect(a.id).toBe(b.id);
    expect(a.status).toBe("draft");
    expect(a.participants.map((g) => [g.grades, g.end, g.students.map((x) => x.nis)])).toEqual([
      [[9], "09:30", ["9001", "9002"]],
      [[11], "10:00", ["1101", "1102"]],
    ]);
  });

  test("a supervisor can't open a duty that isn't theirs", async () => {
    await expect(getOrCreateDraft(testDb(), w.sessionId, w.roomId, w.fb)).rejects.toBeInstanceOf(ForbiddenError);
  });

  test("saving stores attendance and bumps the version", async () => {
    const r = await getOrCreateDraft(testDb(), w.sessionId, w.roomId, w.fa);
    const res = await saveDraft(testDb(), r.id, w.fa, completePayload(w.nis, "1101"), r.version);
    expect(res).toMatchObject({ ok: true, version: r.version + 1 });
    const again = await getReport(testDb(), r.id);
    expect(again.attendance["1101"]).toEqual({ status: "absent", reason: "sick", note: null });
    expect(again.attendance["9001"]).toMatchObject({ status: "present" });
    expect(again.checklist.live_caption).toBe("na");
  });

  test("a stale save from a second device is refused and doesn't overwrite", async () => {
    const r = await getOrCreateDraft(testDb(), w.sessionId, w.roomId, w.fa);
    const first = completePayload(w.nis);
    first.notes = "from phone";
    const second = completePayload(w.nis);
    second.notes = "from chromebook";
    expect(await saveDraft(testDb(), r.id, w.fa, first, r.version)).toMatchObject({ ok: true });
    const res = await saveDraft(testDb(), r.id, w.fa, second, r.version);
    expect(res).toMatchObject({ ok: false, conflict: true });
    expect((await getReport(testDb(), r.id)).notes).toBe("from phone");
  });

  test("another supervisor can't save into this report", async () => {
    const r = await getOrCreateDraft(testDb(), w.sessionId, w.roomId, w.fa);
    await expect(saveDraft(testDb(), r.id, w.fb, completePayload(w.nis), r.version)).rejects.toBeInstanceOf(ForbiddenError);
  });

  test("students from other rooms in the payload are ignored", async () => {
    const r = await getOrCreateDraft(testDb(), w.sessionId, w.roomId, w.fa);
    const p = completePayload([...w.nis, "1103"]);
    await saveDraft(testDb(), r.id, w.fa, p, r.version);
    expect(Object.keys((await getReport(testDb(), r.id)).attendance).sort()).toEqual([...w.nis].sort());
  });

  test("submit needs a signature, then locks the report; submitting twice is harmless", async () => {
    const db = testDb();
    const r = await getOrCreateDraft(db, w.sessionId, w.roomId, w.fa);
    const saved = await saveDraft(db, r.id, w.fa, completePayload(w.nis, "9002"), r.version);
    expect(await submitReport(db, r.id, w.fa)).toEqual({ ok: false, gap: "signature" });
    await saveSignature(db, r.id, w.fa, TINY_PNG);
    const first = await submitReport(db, r.id, w.fa);
    expect(first).toMatchObject({ ok: true });
    const second = await submitReport(db, r.id, w.fa);
    expect(second).toEqual(first);
    const after = await saveDraft(db, r.id, w.fa, completePayload(w.nis), saved.ok ? saved.version : 0);
    expect(after).toEqual({ ok: false, locked: true });
  });

  test("submit refuses while a student is unmarked", async () => {
    const db = testDb();
    const r = await getOrCreateDraft(db, w.sessionId, w.roomId, w.fa);
    const p = completePayload(w.nis);
    delete p.attendance["1102"];
    await saveDraft(db, r.id, w.fa, p, r.version);
    await saveSignature(db, r.id, w.fa, TINY_PNG);
    expect(await submitReport(db, r.id, w.fa)).toEqual({ ok: false, gap: "attendance", ref: "1102" });
  });

  test("a new signature replaces the old file", async () => {
    const db = testDb();
    const r = await getOrCreateDraft(db, w.sessionId, w.roomId, w.fa);
    await saveSignature(db, r.id, w.fa, TINY_PNG);
    const id2 = await saveSignature(db, r.id, w.fa, TINY_PNG);
    expect(await db.select({ id: s.files.id }).from(s.files)).toEqual([{ id: id2 }]);
  });

  test("admin unlock returns a submitted report to draft", async () => {
    const db = testDb();
    const r = await getOrCreateDraft(db, w.sessionId, w.roomId, w.fa);
    await saveDraft(db, r.id, w.fa, completePayload(w.nis), r.version);
    await saveSignature(db, r.id, w.fa, TINY_PNG);
    await submitReport(db, r.id, w.fa);
    await unlockReport(db, r.id);
    const [row] = await db.select().from(s.examReports).where(eq(s.examReports.id, r.id));
    expect(row.status).toBe("draft");
    expect(row.unlockedCount).toBe(1);
  });
});

describe("lost responses, frozen reports and bad data", () => {
  let w: Awaited<ReturnType<typeof makeReportWorld>>;
  beforeEach(async () => {
    await resetDb();
    w = await makeReportWorld();
  });

  test("retrying a save whose response was lost applies the newer edits instead of conflicting", async () => {
    const db = testDb();
    const r = await getOrCreateDraft(db, w.sessionId, w.roomId, w.fa);
    const first = completePayload(w.nis);
    first.notes = "first";
    expect(await saveDraft(db, r.id, w.fa, first, r.version, "save-A")).toMatchObject({ ok: true, version: r.version + 1 });
    // the client never saw that answer, so it retries with the same id and base version, now with more edits
    const later = completePayload(w.nis, "1101");
    later.notes = "first and more";
    expect(await saveDraft(db, r.id, w.fa, later, r.version, "save-A")).toMatchObject({ ok: true, version: r.version + 2 });
    const now = await getReport(db, r.id);
    expect(now.notes).toBe("first and more");
    expect(now.attendance["1101"].status).toBe("absent");
  });

  test("a stale save with a different id still conflicts", async () => {
    const db = testDb();
    const r = await getOrCreateDraft(db, w.sessionId, w.roomId, w.fa);
    await saveDraft(db, r.id, w.fa, completePayload(w.nis), r.version, "phone-1");
    expect(await saveDraft(db, r.id, w.fa, completePayload(w.nis), r.version, "chromebook-1")).toMatchObject({ ok: false, conflict: true });
  });

  test("a submitted report keeps its students after one is moved to another room", async () => {
    const db = testDb();
    const r = await getOrCreateDraft(db, w.sessionId, w.roomId, w.fa);
    await saveDraft(db, r.id, w.fa, completePayload(w.nis, "1101"), r.version);
    await saveSignature(db, r.id, w.fa, TINY_PNG);
    await submitReport(db, r.id, w.fa);
    await db.update(s.students).set({ roomId: w.room3Id }).where(eq(s.students.nis, "1101"));
    const after = await getReport(db, r.id);
    expect(after.participants.flatMap((g) => g.students.map((x) => x.nis)).sort()).toEqual([...w.nis].sort());
    expect(after.attendance["1101"]).toMatchObject({ status: "absent", reason: "sick" });
  });

  test("a damaged checklist value doesn't break the report", async () => {
    const db = testDb();
    const r = await getOrCreateDraft(db, w.sessionId, w.roomId, w.fa);
    await db.update(s.examReports).set({ checklist: "{not json" }).where(eq(s.examReports.id, r.id));
    expect((await getReport(db, r.id)).checklist).toEqual({});
  });

  test("tampered payload values are not stored", async () => {
    const db = testDb();
    const r = await getOrCreateDraft(db, w.sessionId, w.roomId, w.fa);
    const bad = { ...completePayload(w.nis), checklist: { exam_card: "yes", hacked: "x".repeat(100000) }, attendance: { "9001": { status: "teleported" } } };
    expect(await saveDraft(db, r.id, w.fa, bad as never, r.version)).toMatchObject({ ok: true });
    const now = await getReport(db, r.id);
    expect(now.checklist).toEqual({ exam_card: "yes" });
    expect(now.attendance["9001"]).toMatchObject({ status: null });
  });
});
