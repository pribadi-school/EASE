import { existsSync } from "node:fs";
import { beforeAll, describe, expect, test } from "vitest";
import { sql } from "drizzle-orm";
import { resetDb, testDb } from "../helpers/db";
import { loadSeedSources, SEED_DIR } from "@/lib/seed/sources";
import { seedAll } from "@/lib/db/repos/seed";
import { loadDomain } from "@/lib/db/repos/domain";
import { getSettings } from "@/lib/db/repos/settings";
import { neededRoomSessions } from "@/lib/domain/participants";

const hasSources = existsSync(SEED_DIR);

async function count(table: string): Promise<number> {
  const [rows] = (await testDb().execute(sql.raw(`SELECT COUNT(*) AS n FROM \`${table}\``))) as unknown as [{ n: number }[]];
  return Number(rows[0].n);
}

describe.skipIf(!hasSources)("seed with the real A-EASE 1 data", () => {
  beforeAll(async () => {
    await resetDb();
    const src = await loadSeedSources();
    expect(src.errors).toEqual([]);
    await seedAll(testDb(), src);
  });

  test("table counts", async () => {
    expect(await count("rooms")).toBe(12);
    expect(await count("students")).toBe(229);
    expect(await count("supervisors")).toBe(28);
    expect(await count("subjects")).toBe(14);
    expect(await count("exam_days")).toBe(5);
    expect(await count("sessions")).toBe(10);
    expect(await count("timetable_entries")).toBe(55);
  });

  test("supervisors split 14 F and 14 M", async () => {
    const d = await loadDomain(testDb());
    expect(d.supervisors.filter((s) => s.gender === "F")).toHaveLength(14);
    expect(d.supervisors.filter((s) => s.gender === "M")).toHaveLength(14);
  });

  test("students per class match the class-list tab", async () => {
    const d = await loadDomain(testDb());
    const perClass: Record<string, number> = {};
    for (const s of d.students) perClass[s.className] = (perClass[s.className] ?? 0) + 1;
    expect(perClass).toEqual({ "7A": 16, "7B": 14, "7C": 14, "8A": 6, "8B": 17, "9A": 19, "9B": 15, "10A": 24, "10B": 19, "11A": 15, "11B": 22, "12A": 22, "12B": 26 });
  });

  test("students per room match the room tabs, room 3 homeroom is 12A", async () => {
    const d = await loadDomain(testDb());
    const perRoom = d.rooms.map((r) => d.students.filter((s) => s.roomNumber === r.number).length);
    expect(perRoom).toEqual([22, 20, 20, 20, 20, 18, 15, 12, 18, 22, 22, 20]);
    expect(d.rooms.find((r) => r.number === 3)?.homeroomClass).toBe("12A");
    expect(d.rooms.filter((r) => r.gender === "PUTRI").map((r) => r.number)).toEqual([1, 2, 3, 4, 5]);
  });

  test("112 room-sessions need a supervisor; rooms 1, 6, 7, 8 are empty on Friday", async () => {
    const d = await loadDomain(testDb());
    const needed = neededRoomSessions(d.rooms, d.students, d.timetable);
    expect(needed).toHaveLength(112);
    const friday = needed.filter((n) => n.date === "2026-12-11").map((n) => n.roomNumber);
    for (const r of [1, 6, 7, 8]) expect(friday).not.toContain(r);
  });

  test("settings defaults", async () => {
    const st = await getSettings(testDb());
    expect(st.exam_officer_name).toBe("Muhammad Dhzuhri Agistian, S.Pd.");
    expect(st.school_name).toBe("PRIBADI BILINGUAL BOARDING SCHOOL");
    expect(st.exam_period_name).toBe("A-EASE 1");
  });

  test("seeding twice changes nothing", async () => {
    await seedAll(testDb(), await loadSeedSources());
    expect(await count("students")).toBe(229);
    expect(await count("timetable_entries")).toBe(55);
    expect(await count("sessions")).toBe(10);
  });
});
