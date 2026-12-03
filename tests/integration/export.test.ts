import { existsSync } from "node:fs";
import { beforeAll, describe, expect, test } from "vitest";
import Papa from "papaparse";
import { resetDb, testDb } from "../helpers/db";
import { completePayload, makeReportWorld, TINY_PNG } from "../helpers/report-world";
import { loadSeedSources, SEED_DIR } from "@/lib/seed/sources";
import { seedAll } from "@/lib/db/repos/seed";
import { exportCsv } from "@/lib/db/repos/export";
import { getOrCreateDraft, saveDraft, saveSignature, submitReport } from "@/lib/db/repos/reports";

describe.skipIf(!existsSync(SEED_DIR))("participants export on the real data", () => {
  beforeAll(async () => {
    await resetDb();
    await seedAll(testDb(), await loadSeedSources());
  });

  test("starts with a BOM and the header, then one line per student", async () => {
    const csv = await exportCsv(testDb(), "participants");
    expect(csv.startsWith("﻿nis,name,class,level,grade,room,email\r\n")).toBe(true);
    const rows = Papa.parse(csv.replace(/^﻿/, ""), { header: true, skipEmptyLines: true }).data;
    expect(rows).toHaveLength(229);
  });
});

describe("attendance and reports export", () => {
  beforeAll(async () => {
    await resetDb();
    const db = testDb();
    const w = await makeReportWorld();
    const r = await getOrCreateDraft(db, w.sessionId, w.roomId, w.fa);
    const p = completePayload(w.nis, "1101");
    p.notes = 'Said "hello", then left';
    await saveDraft(db, r.id, w.fa, p, r.version);
    await saveSignature(db, r.id, w.fa, TINY_PNG);
    await submitReport(db, r.id, w.fa);
  });

  test("attendance has one row per student with subject and reason", async () => {
    const rows = Papa.parse<Record<string, string>>((await exportCsv(testDb(), "attendance")).replace(/^﻿/, ""), { header: true, skipEmptyLines: true }).data;
    expect(rows).toHaveLength(4);
    expect(rows.find((r) => r.nis === "1101")).toMatchObject({ date: "2026-12-09", session: "1", room: "2", subject: "Biology", status: "absent", reason: "sick" });
  });

  test("reports export quotes notes with commas and quotes", async () => {
    const rows = Papa.parse<Record<string, string>>((await exportCsv(testDb(), "reports")).replace(/^﻿/, ""), { header: true, skipEmptyLines: true }).data;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: "submitted", registered: "4", present: "3", absent: "1", notes: 'Said "hello", then left' });
  });
});
