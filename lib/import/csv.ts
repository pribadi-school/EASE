import Papa from "papaparse";
import { levelOfGrade, normalizeSubject, subjectLevelWarning } from "@/lib/domain/subjects";
import type { ImportIssue, ImportResult, RoomRow, SessionNo, StudentRow, SupervisorRow, TimetableRow } from "@/lib/domain/types";
import { parseSupervisors } from "./supervisors";
import { squash } from "./cells";

const COLUMNS = {
  students: ["room", "nis", "name", "class"],
  rooms: ["number", "capacity", "homeroom", "gender"],
  schedule: ["date", "session", "grade", "subject", "start", "end"],
  supervisors: ["name", "gender"],
} as const;

/** Other spellings people use for the same column (headers are matched case-insensitively). */
const HEADER_ALIASES: Record<string, string> = {
  names: "name",
  "full name": "name",
  nama: "name",
  kelas: "class",
  "room no": "room",
  "room number": "room",
  ruang: "room",
  "homeroom class": "homeroom",
  "room class": "homeroom",
  "ruang kelas": "homeroom",
  kapasitas: "capacity",
  "school email": "email",
};

type Kind = keyof typeof COLUMNS;
type RowOf = { students: StudentRow; rooms: RoomRow; schedule: TimetableRow; supervisors: SupervisorRow };

const TIME = /^\d{2}:\d{2}$/;

/** Parses the clean CSV layouts (one header row, comma separated). */
export function parseCleanCsv<K extends Kind>(kind: K, text: string): ImportResult<RowOf[K][]> {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => {
      const k = h.trim().toLowerCase();
      return HEADER_ALIASES[k] ?? k;
    },
  });
  const errors: ImportIssue[] = [];
  const warnings: ImportIssue[] = [];
  const fields = parsed.meta.fields ?? [];
  const missing = COLUMNS[kind].filter((c) => !fields.includes(c));
  if (missing.length) {
    return { data: [], warnings, errors: [{ code: "MISSING_COLUMN", message: `Missing column(s): ${missing.join(", ")}.` }] };
  }

  if (kind === "supervisors") {
    const rows = [["name", "gender"], ...parsed.data.map((r) => [r.name ?? "", r.gender ?? ""])];
    return parseSupervisors(rows) as ImportResult<RowOf[K][]>;
  }

  const data: unknown[] = [];
  parsed.data.forEach((r, i) => {
    const row = i + 2;
    const bad = (message: string) => errors.push({ code: "BAD_ROW", message: `Row ${row}: ${message}`, row });
    if (kind === "students") {
      const className = (r.class ?? "").replace(/\s/g, "").toUpperCase();
      const gm = className.match(/^(\d{1,2})[A-Z]$/);
      const roomNumber = Number(r.room);
      if (!r.nis?.trim() || !r.name?.trim() || !gm || !Number.isInteger(roomNumber)) return bad("needs room, nis, name and a class like 9A.");
      const grade = Number(gm[1]);
      data.push({
        nis: r.nis.trim(),
        name: squash(r.name),
        className,
        grade,
        level: levelOfGrade(grade),
        roomNumber,
        email: r.email?.trim() ? r.email.trim().toLowerCase() : null,
      } satisfies StudentRow);
    } else if (kind === "rooms") {
      const gender = (r.gender ?? "").trim().toUpperCase();
      if (!Number(r.number) || !Number(r.capacity) || !r.homeroom?.trim() || (gender !== "PUTRI" && gender !== "PUTRA"))
        return bad("needs number, capacity, homeroom and gender PUTRI or PUTRA.");
      data.push({ number: Number(r.number), capacity: Number(r.capacity), homeroomClass: r.homeroom.trim().toUpperCase(), gender } satisfies RoomRow);
    } else {
      const session = Number(r.session);
      const grade = Number(r.grade);
      const start = (r.start ?? "").trim();
      const end = (r.end ?? "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date ?? "") || ![1, 2, 3].includes(session) || !(grade >= 7 && grade <= 12) || !TIME.test(start) || !TIME.test(end) || !r.subject?.trim())
        return bad("needs date YYYY-MM-DD, session 1–3, grade 7–12, subject and times HH:MM.");
      const subject = normalizeSubject(r.subject);
      const w = subjectLevelWarning(subject, grade);
      if (w) warnings.push({ ...w, row });
      data.push({ date: r.date, session: session as SessionNo, grade, subject, start, end } satisfies TimetableRow);
    }
  });
  if (kind === "students") {
    const seenNis = new Set<string>();
    const seenEmail = new Set<string>();
    (data as StudentRow[]).forEach((s, i) => {
      if (seenNis.has(s.nis)) errors.push({ code: "DUPLICATE_NIS", message: `Row ${i + 2}: NIS ${s.nis} appears twice in this file.`, row: i + 2 });
      seenNis.add(s.nis);
      if (s.email) {
        if (seenEmail.has(s.email)) errors.push({ code: "DUPLICATE_EMAIL", message: `Row ${i + 2}: ${s.email} appears twice in this file.`, row: i + 2 });
        seenEmail.add(s.email);
      }
    });
  }
  return { data: data as RowOf[K][], warnings, errors };
}
