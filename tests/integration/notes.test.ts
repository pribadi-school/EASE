import { beforeEach, describe, expect, test } from "vitest";
import { resetDb, testDb } from "../helpers/db";
import { completePayload, makeReportWorld, TINY_PNG } from "../helpers/report-world";
import { getOrCreateDraft, saveDraft, saveSignature, submitReport } from "@/lib/db/repos/reports";
import { listReportNotes } from "@/lib/db/repos/notes";

describe("report notes for the exam officer", () => {
  beforeEach(async () => {
    await resetDb();
  });

  test("lists every report with a note, with invigilator, room, session, date and subjects", async () => {
    const db = testDb();
    const w = await makeReportWorld();
    // Room 3 (Fb): submitted, with a note.
    const r3 = await getOrCreateDraft(db, w.sessionId, w.room3Id, w.fb);
    await saveDraft(db, r3.id, w.fb, { ...completePayload(["1103"]), notes: "  Projector failed at 08:20.\nFixed by 08:30.  " }, r3.version);
    await saveSignature(db, r3.id, w.fb, TINY_PNG);
    expect(await submitReport(db, r3.id, w.fb)).toMatchObject({ ok: true });
    // Room 2 (Fa): a draft with a note.
    const r2 = await getOrCreateDraft(db, w.sessionId, w.roomId, w.fa);
    await saveDraft(db, r2.id, w.fa, { ...completePayload(w.nis), notes: "Ana came 10 minutes late." }, r2.version);

    const notes = await listReportNotes(db);
    expect(notes).toHaveLength(2);
    expect(notes[0]).toMatchObject({
      date: "2026-12-09",
      session: 1,
      start: "08:00",
      end: "10:00",
      roomNumber: 2,
      homeroom: "11A",
      roomGender: "PUTRI",
      invigilator: "Fa",
      status: "draft",
      submittedAt: null,
      subjects: "Grade 9: Biology; Grade 11: Biology",
      notes: "Ana came 10 minutes late.",
    });
    expect(notes[1]).toMatchObject({ roomNumber: 3, invigilator: "Fb", status: "submitted", subjects: "Grade 11: Biology", notes: "Projector failed at 08:20.\nFixed by 08:30." });
    expect(notes[1].submittedAt).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });

  test("reports with no note, or only spaces, are left out", async () => {
    const db = testDb();
    const w = await makeReportWorld();
    const r2 = await getOrCreateDraft(db, w.sessionId, w.roomId, w.fa);
    await saveDraft(db, r2.id, w.fa, { ...completePayload(w.nis), notes: "   " }, r2.version);
    await getOrCreateDraft(db, w.sessionId, w.room3Id, w.fb); // opened, nothing written
    expect(await listReportNotes(db)).toEqual([]);
  });
});
