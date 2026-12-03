import { asc, eq, sql } from "drizzle-orm";
import type { Db } from "../client";
import { examPeriods, examReports, rooms, students, supervisorAssignments } from "../schema";
import type { RoomGender } from "@/lib/domain/types";

export async function activePeriod(db: Db) {
  const [p] = await db.select().from(examPeriods).where(eq(examPeriods.isActive, true)).orderBy(asc(examPeriods.id)).limit(1);
  if (!p) throw new Error("No active exam period. Run the seed or import data first.");
  return p;
}

export async function listRooms(db: Db) {
  return db
    .select({
      id: rooms.id,
      number: rooms.number,
      name: rooms.name,
      capacity: rooms.capacity,
      homeroomClass: rooms.homeroomClass,
      gender: rooms.gender,
      studentCount: sql<number>`(SELECT COUNT(*) FROM \`students\` s WHERE s.\`room_id\` = \`rooms\`.\`id\`)`,
    })
    .from(rooms)
    .orderBy(asc(rooms.number));
}

export async function saveRoom(db: Db, input: { id?: number; number: number; name: string; capacity: number; homeroomClass: string; gender: RoomGender }) {
  if (!Number.isInteger(input.number) || input.number < 1) return { ok: false as const, reason: "Room number must be 1 or more." };
  if (!Number.isInteger(input.capacity) || input.capacity < 1) return { ok: false as const, reason: "Capacity must be 1 or more." };
  const values = {
    number: input.number,
    name: input.name.trim() || `Ruang ${input.number}`,
    capacity: input.capacity,
    homeroomClass: input.homeroomClass.trim().toUpperCase(),
    gender: input.gender,
  };
  try {
    if (input.id) {
      await db.update(rooms).set(values).where(eq(rooms.id, input.id));
      return { ok: true as const, id: input.id };
    }
    const p = await activePeriod(db);
    const [row] = await db.insert(rooms).values({ ...values, periodId: p.id }).$returningId();
    return { ok: true as const, id: row.id };
  } catch (e) {
    if ((e as { cause?: { code?: string } }).cause?.code === "ER_DUP_ENTRY") return { ok: false as const, reason: `Room ${input.number} already exists.` };
    throw e;
  }
}

export async function deleteRoom(db: Db, id: number) {
  const [s] = await db.select({ n: sql<number>`COUNT(*)` }).from(students).where(eq(students.roomId, id));
  const [a] = await db.select({ n: sql<number>`COUNT(*)` }).from(supervisorAssignments).where(eq(supervisorAssignments.roomId, id));
  const [r] = await db.select({ n: sql<number>`COUNT(*)` }).from(examReports).where(eq(examReports.roomId, id));
  if (Number(s.n) + Number(a.n) + Number(r.n) > 0) return { ok: false as const, reason: "This room still has students, duties or reports. Move them first." };
  await db.delete(rooms).where(eq(rooms.id, id));
  return { ok: true as const };
}
