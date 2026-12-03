import type { ImportIssue, ImportResult, SupervisorRow } from "@/lib/domain/types";
import { squash } from "./cells";

const NAME_HEADERS = new Set(["invigilator name", "invigilator", "nama invigilator", "nama pengawas", "name", "nama"]);

/** Parses the invigilator list (columns "Invigilator name", or the older "Nama Pengawas", and "Gender"). */
export function parseSupervisors(rows: string[][]): ImportResult<SupervisorRow[]> {
  const data: SupervisorRow[] = [];
  const errors: ImportIssue[] = [];
  const warnings: ImportIssue[] = [];
  const header = (rows[0] ?? []).map((c) => (c ?? "").trim().toLowerCase());
  const nameCol = header.findIndex((h) => NAME_HEADERS.has(h));
  const genderCol = header.findIndex((h) => h === "gender" || h === "jenis kelamin");
  if (nameCol < 0 || genderCol < 0) {
    return { data, warnings, errors: [{ code: "MISSING_COLUMN", message: 'Expected columns "Invigilator name" and "Gender".' }] };
  }
  const seen = new Set<string>();
  rows.slice(1).forEach((r, i) => {
    const row = i + 2;
    const name = squash(r[nameCol] ?? "");
    const g = (r[genderCol] ?? "").trim().toUpperCase();
    if (!name && !g) return;
    if (g !== "F" && g !== "M") {
      errors.push({ code: "BAD_GENDER", message: `Row ${row}: gender must be F or M.`, row });
      return;
    }
    if (seen.has(name.toLowerCase())) {
      errors.push({ code: "DUPLICATE_NAME", message: `Row ${row}: ${name} is listed twice.`, row });
      return;
    }
    seen.add(name.toLowerCase());
    data.push({ name, gender: g });
  });
  return { data, warnings, errors };
}
