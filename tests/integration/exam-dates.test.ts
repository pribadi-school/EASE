import { beforeEach, describe, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { resetDb, testDb } from "../helpers/db";
import * as s from "@/lib/db/schema";
import { changeExamDates, listDays } from "@/lib/db/repos/timetable";
import { applyTimetableImport } from "@/lib/db/repos/imports";
import { loadAssignments } from "@/lib/db/repos/roster";
import { activePeriod } from "@/lib/db/repos/rooms";

async function world() {
  const db = testDb();
  const [p] = await db.insert(s.examPeriods).values({ name: "A-EASE 1", semester: 1, academicYear: "2026/2027", startDate: "2026-12-07", endDate: "2026-12-09" }).$returningId();
  const [room] = await db.insert(s.rooms).values({ periodId: p.id, number: 1, name: "Ruang 1", capacity: 20, homeroomClass: "7A", gender: "PUTRI" }).$returningId();
  const [sup] = await db.insert(s.supervisors).values({ name: "Fa", gender: "F" }).$returningId();
  const [bio] = await db.insert(s.subjects).values({ name: "Biology" }).$returningId();
  const days: number[] = [];
  const sessionIds: number[] = [];
  for (const date of ["2026-12-07", "2026-12-08", "2026-12-09"]) {
    const [d] = await db.insert(s.examDays).values({ periodId: p.id, date }).$returningId();
    const [ses] = await db.insert(s.sessions).values({ dayId: d.id, number: 1, defaultStart: "08:00", defaultEnd: "10:00" }).$returningId();
    await db.insert(s.timetableEntries).values({ sessionId: ses.id, grade: 7, subjectId: bio.id, startTime: "08:00", endTime: "10:00" });
    days.push(d.id);
    sessionIds.push(ses.id);
  }
  await db.insert(s.supervisorAssignments).values({ sessionId: sessionIds[0], roomId: room.id, supervisorId: sup.id });
  return { periodId: p.id, roomId: room.id, sup: sup.id, days, sessionIds };
}

describe("changing exam dates", () => {
  beforeEach(resetDb);

  test("moving the whole week by one day works even though neighbouring days swap dates", async () => {
    const w = await world();
    const res = await changeExamDates(testDb(), [
      { dayId: w.days[0], date: "2026-12-08" },
      { dayId: w.days[1], date: "2026-12-09" },
      { dayId: w.days[2], date: "2026-12-10" },
    ]);
    expect(res).toEqual({ ok: true });
    expect((await listDays(testDb())).map((d) => d.date)).toEqual(["2026-12-08", "2026-12-09", "2026-12-10"]);
    const [p] = await testDb().select().from(s.examPeriods).where(eq(s.examPeriods.id, w.periodId));
    expect([p.startDate, p.endDate]).toEqual(["2026-12-08", "2026-12-10"]);
  });

  test("the roster and timetable follow the day to its new date", async () => {
    const w = await world();
    await changeExamDates(testDb(), [{ dayId: w.days[0], date: "2026-12-20" }]);
    const a = await loadAssignments(testDb());
    expect(a).toHaveLength(1);
    expect(a[0].date).toBe("2026-12-20");
  });

  test("two days on one date are refused and nothing changes", async () => {
    const w = await world();
    const res = await changeExamDates(testDb(), [{ dayId: w.days[0], date: "2026-12-08" }]);
    expect(res).toEqual({ ok: false, message: "Two exam days can't be on the same date (2026-12-08)." });
    expect((await listDays(testDb())).map((d) => d.date)).toEqual(["2026-12-07", "2026-12-08", "2026-12-09"]);
  });

  test("a date that isn't a real date is refused", async () => {
    const w = await world();
    expect(await changeExamDates(testDb(), [{ dayId: w.days[0], date: "2026-02-30" }])).toMatchObject({ ok: false });
  });
});

describe("uploading a schedule for different dates", () => {
  beforeEach(resetDb);

  test("old days that are now empty disappear, with their duties", async () => {
    const w = await world();
    const p = await activePeriod(testDb());
    await applyTimetableImport(testDb(), p.id, [{ date: "2026-12-14", session: 1, grade: 7, subject: "Biology", start: "08:00", end: "10:00" }]);
    expect((await listDays(testDb())).map((d) => d.date)).toEqual(["2026-12-14"]);
    expect(await loadAssignments(testDb())).toEqual([]);
    expect(w.days).toHaveLength(3);
  });

  test("a day that already has a report is kept so its record survives", async () => {
    const w = await world();
    await testDb().insert(s.examReports).values({ sessionId: w.sessionIds[0], roomId: w.roomId, supervisorId: w.sup });
    const p = await activePeriod(testDb());
    await applyTimetableImport(testDb(), p.id, [{ date: "2026-12-14", session: 1, grade: 7, subject: "Biology", start: "08:00", end: "10:00" }]);
    expect((await listDays(testDb())).map((d) => d.date)).toEqual(["2026-12-07", "2026-12-14"]);
  });
});
