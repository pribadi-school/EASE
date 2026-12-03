import ExcelJS from "exceljs";

/**
 * In-memory workbook shaped like STUDENTS_LIST__A-EASE_1_SMP-SMA_2627.xlsx:
 * title rows, a "N/HOMEROOM" header cell in column D, then NO./NIS/NAMES/CLASS.
 */
export async function makeStudentWorkbook(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();

  const summary = wb.addWorksheet("SKEMA RUANG");
  summary.addRow(["DATA RUANG UJIAN PENILAIAN AKHIR SEMESTER GASAL"]);
  summary.addRow(["NO", "RUANG", "RUANG KELAS", "KAPASITAS"]);
  summary.addRow([1, 1, "", ""]);

  const r1 = wb.addWorksheet("1-22-7A PUTRI");
  r1.addRow(["STUDENTS LIST FINAL EXAM"]);
  r1.addRow(["1st SEMESTER ACADEMIC YEAR 2026/2027"]);
  r1.addRow(["PRIBADI BILINGUAL BOARDING SCHOOL"]);
  r1.addRow(["", "", "", "1/7A"]);
  r1.addRow(["NO.", "NIS", "NAMES", "CLASS"]);
  r1.addRow([1, 990707001, "Test Student One", "7A"]);
  r1.addRow([2, 990607001, "Test Student Two", "8A"]);
  r1.addRow([]);

  const r3 = wb.addWorksheet("3-22-10A PUTRI");
  r3.addRow(["STUDENTS LIST FINAL EXAM"]);
  r3.addRow(["", "", "", "3/12A"]);
  r3.addRow(["", "", "", "7"]);
  r3.addRow(["NO.", "NIS", "NAMES", "CLASS"]);
  r3.addRow([1, "990507004", "  Test  Student Three ", "9A"]);
  r3.addRow([2, 990510006, "Test Student Four", "12A"]);

  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function makeDuplicateNisWorkbook(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  for (const [tab, nis] of [
    ["1-22-7A PUTRI", 1],
    ["2-20-11A PUTRI", 1],
  ] as const) {
    const ws = wb.addWorksheet(tab);
    ws.addRow(["", "", "", `${tab.split("-")[0]}/${tab.split("-")[2].split(" ")[0]}`]);
    ws.addRow(["NO.", "NIS", "NAMES", "CLASS"]);
    ws.addRow([1, nis, "Same Person", "7A"]);
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
