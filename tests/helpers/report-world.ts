import * as s from "@/lib/db/schema";
import { CHECKLIST } from "@/lib/checklist";
import type { DraftPayload } from "@/lib/domain/types";
import { testDb } from "./db";

/**
 * A small exam world: room 2 (Putri) on Wed 9 Dec session 1 with grade 9
 * Biology to 09:30 and grade 11 Biology to 10:00; Fa is on duty, Fb isn't.
 */
export async function makeReportWorld() {
  const db = testDb();
  const [p] = await db.insert(s.examPeriods).values({ name: "A-EASE 1", semester: 1, academicYear: "2026/2027", startDate: "2026-12-07", endDate: "2026-12-11" }).$returningId();
  const [room] = await db.insert(s.rooms).values({ periodId: p.id, number: 2, name: "Ruang 2", capacity: 20, homeroomClass: "11A", gender: "PUTRI" }).$returningId();
  const [room3] = await db.insert(s.rooms).values({ periodId: p.id, number: 3, name: "Ruang 3", capacity: 22, homeroomClass: "12A", gender: "PUTRI" }).$returningId();
  const stu = async (nis: string, name: string, className: string, roomId = room.id) => {
    const grade = Number(className.match(/^\d+/)![0]);
    const [r] = await db.insert(s.students).values({ nis, name, className, grade, level: grade <= 9 ? "SMP" : "SMA", roomId }).$returningId();
    return r.id;
  };
  await stu("9001", "Ana", "9A");
  await stu("9002", "Bea", "9A");
  await stu("1101", "Cia", "11A");
  await stu("1102", "Dina", "11A");
  await stu("1103", "Eka", "11A", room3.id);
  const [day] = await db.insert(s.examDays).values({ periodId: p.id, date: "2026-12-09" }).$returningId();
  const [ses] = await db.insert(s.sessions).values({ dayId: day.id, number: 1, defaultStart: "08:00", defaultEnd: "10:00" }).$returningId();
  const [bio] = await db.insert(s.subjects).values({ name: "Biology" }).$returningId();
  await db.insert(s.timetableEntries).values([
    { sessionId: ses.id, grade: 9, subjectId: bio.id, startTime: "08:00", endTime: "09:30" },
    { sessionId: ses.id, grade: 11, subjectId: bio.id, startTime: "08:00", endTime: "10:00" },
  ]);
  const [fa] = await db.insert(s.supervisors).values({ name: "Fa", gender: "F" }).$returningId();
  const [fb] = await db.insert(s.supervisors).values({ name: "Fb", gender: "F" }).$returningId();
  await db.insert(s.supervisorAssignments).values({ sessionId: ses.id, roomId: room.id, supervisorId: fa.id });
  await db.insert(s.supervisorAssignments).values({ sessionId: ses.id, roomId: room3.id, supervisorId: fb.id });
  return { sessionId: ses.id, roomId: room.id, room3Id: room3.id, fa: fa.id, fb: fb.id, nis: ["9001", "9002", "1101", "1102"] };
}

export function completePayload(nis: string[], absent?: string): DraftPayload {
  return {
    actualStart: "08:00",
    actualEnd: "10:00",
    attendance: Object.fromEntries(nis.map((n) => [n, n === absent ? { status: "absent", reason: "sick", note: null } : { status: "present" }])),
    checklist: Object.fromEntries(CHECKLIST.map((c) => [c.key, c.key === "live_caption" ? "na" : "yes"])) as DraftPayload["checklist"],
    notes: "Smooth exam.",
    hasSignature: false,
  };
}

/** 1×1 transparent PNG */
export const TINY_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
