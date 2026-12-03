import type { RoomRow, StudentRow, SupervisorRow, TimetableRow } from "@/lib/domain/types";

/** Small fake dataset for unit tests (not real students). */
export const rooms: RoomRow[] = [
  { number: 1, capacity: 10, homeroomClass: "7A", gender: "PUTRI" },
  { number: 2, capacity: 10, homeroomClass: "11A", gender: "PUTRI" },
  { number: 3, capacity: 10, homeroomClass: "7B", gender: "PUTRA" },
];

const s = (nis: string, name: string, className: string, roomNumber: number): StudentRow => {
  const grade = Number(className.match(/^\d+/)![0]);
  return { nis, name, className, grade, level: grade <= 9 ? "SMP" : "SMA", roomNumber };
};

export const students: StudentRow[] = [
  s("1001", "Ana", "7A", 1),
  s("1002", "Bea", "7A", 1),
  s("1003", "Cia", "9A", 1),
  s("1004", "Dina", "9A", 2),
  s("1005", "Eka", "11A", 2),
  s("1006", "Fia", "11A", 2),
  s("1007", "Gus", "7B", 3),
  s("1008", "Hadi", "7B", 3),
  s("1009", "Iwan", "7B", 3),
  s("1010", "Joko", "7B", 3),
  s("1011", "Kiki", "9A", 2),
  s("1012", "Lia", "11A", 1),
];

export const timetable: TimetableRow[] = [
  { date: "2026-12-07", session: 1, grade: 7, subject: "Science", start: "08:00", end: "09:30" },
  { date: "2026-12-07", session: 1, grade: 9, subject: "Biology", start: "08:00", end: "09:30" },
  { date: "2026-12-07", session: 1, grade: 11, subject: "Biology", start: "08:00", end: "10:00" },
  { date: "2026-12-07", session: 2, grade: 9, subject: "Business Studies", start: "10:30", end: "12:00" },
  { date: "2026-12-07", session: 2, grade: 11, subject: "IPS", start: "10:30", end: "12:00" },
  { date: "2026-12-08", session: 1, grade: 11, subject: "Chemistry", start: "08:00", end: "10:00" },
  { date: "2026-12-08", session: 2, grade: 11, subject: "Pendidikan Pancasila", start: "10:30", end: "12:00" },
];

export const supervisors: SupervisorRow[] = [
  { name: "Fa", gender: "F" },
  { name: "Fb", gender: "F" },
  { name: "Fc", gender: "F" },
  { name: "Ma", gender: "M" },
  { name: "Mb", gender: "M" },
];
