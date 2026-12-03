import { beforeEach, describe, expect, test } from "vitest";
import { resetDb, testDb } from "../helpers/db";
import { completePayload, makeReportWorld, TINY_PNG } from "../helpers/report-world";
import { getOrCreateDraft, saveDraft, saveSignature, submitReport } from "@/lib/db/repos/reports";
import { absenceOverview, listAbsences } from "@/lib/db/repos/absences";
import { exportCsv } from "@/lib/db/repos/export";
import Papa from "papaparse";

describe("absence recap", () => {
  let w: Awaited<ReturnType<typeof makeReportWorld>>;

  beforeEach(async () => {
    await resetDb();
    const db = testDb();
    w = await makeReportWorld();
    // Room 2 (Fa): a draft in progress, one student absent with a reason and a note.
    const r2 = await getOrCreateDraft(db, w.sessionId, w.roomId, w.fa);
    const p2 = completePayload(w.nis.slice(0, 4), "1101");
    p2.attendance["1101"] = { status: "absent", reason: "sick", note: "Demam sejak pagi" };
    await saveDraft(db, r2.id, w.fa, p2, r2.version);
    // Room 3 (Fb): a submitted report, its only student absent for "other".
    const r3 = await getOrCreateDraft(db, w.sessionId, w.room3Id, w.fb);
    const p3 = completePayload(["1103"], "1103");
    p3.attendance["1103"] = { status: "absent", reason: "other", note: "Family event" };
    await saveDraft(db, r3.id, w.fb, p3, r3.version);
    await saveSignature(db, r3.id, w.fb, TINY_PNG);
    expect(await submitReport(db, r3.id, w.fb)).toMatchObject({ ok: true });
  });

  test("lists every absent student with room, subject, reason, note and who reported it", async () => {
    const rows = await listAbsences(testDb());
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      date: "2026-12-09",
      session: 1,
      roomNumber: 2,
      homeroom: "11A",
      nis: "1101",
      className: "11A",
      subject: "Biology",
      reason: "sick",
      note: "Demam sejak pagi",
      supervisor: "Fa",
      reportStatus: "draft",
    });
    expect(rows[1]).toMatchObject({ roomNumber: 3, nis: "1103", reason: "other", note: "Family event", supervisor: "Fb", reportStatus: "submitted" });
  });

  test("present students are not in the list", async () => {
    expect((await listAbsences(testDb())).map((r) => r.nis).sort()).toEqual(["1101", "1103"]);
  });

  test("the overview counts registered, present, absent and reports for each session", async () => {
    const ov = await absenceOverview(testDb());
    expect(ov).toHaveLength(1);
    expect(ov[0]).toMatchObject({
      date: "2026-12-09",
      session: 1,
      neededRooms: 2,
      submitted: 1,
      drafts: 1,
      registered: 5,
      present: 3,
      absent: 2,
      notMarked: 0,
    });
  });

  test("students not yet marked are counted as not marked, not as absent", async () => {
    const db = testDb();
    await resetDb();
    const w2 = await makeReportWorld();
    await getOrCreateDraft(db, w2.sessionId, w2.roomId, w2.fa); // opened, nobody marked
    const ov = await absenceOverview(db);
    // only opened: not a draft yet
    expect(ov[0]).toMatchObject({ registered: 5, present: 0, absent: 0, notMarked: 5, drafts: 0, submitted: 0 });
  });

  test("the CSV export has one row per absent student", async () => {
    const csv = await exportCsv(testDb(), "absences");
    const rows = Papa.parse<Record<string, string>>(csv.replace(/^﻿/, ""), { header: true, skipEmptyLines: true }).data;
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ date: "2026-12-09", session: "1", room: "2", nis: "1101", subject: "Biology", reason: "sick", note: "Demam sejak pagi", invigilator: "Fa", report_status: "draft" });
  });
});
