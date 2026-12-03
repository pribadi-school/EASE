import { normalizeSubject, subjectLevelWarning } from "@/lib/domain/subjects";
import { sessionNumberFor } from "@/lib/domain/time";
import type { ImportIssue, ImportResult, TimetableRow } from "@/lib/domain/types";

const MONTHS: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  januari: 1, februari: 2, maret: 3, mei: 5, juni: 6, juli: 7, agustus: 8, oktober: 10, desember: 12,
};

const pad = (n: number) => String(n).padStart(2, "0");

/** "Monday, 7 December" + 2026 → "2026-12-07" */
export function parseDayLabel(label: string, year: number): string | null {
  const m = label.match(/(\d{1,2})\s+([A-Za-z]+)/);
  if (!m) return null;
  const month = MONTHS[m[2].toLowerCase()];
  if (!month) return null;
  return `${year}-${pad(month)}-${pad(Number(m[1]))}`;
}

/** "08.00 - 10.00" → ["08:00", "10:00"] */
export function parseTimeRange(s: string): [string, string] | null {
  const m = s.match(/^\s*(\d{1,2})[.:](\d{2})\s*[-–]\s*(\d{1,2})[.:](\d{2})\s*$/);
  if (!m) return null;
  return [`${pad(Number(m[1]))}:${m[2]}`, `${pad(Number(m[3]))}:${m[4]}`];
}

/**
 * Parses the "Schedule" grid: columns Grade 7…Grade 12, one row per time
 * block, day label only on the first row of each day.
 */
export function parseScheduleGrid(rows: string[][], year: number): ImportResult<TimetableRow[]> {
  const data: TimetableRow[] = [];
  const warnings: ImportIssue[] = [];
  const errors: ImportIssue[] = [];

  const headerIdx = rows.findIndex((r) => r.some((c) => /^grade\s*\d+$/i.test((c ?? "").trim())));
  if (headerIdx < 0) {
    return { data, warnings, errors: [{ code: "NO_HEADER", message: 'Couldn\'t find the "Grade 7 … Grade 12" header row.' }] };
  }
  const gradeCols = rows[headerIdx]
    .map((c, i) => ({ i, m: (c ?? "").trim().match(/^grade\s*(\d+)$/i) }))
    .filter((x) => x.m)
    .map((x) => ({ col: x.i, grade: Number(x.m![1]) }));

  let date: string | null = null;
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    const row = i + 1;
    const dayLabel = (r[0] ?? "").trim();
    if (dayLabel) {
      date = parseDayLabel(dayLabel, year);
      if (!date) errors.push({ code: "BAD_DATE", message: `Row ${row}: couldn't read the date "${dayLabel}".`, row });
    }
    const cells = gradeCols.map((g) => ({ ...g, subject: (r[g.col] ?? "").trim() })).filter((c) => c.subject);
    if (cells.length === 0) continue;
    const range = parseTimeRange(r[1] ?? "");
    if (!range) {
      errors.push({ code: "BAD_TIME", message: `Row ${row}: couldn't read the time "${r[1] ?? ""}". Use a format like 08.00 - 10.00.`, row });
      continue;
    }
    if (!date) continue;
    const [start, end] = range;
    for (const c of cells) {
      const subject = normalizeSubject(c.subject);
      const w = subjectLevelWarning(subject, c.grade);
      if (w) warnings.push({ ...w, row });
      data.push({ date, session: sessionNumberFor(start), grade: c.grade, subject, start, end });
    }
  }

  const seen = new Set<string>();
  for (const e of data) {
    const k = `${e.date}|${e.session}|${e.grade}`;
    if (seen.has(k)) errors.push({ code: "DUPLICATE_SLOT", message: `Grade ${e.grade} has two exams on ${e.date} session ${e.session}.` });
    seen.add(k);
  }
  return { data, warnings, errors };
}
