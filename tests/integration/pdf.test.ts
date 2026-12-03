import { existsSync } from "node:fs";
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { PDFParse } from "pdf-parse";
import { resetDb, testDb } from "../helpers/db";
import { completePayload, makeReportWorld, TINY_PNG } from "../helpers/report-world";
import { getOrCreateDraft, saveDraft, saveSignature, submitReport } from "@/lib/db/repos/reports";
import { buildReportPdfData } from "@/lib/pdf/data";
import { renderReportPdf } from "@/lib/pdf/render";
import { loadSeedSources, SEED_DIR } from "@/lib/seed/sources";
import { seedAll } from "@/lib/db/repos/seed";
import { applyAutoAssign, loadAssignments } from "@/lib/db/repos/roster";
import { ensureDefaultSettings } from "@/lib/db/repos/settings";
import * as s from "@/lib/db/schema";

async function pageCount(buf: Buffer): Promise<number> {
  const p = new PDFParse({ data: new Uint8Array(buf) });
  const info = await p.getInfo();
  await p.destroy();
  return info.total;
}

async function pdfText(buf: Buffer): Promise<string> {
  const p = new PDFParse({ data: new Uint8Array(buf) });
  const t = await p.getText();
  await p.destroy();
  return t.text;
}

describe("PDF reports", () => {
  let reportId: number;
  beforeEach(async () => {
    await resetDb();
    const db = testDb();
    await ensureDefaultSettings(db);
    const w = await makeReportWorld();
    const r = await getOrCreateDraft(db, w.sessionId, w.roomId, w.fa);
    const p = completePayload(w.nis, "1101");
    p.notes = "Satu Chromebook dimulai ulang.";
    await saveDraft(db, r.id, w.fa, p, r.version);
    await saveSignature(db, r.id, w.fa, TINY_PNG);
    await submitReport(db, r.id, w.fa);
    reportId = r.id;
  });

  test("report data groups students and counts attendance", async () => {
    const d = await buildReportPdfData(testDb(), reportId);
    expect(d.groups.map((g) => [g.kelas, g.subject, g.registered, g.present, g.absent])).toEqual([
      ["9", "Biology", 2, 2, 0],
      ["11", "Biology", 2, 1, 1],
    ]);
    expect(d.totals).toEqual({ registered: 4, present: 3, absent: 1 });
    expect(d.absentList).toEqual([{ name: "Cia", className: "11A", reason: "Sakit" }]);
    expect(d.signature).not.toBeNull();
    expect(d.officerName).toBe("Muhammad Dhzuhri Agistian, S.Pd.");
  });

  test("renders both documents as one A4 PDF with the Indonesian wording", async () => {
    const d = await buildReportPdfData(testDb(), reportId);
    const buf = await renderReportPdf([d], "both");
    expect(buf.subarray(0, 4).toString()).toBe("%PDF");
    const text = await pdfText(buf);
    expect(text).toContain("BERITA ACARA PELAKSANAAN UJIAN");
    expect(text).toContain("LEMBAR KEHADIRAN PESERTA UJIAN");
    expect(text).toContain("SD-SMP-SMA");
    expect(text).toContain("PRIBADI");
    expect(text).not.toContain("SEKOLAH MENENGAH ATAS");
    expect(text).not.toContain("BOARDING SCHOOL");
    expect(text).toContain("Rabu, 9 Desember 2026");
    expect(text).toContain("Tidak Hadir");
    expect(text).toContain("Sakit");
    expect(text).toContain("Tidak berlaku");
    expect(text).toContain("Muhammad Dhzuhri Agistian, S.Pd.");
    expect(text).toContain("Satu Chromebook dimulai ulang.");
  });

  test("an unmarked draft doesn't claim that everyone was present", async () => {
    await resetDb();
    const db = testDb();
    await ensureDefaultSettings(db);
    const w = await makeReportWorld();
    const r = await getOrCreateDraft(db, w.sessionId, w.roomId, w.fa);
    const d = await buildReportPdfData(db, r.id);
    expect(d.allMarked).toBe(false);
    const text = await pdfText(await renderReportPdf([d], "berita"));
    expect(text).not.toContain("Semua peserta hadir.");
  });

  test("letterhead and footer follow the school's stationery", async () => {
    const d = await buildReportPdfData(testDb(), reportId);
    const text = await pdfText(await renderReportPdf([d], "berita"));
    expect(text).toContain("YAYASAN");
    expect(text).toContain("YENBU INDONESIA");
    expect(text).toContain("Jl. H. Alwi, Margonda Raya No. 229, Depok.");
    expect(text).toContain("Telp. (021) 7775460, 7775620");
    expect(text).toContain("info@pribadidepok.sch.id");
    expect(text).toContain("www.pribadidepok.sch.id");
    expect(text).toContain("WE DON'T JUST TEACH.... WE INSPIRE!");
    expect(text).toContain("Halaman 1");
  });

  test("the wordmark next to the logo can be changed in settings", async () => {
    await testDb().insert(s.settings).values({ key: "wordmark_small", value: "SMP-SMA" }).onDuplicateKeyUpdate({ set: { value: "SMP-SMA" } });
    const d = await buildReportPdfData(testDb(), reportId);
    const text = await pdfText(await renderReportPdf([d], "berita"));
    expect(text).toContain("SMP-SMA");
    expect(text).not.toContain("SD-SMP-SMA");
  });

  test("the letterhead and tagline can be changed in settings", async () => {
    await testDb().insert(s.settings).values({ key: "footer_tagline", value: "TOGETHER WE GROW" }).onDuplicateKeyUpdate({ set: { value: "TOGETHER WE GROW" } });
    const d = await buildReportPdfData(testDb(), reportId);
    const text = await pdfText(await renderReportPdf([d], "hadir"));
    expect(text).toContain("TOGETHER WE GROW");
    expect(text).not.toContain("WE DON'T JUST TEACH");
  });

  test("a day batch puts several reports in one file", async () => {
    const d = await buildReportPdfData(testDb(), reportId);
    const one = await pdfText(await renderReportPdf([d], "berita"));
    const two = await pdfText(await renderReportPdf([d, d], "berita"));
    const count = (s: string) => s.split("BERITA ACARA PELAKSANAAN UJIAN").length - 1;
    expect(count(one)).toBe(1);
    expect(count(two)).toBe(2);
  });
});

describe.skipIf(!existsSync(SEED_DIR))("page fit with the real rooms", () => {
  /** Submits a report for one room-session of the real data and returns its PDF data. */
  async function submitted(roomNumber: number, date: string, session: number, absent: number) {
    const db = testDb();
    const duty = (await loadAssignments(db)).find((a) => a.date === date && a.session === session && a.roomNumber === roomNumber)!;
    const draft = await getOrCreateDraft(db, duty.sessionId, duty.roomId, duty.supervisorId);
    const nis = draft.participants.flatMap((g) => g.students.map((x) => x.nis));
    const p = completePayload(nis);
    nis.slice(0, absent).forEach((n, i) => (p.attendance[n] = { status: "absent", reason: i % 2 ? "permission" : "sick", note: i === 0 ? "Demam sejak pagi" : null }));
    p.notes = "Ujian berjalan lancar. Satu Chromebook dimulai ulang pukul 08.40 tanpa kehilangan jawaban.";
    await saveDraft(db, draft.id, duty.supervisorId, p, draft.version);
    await saveSignature(db, draft.id, duty.supervisorId, TINY_PNG);
    await submitReport(db, draft.id, duty.supervisorId);
    return buildReportPdfData(db, draft.id);
  }

  beforeAll(async () => {
    await resetDb();
    await seedAll(testDb(), await loadSeedSources());
    await applyAutoAssign(testDb());
  });

  test("a 22-student attendance sheet fits on one page with the footer band", async () => {
    const d = await submitted(1, "2026-12-07", 1, 3); // room 1: grades 7 and 8, 22 students
    expect(d.totals.registered).toBe(22);
    expect(await pageCount(await renderReportPdf([d], "hadir"))).toBe(1);
  });

  test("a berita acara with absences and notes fits on one page", async () => {
    const d = await submitted(5, "2026-12-08", 1, 4);
    expect(await pageCount(await renderReportPdf([d], "berita"))).toBe(1);
  });

  test("both documents of one report are two pages", async () => {
    const d = await submitted(4, "2026-12-09", 2, 2);
    expect(await pageCount(await renderReportPdf([d], "both"))).toBe(2);
  });
});
