import { describe, expect, test } from "vitest";
import ExcelJS from "exceljs";
import { classFromText, normalizeName, planStudentEmails, type EmailRow, type StudentRef } from "@/lib/domain/email-match";
import { parseStudentEmails } from "@/lib/import/emails";

const D = "pribadidepok.sch.id";
const students: StudentRef[] = [
  { id: 1, nis: "990001", name: "Alya Putri Ramadhani", className: "7A", email: null },
  { id: 2, nis: "990002", name: "Bima Sakti", className: "7A", email: null },
  { id: 3, nis: "990003", name: "Citra Lestari", className: "8B", email: "citra.old@pribadidepok.sch.id" },
  { id: 4, nis: "990004", name: "Dewi Anggraini", className: "9A", email: "dewi@pribadidepok.sch.id" },
  { id: 5, nis: "990005", name: "Eka Saputra", className: "10A", email: null },
  { id: 6, nis: "990006", name: "Eka Saputra", className: "10B", email: null },
];
const row = (name: string, email: string, className: string | null = null, extra: Partial<EmailRow> = {}): EmailRow => ({ name, email, className, active: true, row: 2, ...extra });

describe("names and classes", () => {
  test("names ignore case, accents, punctuation and extra spaces", () => {
    expect(normalizeName("  ALYA  Putrí-Ramadhani. ")).toBe("alya putri ramadhani");
  });

  test("classes come from tab names, class cells and Org Unit Paths", () => {
    expect(classFromText("7A")).toBe("7A");
    expect(classFromText("Class 10 b")).toBe("10B");
    expect(classFromText("Kelas 8-C")).toBe("8C");
    expect(classFromText("/Students/SMP/9A")).toBe("9A");
    expect(classFromText("/Students/SMP")).toBeNull();
    expect(classFromText("Sheet1")).toBeNull();
    expect(classFromText("5A")).toBeNull(); // SD is not in the exam
  });
});

describe("planStudentEmails", () => {
  test("matches by name inside the class and only updates emails that change", () => {
    const p = planStudentEmails(
      [row("alya putri ramadhani", "Alya.P@pribadidepok.sch.id", "7A"), row("Citra Lestari", "citra@pribadidepok.sch.id", "8B"), row("Dewi Anggraini", "dewi@pribadidepok.sch.id", "9A")],
      students,
      D,
    );
    expect(p.updates.map((u) => [u.studentId, u.email, u.previous])).toEqual([
      [1, "alya.p@pribadidepok.sch.id", null],
      [3, "citra@pribadidepok.sch.id", "citra.old@pribadidepok.sch.id"],
    ]);
    expect(p.unchanged).toBe(1);
    expect(p.issues).toEqual([]);
    expect(p.withoutEmail.map((s) => s.id)).toEqual([2, 5, 6]);
  });

  test("words in a different order still match (First/Last name split)", () => {
    const p = planStudentEmails([row("Ramadhani Alya Putri", "alya@pribadidepok.sch.id")], students, D);
    expect(p.updates.map((u) => u.studentId)).toEqual([1]);
  });

  test("an Admin Console export without classes skips accounts that are not exam students and suspended accounts", () => {
    const p = planStudentEmails(
      [row("Bima Sakti", "bima@pribadidepok.sch.id"), row("Some Teacher", "teacher@pribadidepok.sch.id"), row("Alya Putri Ramadhani", "alya@pribadidepok.sch.id", null, { active: false })],
      students,
      D,
    );
    expect(p.updates.map((u) => u.studentId)).toEqual([2]);
    expect(p.ignored).toBe(1);
    expect(p.inactive).toBe(1);
    expect(p.issues).toEqual([]);
  });

  test("names not found in the stated class are listed, with a hint when they are in another class", () => {
    const p = planStudentEmails([row("Bima Sakti", "bima@pribadidepok.sch.id", "8A", { sheet: "8A", row: 4 }), row("Nobody Here", "x@pribadidepok.sch.id", "7A")], students, D);
    expect(p.updates).toEqual([]);
    expect(p.issues.map((i) => i.code)).toEqual(["NOT_FOUND", "NOT_FOUND"]);
    expect(p.issues[0].message).toBe("8A, row 4: Bima Sakti is not in 8A; the student list has them in 7A.");
  });

  test("two students with the same name need the class; without it nothing is guessed", () => {
    const amb = planStudentEmails([row("Eka Saputra", "eka@pribadidepok.sch.id")], students, D);
    expect(amb.updates).toEqual([]);
    expect(amb.issues[0].code).toBe("AMBIGUOUS");
    const ok = planStudentEmails([row("Eka Saputra", "eka.b@pribadidepok.sch.id", "10B")], students, D);
    expect(ok.updates.map((u) => u.studentId)).toEqual([6]);
  });

  test("other domains, broken addresses and conflicts are refused", () => {
    const p = planStudentEmails(
      [
        row("Alya Putri Ramadhani", "alya@gmail.com", "7A"),
        row("Bima Sakti", "not-an-email", "7A"),
        row("Eka Saputra", "dewi@pribadidepok.sch.id", "10A"), // belongs to Dewi, who keeps it
        row("Citra Lestari", "c1@pribadidepok.sch.id", "8B"),
        row("Citra Lestari", "c2@pribadidepok.sch.id", "8B"),
      ],
      students,
      D,
    );
    expect(p.updates).toEqual([]);
    expect(p.issues.map((i) => i.code).sort()).toEqual(["BAD_EMAIL", "EMAIL_TAKEN", "TWO_EMAILS", "WRONG_DOMAIN"]);
  });

  test("one address given to two students changes neither", () => {
    const p = planStudentEmails([row("Alya Putri Ramadhani", "same@pribadidepok.sch.id", "7A"), row("Bima Sakti", "same@pribadidepok.sch.id", "7A")], students, D);
    expect(p.updates).toEqual([]);
    expect(p.issues.map((i) => i.code)).toEqual(["SHARED_EMAIL"]);
  });

  test("two students may swap addresses in one import", () => {
    const list: StudentRef[] = [
      { ...students[0], email: "b@pribadidepok.sch.id" },
      { ...students[1], email: "a@pribadidepok.sch.id" },
    ];
    const p = planStudentEmails([row("Alya Putri Ramadhani", "a@pribadidepok.sch.id", "7A"), row("Bima Sakti", "b@pribadidepok.sch.id", "7A")], list, D);
    expect(p.issues).toEqual([]);
    expect(p.updates).toHaveLength(2);
  });
});

describe("parseStudentEmails", () => {
  test("reads the Google Admin Console export unchanged", async () => {
    const csv = [
      "First Name [Required],Last Name [Required],Email Address [Required],Password [Required],Org Unit Path [Required],Status [READ ONLY]",
      "Alya Putri,Ramadhani,alya@pribadidepok.sch.id,****,/Students/SMP/7A,Active",
      "Bima,Sakti,bima@pribadidepok.sch.id,****,/Students/SMP,Suspended",
    ].join("\n");
    const r = await parseStudentEmails(Buffer.from(csv), "users.csv");
    expect(r.errors).toEqual([]);
    expect(r.data.map((d) => [d.name, d.email, d.className, d.active])).toEqual([
      ["Alya Putri Ramadhani", "alya@pribadidepok.sch.id", "7A", true],
      ["Bima Sakti", "bima@pribadidepok.sch.id", null, false],
    ]);
  });

  test("reads one tab per class, skipping the Read me tab", async () => {
    const wb = new ExcelJS.Workbook();
    const a = wb.addWorksheet("7A");
    a.addRow(["Name", "Email"]);
    a.addRow(["Alya Putri Ramadhani", "alya@pribadidepok.sch.id"]);
    const b = wb.addWorksheet("Kelas 8B");
    b.addRow(["Nama", "Email Address"]);
    b.addRow(["Citra Lestari", "citra@pribadidepok.sch.id"]);
    wb.addWorksheet("Read me").addRow(["Instructions"]);
    const r = await parseStudentEmails(Buffer.from(await wb.xlsx.writeBuffer()), "emails.xlsx");
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.data.map((d) => [d.sheet, d.className, d.name])).toEqual([
      ["7A", "7A", "Alya Putri Ramadhani"],
      ["Kelas 8B", "8B", "Citra Lestari"],
    ]);
  });

  test("a file without name and email columns is refused", async () => {
    const r = await parseStudentEmails(Buffer.from("nis,class\n1,7A"), "x.csv");
    expect(r.errors[0].code).toBe("MISSING_COLUMN");
  });
});
