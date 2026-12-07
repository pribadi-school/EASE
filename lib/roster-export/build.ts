import { neededRoomSessions, participantsFor } from "@/lib/domain/participants";
import type { RoomRow, SessionNo, StudentRow, SupervisorGender, TimetableRow } from "@/lib/domain/types";
import { roomLabel } from "@/lib/format";

/**
 * The duty roster in the shape the PDF and the spreadsheet both use:
 * one grid per day (corridor rows, then rooms × sessions) and every duty
 * as a flat list. Pure, so it is tested without a database.
 */

export interface RosterInput {
  rooms: (RoomRow & { id: number })[];
  students: StudentRow[];
  timetable: TimetableRow[];
  sessions: {
    id: number;
    date: string;
    number: SessionNo;
    defaultStart: string;
    defaultEnd: string;
  }[];
  supervisors: { name: string; gender: SupervisorGender }[];
  assignments: { sessionId: number; roomId: number; supervisorName: string }[];
  corridor: {
    sessionId: number;
    gender: SupervisorGender;
    supervisorName: string;
  }[];
}

export interface RosterSession {
  id: number;
  number: SessionNo;
  start: string;
  end: string;
}

/** One cell of the grid. noExam: the room has no exam that session. name null: nobody assigned yet. */
export interface RosterCell {
  noExam: boolean;
  name: string | null;
  subjects: string;
}

export interface RosterGridRow {
  kind: "corridor" | "room";
  label: string; // "Corridor" or "Room 5 – 9A"
  group: string; // "Female teacher" / "Male teacher" / "Putri" / "Putra"
  cells: RosterCell[]; // one per session of the day
}

export interface RosterDay {
  date: string;
  sessions: RosterSession[];
  rows: RosterGridRow[];
}

export interface RosterDuty {
  date: string;
  session: SessionNo;
  start: string;
  end: string;
  duty: "Room" | "Corridor";
  place: string; // "Room 5 – 9A" or "Corridor"
  invigilator: string | null; // null: not assigned yet
  gender: SupervisorGender | null;
  subjects: string;
}

export interface Roster {
  days: RosterDay[];
  duties: RosterDuty[]; // by date, session, corridor first, then room number
}

export const NOT_ASSIGNED = "Not assigned yet";

const subjectsText = (groups: { grades: number[]; subject: string }[]) => groups.map((g) => `Grade ${g.grades.join(", ")}: ${g.subject}`).join("; ");

export function buildRoster(input: RosterInput): Roster {
  const needed = new Set(neededRoomSessions(input.rooms, input.students, input.timetable).map((n) => `${n.date}|${n.session}|${n.roomNumber}`));
  const genderOf = new Map(input.supervisors.map((s) => [s.name, s.gender]));
  const rooms = [...input.rooms].sort((a, b) => a.number - b.number);
  const dates = [...new Set(input.sessions.map((s) => s.date))].sort();
  const days: RosterDay[] = [];
  const duties: RosterDuty[] = [];

  for (const date of dates) {
    const sessions = input.sessions
      .filter((s) => s.date === date)
      .sort((a, b) => a.number - b.number)
      .map((s) => ({
        id: s.id,
        number: s.number,
        start: s.defaultStart,
        end: s.defaultEnd,
      }));
    const rows: RosterGridRow[] = [];

    for (const g of ["F", "M"] as const) {
      rows.push({
        kind: "corridor",
        label: "Corridor",
        group: g === "F" ? "Female teacher" : "Male teacher",
        cells: sessions.map((s) => ({
          noExam: false,
          name: input.corridor.find((c) => c.sessionId === s.id && c.gender === g)?.supervisorName ?? null,
          subjects: "",
        })),
      });
    }

    for (const room of rooms) {
      const cells = sessions.map((s) => {
        if (!needed.has(`${date}|${s.number}|${room.number}`)) return { noExam: true, name: null, subjects: "" };
        const groups = participantsFor({ date, session: s.number, roomNumber: room.number }, input.students, input.timetable);
        return {
          noExam: false,
          name: input.assignments.find((a) => a.sessionId === s.id && a.roomId === room.id)?.supervisorName ?? null,
          subjects: subjectsText(groups),
        };
      });
      // A room with no exam all day has nothing to show.
      if (cells.every((c) => c.noExam)) continue;
      rows.push({
        kind: "room",
        label: roomLabel(room.number, room.homeroomClass),
        group: room.gender === "PUTRI" ? "Putri" : "Putra",
        cells,
      });
    }

    sessions.forEach((s, i) => {
      for (const row of rows) {
        const c = row.cells[i];
        if (c.noExam) continue;
        duties.push({
          date,
          session: s.number,
          start: s.start,
          end: s.end,
          duty: row.kind === "corridor" ? "Corridor" : "Room",
          place: row.label,
          invigilator: c.name,
          gender: c.name ? (genderOf.get(c.name) ?? null) : null,
          subjects: c.subjects,
        });
      }
    });
    days.push({ date, sessions, rows });
  }
  return { days, duties };
}

/** Every assigned duty, grouped by invigilator (A–Z), each in date and session order. */
export function dutiesByInvigilator(duties: RosterDuty[]): { name: string; gender: SupervisorGender | null; duties: RosterDuty[] }[] {
  const by = new Map<string, RosterDuty[]>();
  for (const d of duties) {
    if (!d.invigilator) continue;
    if (!by.has(d.invigilator)) by.set(d.invigilator, []);
    by.get(d.invigilator)!.push(d);
  }
  return [...by.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, list]) => ({ name, gender: list[0].gender, duties: list }));
}

/** "EASE 1" → "EASE_1", for file names. */
export const fileSafe = (s: string) => s.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "") || "EASE";
