import ExcelJS from "exceljs";
import Papa from "papaparse";
import { classFromText, type EmailRow } from "@/lib/domain/email-match";
import type { ImportIssue, ImportResult } from "@/lib/domain/types";
import { sheetRows, squash } from "./cells";

/**
 * Reads a list of student emails. Accepted layouts:
 *  - the Google Admin Console "Download users" CSV, unchanged
 *    (First Name [Required], Last Name [Required], Email Address [Required], Status [READ ONLY], Org Unit Path [Required]);
 *  - a sheet with name and email (and optionally class);
 *  - a workbook with one tab per class (tab named 7A, 8B …) holding name and email.
 */

type Col = "name" | "first" | "last" | "email" | "class" | "status" | "org";

const HEADERS: Record<string, Col> = {
  name: "name",
  names: "name",
  "full name": "name",
  "student name": "name",
  nama: "name",
  "nama lengkap": "name",
  "nama siswa": "name",
  "first name": "first",
  "given name": "first",
  "last name": "last",
  "family name": "last",
  surname: "last",
  email: "email",
  "e-mail": "email",
  "email address": "email",
  "school email": "email",
  "primary email": "email",
  "alamat email": "email",
  class: "class",
  kelas: "class",
  status: "status",
  "org unit path": "org",
  "organizational unit": "org",
  "organisational unit": "org",
  "org unit": "org",
};

/** "Email Address [Required]" → "email address" */
const headerKey = (h: string) => h.replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

function findHeader(rows: string[][]): { at: number; cols: Partial<Record<Col, number>> } | null {
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const cols: Partial<Record<Col, number>> = {};
    rows[i].forEach((cell, j) => {
      const c = HEADERS[headerKey(cell ?? "")];
      if (c && cols[c] === undefined) cols[c] = j;
    });
    if (cols.email !== undefined && (cols.name !== undefined || cols.first !== undefined)) return { at: i, cols };
  }
  return null;
}

/** Statuses the Admin Console uses for accounts that can't sign in. */
const INACTIVE = /suspend|archiv|delet|nonaktif|inactive/i;

function readSheet(rows: string[][], sheet: string | undefined, sheetClass: string | null): { rows: EmailRow[]; found: boolean } {
  const h = findHeader(rows);
  if (!h) return { rows: [], found: false };
  const { cols } = h;
  const at = (r: string[], c: Col) => (cols[c] === undefined ? "" : (r[cols[c]!] ?? "").trim());
  const out: EmailRow[] = [];
  rows.slice(h.at + 1).forEach((r, i) => {
    const name = squash(cols.name !== undefined ? at(r, "name") : `${at(r, "first")} ${at(r, "last")}`);
    const email = at(r, "email");
    if (!name && !email) return;
    out.push({
      name,
      email,
      className: classFromText(at(r, "class")) ?? sheetClass ?? classFromText(at(r, "org")),
      active: !INACTIVE.test(at(r, "status")),
      sheet,
      row: h.at + i + 2,
    });
  });
  return { rows: out, found: true };
}

export async function parseStudentEmails(buf: Buffer, filename: string): Promise<ImportResult<EmailRow[]>> {
  const warnings: ImportIssue[] = [];
  const data: EmailRow[] = [];
  const missing: ImportIssue = { code: "MISSING_COLUMN", message: "Couldn't find the columns. The file needs a name (or First Name and Last Name) and an email column." };

  if (!/\.xlsx$/i.test(filename)) {
    const rows = Papa.parse<string[]>(buf.toString("utf8").replace(/^﻿/, ""), { skipEmptyLines: true }).data;
    const r = readSheet(rows, undefined, null);
    if (!r.found) return { data, warnings, errors: [missing] };
    return { data: r.rows, warnings, errors: r.rows.length ? [] : [{ code: "EMPTY", message: "The file has no rows under the header." }] };
  }

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const sheets = wb.worksheets.filter((w) => !/^read ?me$/i.test(w.name.trim()));
  let found = 0;
  for (const ws of sheets) {
    const r = readSheet(sheetRows(ws), sheets.length > 1 ? ws.name : undefined, classFromText(ws.name));
    if (!r.found) {
      if (sheets.length > 1) warnings.push({ code: "SKIPPED_TAB", message: `Tab “${ws.name}” has no name and email columns, so it was skipped.`, sheet: ws.name });
      continue;
    }
    found++;
    data.push(...r.rows);
  }
  if (!found) return { data, warnings, errors: [missing] };
  return { data, warnings, errors: data.length ? [] : [{ code: "EMPTY", message: "The file has no rows under the header." }] };
}
