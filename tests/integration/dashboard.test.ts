import { existsSync } from "node:fs";
import { beforeAll, describe, expect, test } from "vitest";
import { resetDb, testDb } from "../helpers/db";
import { TINY_PNG } from "../helpers/report-world";
import { loadSeedSources, SEED_DIR } from "@/lib/seed/sources";
import { seedAll } from "@/lib/db/repos/seed";
import { applyAutoAssign, loadAssignments } from "@/lib/db/repos/roster";
import { getOrCreateDraft, saveDraft, saveSignature, submitReport } from "@/lib/db/repos/reports";
import { getDashboardStats, getSubmissionGrid } from "@/lib/db/repos/dashboard";
import { CHECKLIST } from "@/lib/checklist";
import type { DraftPayload } from "@/lib/domain/types";

describe.skipIf(!existsSync(SEED_DIR))("submission dashboard on the real data", () => {
  beforeAll(async () => {
    await resetDb();
    const db = testDb();
    await seedAll(db, await loadSeedSources());
    await applyAutoAssign(db);
    const a = await loadAssignments(db);
    const duty = (room: number) => a.find((x) => x.date === "2026-12-09" && x.session === 1 && x.roomNumber === room)!;
    const d2 = duty(2);
    // Room 2 has a started draft (a start time filled in); room 4 was only opened, so it is still "not started".
    const r2 = await getOrCreateDraft(db, d2.sessionId, d2.roomId, d2.supervisorId);
    await saveDraft(db, r2.id, d2.supervisorId, { actualStart: "08:05", actualEnd: null, attendance: {}, checklist: {}, notes: "", hasSignature: false }, r2.version);
    const d4 = duty(4);
    await getOrCreateDraft(db, d4.sessionId, d4.roomId, d4.supervisorId);
    const d3 = duty(3);
    const r3 = await getOrCreateDraft(db, d3.sessionId, d3.roomId, d3.supervisorId);
    const nis = r3.participants.flatMap((g) => g.students.map((s) => s.nis));
    const payload: DraftPayload = {
      actualStart: "08:00",
      actualEnd: "10:00",
      attendance: Object.fromEntries(nis.map((n, i) => [n, i === 0 ? { status: "absent", reason: "sick" } : { status: "present" }])),
      checklist: Object.fromEntries(CHECKLIST.map((c) => [c.key, "yes"])) as DraftPayload["checklist"],
      notes: "",
      hasSignature: false,
    };
    await saveDraft(db, r3.id, d3.supervisorId, payload, r3.version);
    await saveSignature(db, r3.id, d3.supervisorId, TINY_PNG);
    expect(await submitReport(db, r3.id, d3.supervisorId)).toMatchObject({ ok: true });
  });

  test("cells show not started, draft and submitted", async () => {
    const g = await getSubmissionGrid(testDb(), "2026-12-09");
    expect(g.sessions).toEqual([1, 2]);
    expect(g.rooms).toHaveLength(12);
    expect(g.cells["2-1"].status).toBe("draft");
    expect(g.cells["3-1"].status).toBe("submitted");
    expect(g.cells["4-1"]).toMatchObject({ needed: true, status: "not_started" });
    expect(g.cells["3-1"].supervisor).toBeTruthy();
  });

  test("room 1 needs a supervisor on Wednesday session 2 (grade 8 Global Perspective) but not on Friday", async () => {
    expect((await getSubmissionGrid(testDb(), "2026-12-09")).cells["1-2"].needed).toBe(true);
    expect((await getSubmissionGrid(testDb(), "2026-12-11")).cells["1-1"].needed).toBe(false);
  });

  test("stats for the day", async () => {
    const st = await getDashboardStats(testDb(), "2026-12-09");
    expect(st.needed).toBe(24);
    expect(st.submitted).toBe(1);
    expect(st.draft).toBe(1);
    expect(st.notStarted).toBe(22);
    expect(st.attendancePct).toBe(95); // 19 of 20 in the submitted room
  });
});
