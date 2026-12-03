import type { ChecklistAnswer, ChecklistKey } from "./domain/types";

/** Exam procedure checklist. English is shown on the form, Indonesian on the PDF. */
export const CHECKLIST: { key: ChecklistKey; en: string; id: string }[] = [
  { key: "exam_card", en: "Checked each student's exam card", id: "Memeriksa kartu ujian setiap peserta" },
  { key: "bags_phones", en: "Collected bags and phones at the front of the room", id: "Mengumpulkan tas dan ponsel peserta di depan ruangan" },
  {
    key: "grade_seating",
    en: "Made sure students from the same grade are not seated next to each other",
    id: "Memastikan peserta dari angkatan yang sama tidak duduk bersebelahan",
  },
  {
    key: "school_email",
    en: "Made sure students signed in with their school email for their own level, using a Chromebook",
    id: "Memastikan peserta masuk dengan email sekolah sesuai jenjangnya menggunakan Chromebook",
  },
  {
    key: "non_school_chromebook",
    en: "Reported any student not using a school Chromebook",
    id: "Melaporkan peserta yang tidak menggunakan Chromebook sekolah",
  },
  {
    key: "chrome_only",
    en: "Made sure only Chrome / the exam app is open; checked Chromebook wallpapers",
    id: "Memastikan hanya Chrome/aplikasi ujian yang terbuka; memeriksa wallpaper Chromebook",
  },
  { key: "live_caption", en: "Turned off Live Caption (for exams with listening)", id: "Menonaktifkan Live Caption (ujian dengan listening)" },
  { key: "screen_check", en: "Checked student screens every 15 minutes", id: "Memeriksa layar peserta setiap 15 menit" },
  {
    key: "min_75",
    en: "Students left the room only after at least 75% of the exam time",
    id: "Peserta keluar ruangan setelah minimal 75% waktu ujian",
  },
  {
    key: "essay_identity",
    en: "Essay sheets show name, class, and question code",
    id: "Lembar esai mencantumkan nama, kelas, dan kode soal",
  },
];

export const ANSWER_LABEL_EN: Record<ChecklistAnswer, string> = { yes: "Yes", no: "No", na: "N/A" };
