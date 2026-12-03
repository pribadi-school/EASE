import { existsSync } from "node:fs";
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import { and, eq } from "drizzle-orm";
import { resetDb, testDb } from "../helpers/db";
import * as s from "@/lib/db/schema";
import { loadSeedSources, SEED_DIR } from "@/lib/seed/sources";
import { seedAll } from "@/lib/db/repos/seed";
import { loadDomain } from "@/lib/db/repos/domain";
import { autoAssign, loadByGroup, validateAssignment } from "@/lib/domain/roster";
import { neededRoomSessions } from "@/lib/domain/participants";
import { applyAutoAssign, loadAssignments, saveAssignment } from "@/lib/db/repos/roster";

describe.skipIf(!existsSync(SEED_DIR))("roster on the real data", () => {
  beforeAll(async () => {
    await resetDb();
    await seedAll(testDb(), await loadSeedSources());
  });

  test("auto-assign covers all 112 duties: F 3–4 each (48), M 4–5 each (64)", async () => {
    const d = await loadDomain(testDb());
    const needed = neededRoomSessions(d.rooms, d.students, d.timetable);
    const out = autoAssign(needed, d.rooms, d.supervisors, []);
    expect(out).toHaveLength(112);
    const load = loadByGroup(out, d.supervisors);
    expect(load.F.map((x) => x.count).every((c) => c === 3 || c === 4)).toBe(true);
    expect(load.M.map((x) => x.count).every((c) => c === 4 || c === 5)).toBe(true);
    expect(load.F.reduce((a, x) => a + x.count, 0)).toBe(48);
    expect(load.M.reduce((a, x) => a + x.count, 0)).toBe(64);
    expect(load.spread).toEqual({ F: 1, M: 1 });
    for (const a of out) expect(validateAssignment(a, out.filter((o) => o !== a), d.rooms, d.supervisors)).toBeNull();
  });
});

describe("roster repository", () => {
  let ids: { s1: number; s2: number; r1: number; r2: number; boys: number; fa: number; fb: number; ma: number };

  beforeEach(async () => {
    await resetDb();
    const db = testDb();
    const [p] = await db.insert(s.examPeriods).values({ name: "A-EASE 1", semester: 1, academicYear: "2026/2027", startDate: "2026-12-07", endDate: "2026-12-11" }).$returningId();
    const room = (number: number, gender: "PUTRI" | "PUTRA") => db.insert(s.rooms).values({ periodId: p.id, number, name: `Ruang ${number}`, capacity: 20, homeroomClass: "9A", gender }).$returningId();
    const [[r1], [r2], [boys]] = await Promise.all([room(1, "PUTRI"), room(2, "PUTRI"), room(6, "PUTRA")]);
    const [day] = await db.insert(s.examDays).values({ periodId: p.id, date: "2026-12-07" }).$returningId();
    const [s1] = await db.insert(s.sessions).values({ dayId: day.id, number: 1, defaultStart: "08:00", defaultEnd: "10:00" }).$returningId();
    const [s2] = await db.insert(s.sessions).values({ dayId: day.id, number: 2, defaultStart: "10:30", defaultEnd: "12:00" }).$returningId();
    const sup = (name: string, gender: "F" | "M") => db.insert(s.supervisors).values({ name, gender }).$returningId();
    const [[fa], [fb], [ma]] = await Promise.all([sup("Fa", "F"), sup("Fb", "F"), sup("Ma", "M")]);
    ids = { s1: s1.id, s2: s2.id, r1: r1.id, r2: r2.id, boys: boys.id, fa: fa.id, fb: fb.id, ma: ma.id };
  });

  test("saving a supervisor into a second room in the same session is refused", async () => {
    expect(await saveAssignment(testDb(), ids.s1, ids.r1, ids.fa)).toEqual({ ok: true });
    expect(await saveAssignment(testDb(), ids.s1, ids.r2, ids.fa)).toEqual({ ok: false, reason: "DOUBLE_BOOKED" });
  });

  test("a male supervisor can't be saved into a girls' room", async () => {
    expect(await saveAssignment(testDb(), ids.s1, ids.r1, ids.ma)).toEqual({ ok: false, reason: "GENDER_MISMATCH" });
  });

  test("reassigning moves an existing draft to the new supervisor", async () => {
    const db = testDb();
    await saveAssignment(db, ids.s1, ids.r1, ids.fa);
    await db.insert(s.examReports).values({ sessionId: ids.s1, roomId: ids.r1, supervisorId: ids.fa });
    expect(await saveAssignment(db, ids.s1, ids.r1, ids.fb)).toEqual({ ok: true });
    const [rep] = await db.select().from(s.examReports).where(and(eq(s.examReports.sessionId, ids.s1), eq(s.examReports.roomId, ids.r1)));
    expect(rep.supervisorId).toBe(ids.fb);
  });

  test("a submitted report locks its duty", async () => {
    const db = testDb();
    await saveAssignment(db, ids.s1, ids.r1, ids.fa);
    await db.insert(s.examReports).values({ sessionId: ids.s1, roomId: ids.r1, supervisorId: ids.fa, status: "submitted" });
    expect(await saveAssignment(db, ids.s1, ids.r1, ids.fb)).toEqual({ ok: false, reason: "REPORT_SUBMITTED" });
    expect(await saveAssignment(db, ids.s1, ids.r1, null)).toEqual({ ok: false, reason: "REPORT_SUBMITTED" });
  });

  test("clearing a cell removes the duty", async () => {
    const db = testDb();
    await saveAssignment(db, ids.s1, ids.r1, ids.fa);
    expect(await saveAssignment(db, ids.s1, ids.r1, null)).toEqual({ ok: true });
    expect(await loadAssignments(db)).toEqual([]);
  });

  test("applyAutoAssign only fills empty needed cells", async () => {
    const db = testDb();
    const res = await applyAutoAssign(db);
    expect(res.added).toBe(0); // no students or timetable here, so nothing is needed
  });
});

describe("reassigning a draft", () => {
  test("clears the previous supervisor's signature and bumps the version", async () => {
    await resetDb();
    const { makeReportWorld, TINY_PNG } = await import("../helpers/report-world");
    const { getOrCreateDraft, saveSignature } = await import("@/lib/db/repos/reports");
    const db = testDb();
    const w = await makeReportWorld();
    const r = await getOrCreateDraft(db, w.sessionId, w.roomId, w.fa);
    await saveSignature(db, r.id, w.fa, TINY_PNG);
    const [extra] = await db.insert(s.supervisors).values({ name: "Fc", gender: "F" }).$returningId();
    expect(await saveAssignment(db, w.sessionId, w.roomId, extra.id)).toEqual({ ok: true });
    const [rep] = await db.select().from(s.examReports).where(eq(s.examReports.id, r.id));
    expect(rep).toMatchObject({ supervisorId: extra.id, signatureFileId: null, version: r.version + 1 });
    expect(await db.select().from(s.files)).toHaveLength(0);
  });
});
