import type { Db } from "@/lib/db/client";
import { getReport } from "@/lib/db/repos/reports";
import { getSettings } from "@/lib/db/repos/settings";
import { getFile } from "@/lib/db/repos/files";
import { CHECKLIST } from "@/lib/checklist";
import { answerID, reasonID } from "./strings";
import { DEFAULT_LOGO } from "./logo";

export type PdfImage = string | { data: Buffer; format: "png" | "jpg" };

export interface PdfStudentRow {
  no: number;
  nis: string;
  name: string;
  className: string;
  status: "present" | "absent" | null;
  keterangan: string;
}

export interface ReportPdfData {
  reportId: number;
  isDraft: boolean;
  date: string;
  session: number;
  roomNumber: number;
  roomGender: "PUTRI" | "PUTRA";
  supervisorName: string;
  start: string;
  end: string;
  groups: { kelas: string; subject: string; start: string; end: string; registered: number; present: number; absent: number; students: PdfStudentRow[] }[];
  totals: { registered: number; present: number; absent: number };
  /** every participant is marked present or absent */
  allMarked: boolean;
  absentList: { name: string; className: string; reason: string }[];
  checklist: { no: number; text: string; answer: string }[];
  notes: string;
  signature: PdfImage | null;
  logo: PdfImage;
  wordmarkSmall: string;
  wordmarkBig: string;
  foundationName: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  tagline: string;
  periodLine: string;
  officerName: string;
  officerTitle: string;
  city: string;
}

const fmt = (mime: string): "png" | "jpg" => (mime === "image/png" ? "png" : "jpg");

/** Everything one report's PDFs need, already in Indonesian. */
export async function buildReportPdfData(db: Db, reportId: number): Promise<ReportPdfData> {
  const [r, s] = await Promise.all([getReport(db, reportId), getSettings(db)]);
  const sig = r.signatureFileId ? await getFile(db, r.signatureFileId) : null;
  const logoFile = s.logo_file_id ? await getFile(db, Number(s.logo_file_id)) : null;

  let no = 0;
  const groups = r.participants.map((g) => {
    const students: PdfStudentRow[] = g.students.map((st) => {
      const a = r.attendance[st.nis];
      const ket = a?.status === "absent" ? [a.reason ? reasonID(a.reason) : "", a.note ?? ""].filter(Boolean).join(" — ") : "";
      return { no: ++no, nis: st.nis, name: st.name, className: st.className, status: a?.status ?? null, keterangan: ket };
    });
    const present = students.filter((x) => x.status === "present").length;
    const absent = students.filter((x) => x.status === "absent").length;
    return { kelas: g.grades.join(", "), subject: g.subject, start: g.start, end: g.end, registered: students.length, present, absent, students };
  });

  const all = groups.flatMap((g) => g.students);
  const absentList = all
    .filter((x) => x.status === "absent")
    .map((x) => {
      const a = r.attendance[x.nis];
      const reason = [a?.reason ? reasonID(a.reason) : "Tanpa Keterangan", a?.note?.trim() ?? ""].filter(Boolean).join(" — ");
      return { name: x.name, className: x.className, reason };
    });

  const starts = r.participants.map((g) => g.start).sort();
  const ends = r.participants.map((g) => g.end).sort();

  return {
    reportId: r.id,
    isDraft: r.status !== "submitted",
    date: r.date,
    session: r.session,
    roomNumber: r.roomNumber,
    roomGender: r.roomGender,
    supervisorName: r.supervisorName,
    start: r.actualStart ?? starts[0] ?? "",
    end: r.actualEnd ?? ends.at(-1) ?? "",
    groups,
    totals: {
      registered: all.length,
      present: all.filter((x) => x.status === "present").length,
      absent: all.filter((x) => x.status === "absent").length,
    },
    absentList,
    allMarked: all.every((x) => x.status !== null),
    checklist: CHECKLIST.map((c, i) => ({ no: i + 1, text: c.id, answer: r.checklist[c.key] ? answerID(r.checklist[c.key]!) : "—" })),
    notes: r.notes.trim(),
    signature: sig ? { data: Buffer.from(sig.data), format: "png" } : null,
    logo: logoFile ? { data: Buffer.from(logoFile.data), format: fmt(logoFile.mime) } : DEFAULT_LOGO,
    wordmarkSmall: s.wordmark_small,
    wordmarkBig: s.wordmark_big,
    foundationName: s.foundation_name,
    address: s.letterhead_address,
    phone: s.letterhead_phone,
    email: s.letterhead_email,
    website: s.letterhead_website,
    tagline: s.footer_tagline,
    periodLine: `${s.exam_period_name} SEMESTER ${s.semester} TAHUN AJARAN ${s.academic_year}`.toUpperCase(),
    officerName: s.exam_officer_name,
    officerTitle: s.exam_officer_title,
    city: s.signing_city,
  };
}
