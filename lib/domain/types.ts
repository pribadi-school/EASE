export type Level = "SMP" | "SMA";
export type SupervisorGender = "F" | "M";
export type RoomGender = "PUTRI" | "PUTRA";
export type SessionNo = 1 | 2 | 3;

export interface RoomRow {
  number: number;
  capacity: number;
  homeroomClass: string;
  gender: RoomGender;
}

export interface StudentRow {
  nis: string;
  name: string;
  className: string;
  grade: number;
  level: Level;
  roomNumber: number;
  email?: string | null;
}

export interface SupervisorRow {
  name: string;
  gender: SupervisorGender;
}

/** date is YYYY-MM-DD; start/end are HH:MM in WIB. */
export interface TimetableRow {
  date: string;
  session: SessionNo;
  grade: number;
  subject: string;
  start: string;
  end: string;
}

export interface RoomSessionKey {
  date: string;
  session: SessionNo;
  roomNumber: number;
}

export interface ParticipantGroup {
  subject: string;
  start: string;
  end: string;
  grades: number[];
  students: StudentRow[];
}

export interface Assignment extends RoomSessionKey {
  supervisorName: string;
}

export interface ImportIssue {
  code: string;
  message: string;
  sheet?: string;
  row?: number;
}

export interface ImportResult<T> {
  data: T;
  warnings: ImportIssue[];
  errors: ImportIssue[];
}

export type AttendanceStatus = "present" | "absent";
export type AbsenceReason = "sick" | "permission" | "no_info" | "other";
export type ChecklistAnswer = "yes" | "no" | "na";
export type ChecklistKey =
  | "exam_card"
  | "bags_phones"
  | "grade_seating"
  | "school_email"
  | "non_school_chromebook"
  | "chrome_only"
  | "live_caption"
  | "screen_check"
  | "min_75"
  | "essay_identity";

export interface AttendanceEntry {
  status: AttendanceStatus | null;
  reason?: AbsenceReason | null;
  note?: string | null;
}

export interface DraftPayload {
  actualStart: string | null;
  actualEnd: string | null;
  /** keyed by NIS */
  attendance: Record<string, AttendanceEntry>;
  checklist: Partial<Record<ChecklistKey, ChecklistAnswer>>;
  notes: string;
  hasSignature: boolean;
}
