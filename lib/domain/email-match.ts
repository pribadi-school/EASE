import type { ImportIssue } from "./types";

/**
 * Matching school email addresses (from the Google Admin Console export, or a
 * simple name/email list) to the students already in the app. Students have no
 * email in the timetable data, and the Admin Console has no NIS, so the link is
 * the name, narrowed to the class when the file says which class.
 */

export interface EmailRow {
  name: string;
  email: string;
  /** Class like 7A, from a class column, the tab name or the Org Unit Path; null when unknown. */
  className: string | null;
  /** False for accounts the Admin Console lists as Suspended / Archived. */
  active: boolean;
  sheet?: string;
  row: number;
}

export interface StudentRef {
  id: number;
  nis: string;
  name: string;
  className: string;
  email: string | null;
}

export interface EmailUpdate {
  studentId: number;
  nis: string;
  name: string;
  className: string;
  email: string;
  previous: string | null;
}

export interface EmailPlan {
  updates: EmailUpdate[];
  unchanged: number;
  inactive: number;
  /** Accounts without a class that match no student: teachers, other grades, SD. */
  ignored: number;
  issues: ImportIssue[];
  /** Students who will still have no email after this import. */
  withoutEmail: StudentRef[];
}

/** "Muhammad  ʿAlī-Rahman." → "muhammad ali rahman" */
export function normalizeName(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** The same words in any order ("Putri Alya" = "Alya Putri"). */
const wordsKey = (s: string) => normalizeName(s).split(" ").sort().join(" ");

/** "7A", "Class 7A", "Kelas 7 A", "/Students/SMP/7A" → "7A" (grades 7–12 only). */
export function classFromText(text: string | null | undefined): string | null {
  if (!text) return null;
  const last = text.split("/").filter((p) => p.trim()).pop() ?? "";
  const m = last.toUpperCase().replace(/[\s\-_.]/g, "").match(/^(?:CLASS|KELAS|GRADE)?(\d{1,2})([A-Z])$/);
  if (!m) return null;
  const grade = Number(m[1]);
  return grade >= 7 && grade <= 12 ? `${grade}${m[2]}` : null;
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function planStudentEmails(rows: EmailRow[], students: StudentRef[], domain: string): EmailPlan {
  const issues: ImportIssue[] = [];
  const where = (r: EmailRow) => `${r.sheet ? `${r.sheet}, ` : ""}row ${r.row}`;
  const issue = (r: EmailRow, code: string, message: string) => issues.push({ code, message: `${where(r)}: ${message}`, sheet: r.sheet, row: r.row });
  const d = domain.trim().toLowerCase();

  const byKey = new Map<string, StudentRef[]>();
  const byWords = new Map<string, StudentRef[]>();
  for (const s of students) {
    for (const [map, key] of [
      [byKey, normalizeName(s.name)],
      [byWords, wordsKey(s.name)],
    ] as const) {
      map.set(key, [...(map.get(key) ?? []), s]);
    }
  }
  const find = (name: string, className: string | null) => {
    const inClass = (list: StudentRef[] | undefined) => (list ?? []).filter((s) => !className || s.className === className);
    const exact = inClass(byKey.get(normalizeName(name)));
    return exact.length ? exact : inClass(byWords.get(wordsKey(name)));
  };

  let inactive = 0;
  let ignored = 0;
  // studentId → the rows that point at it
  const proposed = new Map<number, { email: string; row: EmailRow }[]>();
  const student = new Map(students.map((s) => [s.id, s]));

  for (const r of rows) {
    if (!r.active) {
      inactive++;
      continue;
    }
    const email = r.email.trim().toLowerCase();
    const name = r.name.trim();
    if (!name && !email) continue;
    if (!name) {
      issue(r, "NO_NAME", `${email} has no name next to it.`);
      continue;
    }
    if (!EMAIL.test(email)) {
      issue(r, "BAD_EMAIL", `${name}: “${r.email}” is not an email address.`);
      continue;
    }
    const matches = find(name, r.className);
    if (matches.length === 0) {
      if (!r.className) {
        ignored++;
        continue;
      }
      const elsewhere = find(name, null);
      issue(
        r,
        "NOT_FOUND",
        elsewhere.length === 1
          ? `${name} is not in ${r.className}; the student list has them in ${elsewhere[0].className}.`
          : `${name} was not found in ${r.className}. Check the spelling against Participants.`,
      );
      continue;
    }
    if (matches.length > 1) {
      issue(r, "AMBIGUOUS", `${name} matches ${matches.length} students (${matches.map((m) => `${m.className} NIS ${m.nis}`).join(", ")}). Fill this email in on Participants.`);
      continue;
    }
    if (email.slice(email.lastIndexOf("@") + 1) !== d) {
      issue(r, "WRONG_DOMAIN", `${name}: ${email} is not a @${d} address, so it could not be used to sign in.`);
      continue;
    }
    const s = matches[0];
    proposed.set(s.id, [...(proposed.get(s.id) ?? []), { email, row: r }]);
  }

  // One email per student, one student per email.
  const chosen = new Map<number, string>();
  for (const [id, list] of proposed) {
    const emails = [...new Set(list.map((p) => p.email))];
    if (emails.length > 1) {
      const s = student.get(id)!;
      issues.push({ code: "TWO_EMAILS", message: `${s.name} (${s.className}) has ${emails.length} different emails in the file: ${emails.join(", ")}. Nothing was changed for this student.` });
      continue;
    }
    chosen.set(id, emails[0]);
  }
  const owners = new Map<string, number[]>();
  for (const [id, email] of chosen) owners.set(email, [...(owners.get(email) ?? []), id]);
  for (const [email, ids] of owners) {
    if (ids.length < 2) continue;
    issues.push({ code: "SHARED_EMAIL", message: `${email} is given to ${ids.map((id) => `${student.get(id)!.name} (${student.get(id)!.className})`).join(" and ")}. Nothing was changed for them.` });
    for (const id of ids) chosen.delete(id);
  }
  // An address that stays with a student this file does not touch can't be given to someone else.
  const keeps = new Map(students.filter((s) => s.email && !chosen.has(s.id)).map((s) => [s.email!.toLowerCase(), s]));
  for (const [id, email] of chosen) {
    const holder = keeps.get(email);
    if (holder && holder.id !== id) {
      const s = student.get(id)!;
      issues.push({ code: "EMAIL_TAKEN", message: `${email} (for ${s.name}, ${s.className}) already belongs to ${holder.name} (${holder.className}, NIS ${holder.nis}). Nothing was changed for ${s.name}.` });
      chosen.delete(id);
    }
  }

  let unchanged = 0;
  const updates: EmailUpdate[] = [];
  for (const [id, email] of chosen) {
    const s = student.get(id)!;
    if ((s.email ?? "").toLowerCase() === email) {
      unchanged++;
      continue;
    }
    updates.push({ studentId: id, nis: s.nis, name: s.name, className: s.className, email, previous: s.email });
  }
  updates.sort((a, b) => a.className.localeCompare(b.className, undefined, { numeric: true }) || a.name.localeCompare(b.name));
  const withoutEmail = students
    .filter((s) => !chosen.has(s.id) && !s.email)
    .sort((a, b) => a.className.localeCompare(b.className, undefined, { numeric: true }) || a.name.localeCompare(b.name));
  return { updates, unchanged, inactive, ignored, issues, withoutEmail };
}
