import { beforeEach, describe, expect, test } from "vitest";
import { testDb, resetDb } from "../helpers/db";
import * as s from "@/lib/db/schema";

async function baseRows() {
  const db = testDb();
  const [period] = await db
    .insert(s.examPeriods)
    .values({ name: "A-EASE 1", semester: 1, academicYear: "2026/2027", startDate: "2026-12-07", endDate: "2026-12-11", isActive: true })
    .$returningId();
  const [room1] = await db.insert(s.rooms).values({ periodId: period.id, number: 1, name: "Ruang 1", capacity: 22, homeroomClass: "7A", gender: "PUTRI" }).$returningId();
  const [room2] = await db.insert(s.rooms).values({ periodId: period.id, number: 2, name: "Ruang 2", capacity: 20, homeroomClass: "11A", gender: "PUTRI" }).$returningId();
  const [day] = await db.insert(s.examDays).values({ periodId: period.id, date: "2026-12-07" }).$returningId();
  const [session] = await db.insert(s.sessions).values({ dayId: day.id, number: 1, defaultStart: "08:00", defaultEnd: "10:00" }).$returningId();
  const [sup] = await db.insert(s.supervisors).values({ name: "Aldila Nimas Savitri", gender: "F" }).$returningId();
  return { room1: room1.id, room2: room2.id, session: session.id, sup: sup.id };
}

describe("schema constraints", () => {
  beforeEach(resetDb);

  test("a supervisor cannot be in two rooms in the same session", async () => {
    const db = testDb();
    const ids = await baseRows();
    await db.insert(s.supervisorAssignments).values({ sessionId: ids.session, roomId: ids.room1, supervisorId: ids.sup });
    await expect(
      db.insert(s.supervisorAssignments).values({ sessionId: ids.session, roomId: ids.room2, supervisorId: ids.sup }),
    ).rejects.toMatchObject({ cause: { code: "ER_DUP_ENTRY" } });
  });

  test("only one exam report per room and session", async () => {
    const db = testDb();
    const ids = await baseRows();
    await db.insert(s.examReports).values({ sessionId: ids.session, roomId: ids.room1, supervisorId: ids.sup });
    await expect(
      db.insert(s.examReports).values({ sessionId: ids.session, roomId: ids.room1, supervisorId: ids.sup }),
    ).rejects.toMatchObject({ cause: { code: "ER_DUP_ENTRY" } });
  });
});
