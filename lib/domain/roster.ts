import type { Assignment, RoomRow, RoomSessionKey, SupervisorGender, SupervisorRow } from "./types";

export type AssignmentError = "GENDER_MISMATCH" | "DOUBLE_BOOKED";

const slot = (k: { date: string; session: number }) => `${k.date}|${k.session}`;
const cell = (k: RoomSessionKey) => `${k.date}|${k.session}|${k.roomNumber}`;

/** PUTRI rooms take female supervisors, PUTRA rooms take male supervisors. */
export function genderForRoom(room: Pick<RoomRow, "gender">): SupervisorGender {
  return room.gender === "PUTRI" ? "F" : "M";
}

export function validateAssignment(a: Assignment, others: Assignment[], rooms: RoomRow[], sups: SupervisorRow[]): AssignmentError | null {
  const room = rooms.find((r) => r.number === a.roomNumber);
  const sup = sups.find((s) => s.name === a.supervisorName);
  if (room && sup && genderForRoom(room) !== sup.gender) return "GENDER_MISMATCH";
  const clash = others.some((o) => o.supervisorName === a.supervisorName && slot(o) === slot(a) && o.roomNumber !== a.roomNumber);
  return clash ? "DOUBLE_BOOKED" : null;
}

/**
 * Fills every needed room-session that has no supervisor yet. Within each
 * gender group it picks the eligible supervisor with the fewest duties so
 * far, then the fewest that day, then by name; nobody is placed in two
 * rooms in the same session. Existing assignments are kept. Teachers on
 * corridor duty in a session (`elsewhere`) get no room that session; corridor
 * duties don't count in the totals.
 */
export function autoAssign(
  needed: RoomSessionKey[],
  rooms: RoomRow[],
  sups: SupervisorRow[],
  fixed: Assignment[],
  elsewhere: { date: string; session: number; supervisorName: string }[] = [],
): Assignment[] {
  const out: Assignment[] = [...fixed];
  const total = new Map<string, number>();
  const perDay = new Map<string, number>();
  const busy = new Set<string>(elsewhere.map((e) => `${e.supervisorName}|${slot(e)}`));
  const filled = new Set(fixed.map(cell));
  const bump = (a: Assignment) => {
    total.set(a.supervisorName, (total.get(a.supervisorName) ?? 0) + 1);
    const d = `${a.supervisorName}|${a.date}`;
    perDay.set(d, (perDay.get(d) ?? 0) + 1);
    busy.add(`${a.supervisorName}|${slot(a)}`);
  };
  fixed.forEach(bump);

  const roomByNo = new Map(rooms.map((r) => [r.number, r]));
  for (const key of needed) {
    if (filled.has(cell(key))) continue;
    const room = roomByNo.get(key.roomNumber);
    if (!room) continue;
    const g = genderForRoom(room);
    const pick = sups
      .filter((s) => s.gender === g && !busy.has(`${s.name}|${slot(key)}`))
      .sort(
        (a, b) =>
          (total.get(a.name) ?? 0) - (total.get(b.name) ?? 0) ||
          (perDay.get(`${a.name}|${key.date}`) ?? 0) - (perDay.get(`${b.name}|${key.date}`) ?? 0) ||
          a.name.localeCompare(b.name),
      )[0];
    if (!pick) continue;
    const a: Assignment = { ...key, supervisorName: pick.name };
    out.push(a);
    filled.add(cell(key));
    bump(a);
  }
  return out;
}

export interface GroupLoad {
  F: { name: string; count: number }[];
  M: { name: string; count: number }[];
  spread: { F: number; M: number };
}

export function loadByGroup(assignments: Assignment[], sups: SupervisorRow[]): GroupLoad {
  const count = new Map<string, number>();
  for (const a of assignments) count.set(a.supervisorName, (count.get(a.supervisorName) ?? 0) + 1);
  const group = (g: SupervisorGender) =>
    sups
      .filter((s) => s.gender === g)
      .map((s) => ({ name: s.name, count: count.get(s.name) ?? 0 }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const F = group("F");
  const M = group("M");
  const spread = (l: { count: number }[]) => (l.length ? Math.max(...l.map((x) => x.count)) - Math.min(...l.map((x) => x.count)) : 0);
  return { F, M, spread: { F: spread(F), M: spread(M) } };
}
