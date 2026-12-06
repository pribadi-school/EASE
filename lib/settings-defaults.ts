import { DEFAULT_INVIGILATOR_RULES, DEFAULT_STUDENT_RULES } from "./exam-rules";

export const SETTING_KEYS = [
  "exam_period_name",
  "semester",
  "academic_year",
  "exam_officer_name",
  "exam_officer_title",
  "school_name",
  "wordmark_small",
  "wordmark_big",
  "foundation_name",
  "letterhead_address",
  "letterhead_phone",
  "letterhead_email",
  "letterhead_website",
  "footer_tagline",
  "signing_city",
  "logo_file_id",
  "invigilator_rules",
  "student_rules",
] as const;

export type SettingKey = (typeof SETTING_KEYS)[number];
export type Settings = Record<SettingKey, string>;

export const DEFAULT_SETTINGS: Settings = {
  exam_period_name: "A-EASE 1",
  semester: "1",
  academic_year: "2026/2027",
  exam_officer_name: "Muhammad Dhzuhri Agistian, S.Pd.",
  exam_officer_title: "Exam Officer / Kepala EASE",
  school_name: "PRIBADI BILINGUAL BOARDING SCHOOL",
  wordmark_small: "SD-SMP-SMA",
  wordmark_big: "PRIBADI",
  foundation_name: "YAYASAN YENBU INDONESIA",
  letterhead_address: "Jl. H. Alwi, Margonda Raya No. 229, Depok.",
  letterhead_phone: "Telp. (021) 7775460, 7775620",
  letterhead_email: "info@pribadidepok.sch.id",
  letterhead_website: "www.pribadidepok.sch.id",
  footer_tagline: "WE DON'T JUST TEACH.... WE INSPIRE!",
  signing_city: "Depok",
  logo_file_id: "",
  invigilator_rules: DEFAULT_INVIGILATOR_RULES,
  student_rules: DEFAULT_STUDENT_RULES,
};
