import type { ParticipantGroup, RoomRow, RoomSessionKey, StudentRow, TimetableRow } from "./types";

const byClassThenName = (a: StudentRow, b: StudentRow) =>
  a.className.localeCompare(b.className) || a.name.localeCompare(b.name);

/**
 * Students of a room who sit an exam in a given session, grouped by
 * subject and time (one room can hold e.g. grade 9 Biology to 09:30 and
 * grade 10–12 Biology to 10:00).
 */
export function participantsFor(key: RoomSessionKey, students: StudentRow[], timetable: TimetableRow[]): ParticipantGroup[] {
  const entries = timetable.filter((e) => e.date === key.date && e.session === key.session);
  const roomStudents = students.filter((s) => s.roomNumber === key.roomNumber);
  const groups = new Map<string, ParticipantGroup>();

  for (const entry of entries) {
    const inGrade = roomStudents.filter((s) => s.grade === entry.grade);
    if (inGrade.length === 0) continue;
    const id = `${entry.subject}|${entry.start}|${entry.end}`;
    const g = groups.get(id) ?? { subject: entry.subject, start: entry.start, end: entry.end, grades: [], students: [] };
    g.grades.push(entry.grade);
    g.students.push(...inGrade);
    groups.set(id, g);
  }

  return [...groups.values()]
    .map((g) => ({ ...g, grades: [...g.grades].sort((a, b) => a - b), students: [...g.students].sort(byClassThenName) }))
    .sort((a, b) => a.start.localeCompare(b.start) || a.grades[0] - b.grades[0]);
}

/** Room-sessions where at least one student of the room has an exam. */
export function neededRoomSessions(rooms: RoomRow[], students: StudentRow[], timetable: TimetableRow[]): RoomSessionKey[] {
  const gradesByRoom = new Map<number, Set<number>>();
  for (const s of students) {
    if (!gradesByRoom.has(s.roomNumber)) gradesByRoom.set(s.roomNumber, new Set());
    gradesByRoom.get(s.roomNumber)!.add(s.grade);
  }
  const slots = new Map<string, { date: string; session: RoomSessionKey["session"]; grades: Set<number> }>();
  for (const e of timetable) {
    const id = `${e.date}|${e.session}`;
    if (!slots.has(id)) slots.set(id, { date: e.date, session: e.session, grades: new Set() });
    slots.get(id)!.grades.add(e.grade);
  }

  const out: RoomSessionKey[] = [];
  for (const slot of slots.values()) {
    for (const room of rooms) {
      const grades = gradesByRoom.get(room.number);
      if (grades && [...grades].some((g) => slot.grades.has(g))) {
        out.push({ date: slot.date, session: slot.session, roomNumber: room.number });
      }
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.session - b.session || a.roomNumber - b.roomNumber);
}
