/**
 * Database schema (MySQL 5.7+ / MariaDB 10.3+ compatible).
 * JSON is stored as TEXT; no CHECK constraints are relied on.
 */
import {
  boolean,
  customType,
  date,
  datetime,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  smallint,
  text,
  time,
  tinyint,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";

const mediumblob = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "mediumblob";
  },
});

const id = () => int("id").autoincrement().primaryKey();
const createdAt = () => datetime("created_at", { mode: "string" }).notNull().default(sql`CURRENT_TIMESTAMP`);
const updatedAt = () =>
  datetime("updated_at", { mode: "string" }).notNull().default(sql`CURRENT_TIMESTAMP`).$onUpdate(() => sql`CURRENT_TIMESTAMP`);
const stamps = () => ({ createdAt: createdAt(), updatedAt: updatedAt() });

export const examPeriods = mysqlTable("exam_periods", {
  id: id(),
  name: varchar("name", { length: 100 }).notNull(),
  semester: tinyint("semester").notNull(),
  academicYear: varchar("academic_year", { length: 20 }).notNull(),
  startDate: date("start_date", { mode: "string" }).notNull(),
  endDate: date("end_date", { mode: "string" }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  ...stamps(),
});

export const rooms = mysqlTable(
  "rooms",
  {
    id: id(),
    periodId: int("period_id").notNull().references(() => examPeriods.id),
    number: smallint("number").notNull(),
    name: varchar("name", { length: 100 }).notNull(),
    capacity: smallint("capacity").notNull(),
    homeroomClass: varchar("homeroom_class", { length: 10 }).notNull(),
    gender: mysqlEnum("gender", ["PUTRI", "PUTRA"]).notNull(),
    ...stamps(),
  },
  (t) => [uniqueIndex("rooms_period_number").on(t.periodId, t.number)],
);

export const students = mysqlTable(
  "students",
  {
    id: id(),
    nis: varchar("nis", { length: 20 }).notNull(),
    name: varchar("name", { length: 150 }).notNull(),
    email: varchar("email", { length: 190 }),
    level: mysqlEnum("level", ["SMP", "SMA"]).notNull(),
    grade: tinyint("grade").notNull(),
    className: varchar("class_name", { length: 10 }).notNull(),
    roomId: int("room_id").references(() => rooms.id),
    /** Set when the admin deletes a student who has attendance or cheating reports: hidden everywhere, kept for those records. */
    deletedAt: datetime("deleted_at", { mode: "string" }),
    ...stamps(),
  },
  (t) => [uniqueIndex("students_nis").on(t.nis), uniqueIndex("students_email").on(t.email), index("students_room").on(t.roomId)],
);

export const supervisors = mysqlTable(
  "supervisors",
  {
    id: id(),
    name: varchar("name", { length: 150 }).notNull(),
    gender: mysqlEnum("gender", ["F", "M"]).notNull(),
    /** School email that may sign in as this invigilator through Synapse. */
    email: varchar("email", { length: 190 }),
    isActive: boolean("is_active").notNull().default(true),
    /** Set when the admin deletes an invigilator who has exam reports: hidden everywhere, kept for those reports. */
    deletedAt: datetime("deleted_at", { mode: "string" }),
    ...stamps(),
  },
  (t) => [uniqueIndex("supervisors_name").on(t.name), uniqueIndex("supervisors_email").on(t.email)],
);

/** Emails that may sign in as admin through Synapse. Only an admin adds to it. */
export const adminUsers = mysqlTable(
  "admin_users",
  {
    id: id(),
    email: varchar("email", { length: 190 }).notNull(),
    ...stamps(),
  },
  (t) => [uniqueIndex("admin_users_email").on(t.email)],
);

export const subjects = mysqlTable(
  "subjects",
  {
    id: id(),
    name: varchar("name", { length: 100 }).notNull(),
    level: mysqlEnum("level", ["SMP", "SMA"]),
    ...stamps(),
  },
  (t) => [uniqueIndex("subjects_name").on(t.name)],
);

export const examDays = mysqlTable(
  "exam_days",
  {
    id: id(),
    periodId: int("period_id").notNull().references(() => examPeriods.id),
    date: date("date", { mode: "string" }).notNull(),
    ...stamps(),
  },
  (t) => [uniqueIndex("exam_days_date").on(t.date)],
);

export const sessions = mysqlTable(
  "sessions",
  {
    id: id(),
    dayId: int("day_id").notNull().references(() => examDays.id),
    number: tinyint("number").notNull(),
    defaultStart: time("default_start").notNull(),
    defaultEnd: time("default_end").notNull(),
    ...stamps(),
  },
  (t) => [uniqueIndex("sessions_day_number").on(t.dayId, t.number)],
);

export const timetableEntries = mysqlTable(
  "timetable_entries",
  {
    id: id(),
    sessionId: int("session_id").notNull().references(() => sessions.id),
    grade: tinyint("grade").notNull(),
    subjectId: int("subject_id").notNull().references(() => subjects.id),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    ...stamps(),
  },
  (t) => [uniqueIndex("timetable_session_grade").on(t.sessionId, t.grade)],
);

export const supervisorAssignments = mysqlTable(
  "supervisor_assignments",
  {
    id: id(),
    sessionId: int("session_id").notNull().references(() => sessions.id),
    roomId: int("room_id").notNull().references(() => rooms.id),
    supervisorId: int("supervisor_id").notNull().references(() => supervisors.id),
    ...stamps(),
  },
  (t) => [
    uniqueIndex("assign_session_room").on(t.sessionId, t.roomId),
    uniqueIndex("assign_session_supervisor").on(t.sessionId, t.supervisorId),
  ],
);

/**
 * Corridor duty: in each exam session one female and one male teacher stay in
 * the corridor to keep it clear and quiet. Chosen by hand by the admin.
 */
export const corridorDuties = mysqlTable(
  "corridor_duties",
  {
    id: id(),
    sessionId: int("session_id").notNull().references(() => sessions.id),
    gender: mysqlEnum("gender", ["F", "M"]).notNull(),
    supervisorId: int("supervisor_id").notNull().references(() => supervisors.id),
    ...stamps(),
  },
  (t) => [uniqueIndex("corridor_session_gender").on(t.sessionId, t.gender), uniqueIndex("corridor_session_supervisor").on(t.sessionId, t.supervisorId)],
);

export const examRules = mysqlTable(
  "exam_rules",
  {
    id: id(),
    subjectId: int("subject_id").notNull().references(() => subjects.id),
    rules: text("rules").notNull(),
    allowedMaterials: text("allowed_materials").notNull(),
    durationMinutes: smallint("duration_minutes"),
    // Added later: this table now holds all the "exam information" of a subject.
    prohibitedMaterials: text("prohibited_materials"),
    examCode: varchar("exam_code", { length: 100 }),
    ...stamps(),
  },
  (t) => [uniqueIndex("exam_rules_subject").on(t.subjectId)],
);

export const pointers = mysqlTable(
  "pointers",
  {
    id: id(),
    subjectId: int("subject_id").notNull().references(() => subjects.id),
    driveUrl: varchar("drive_url", { length: 500 }).notNull(),
    ...stamps(),
  },
  (t) => [uniqueIndex("pointers_subject").on(t.subjectId)],
);

export const files = mysqlTable("files", {
  id: id(),
  kind: mysqlEnum("kind", ["signature", "evidence", "logo"]).notNull(),
  mime: varchar("mime", { length: 100 }).notNull(),
  size: int("size").notNull(),
  sha256: varchar("sha256", { length: 64 }).notNull(),
  data: mediumblob("data").notNull(),
  createdByRole: mysqlEnum("created_by_role", ["admin", "supervisor", "student"]).notNull(),
  createdById: int("created_by_id"),
  createdAt: createdAt(),
});

export const examReports = mysqlTable(
  "exam_reports",
  {
    id: id(),
    sessionId: int("session_id").notNull().references(() => sessions.id),
    roomId: int("room_id").notNull().references(() => rooms.id),
    supervisorId: int("supervisor_id").notNull().references(() => supervisors.id),
    status: mysqlEnum("status", ["draft", "submitted"]).notNull().default("draft"),
    actualStart: time("actual_start"),
    actualEnd: time("actual_end"),
    checklist: text("checklist"),
    notes: text("notes"),
    signatureFileId: int("signature_file_id").references(() => files.id),
    version: int("version").notNull().default(1),
    /** client id of the last applied save, so a retried save is recognised */
    lastSaveId: varchar("last_save_id", { length: 40 }),
    /** participants frozen at submission (JSON), so later re-imports do not change a signed report */
    snapshot: text("snapshot"),
    submittedAt: datetime("submitted_at", { mode: "string" }),
    unlockedAt: datetime("unlocked_at", { mode: "string" }),
    unlockedCount: int("unlocked_count").notNull().default(0),
    ...stamps(),
  },
  (t) => [uniqueIndex("reports_session_room").on(t.sessionId, t.roomId)],
);

export const attendance = mysqlTable(
  "attendance",
  {
    id: id(),
    reportId: int("report_id").notNull().references(() => examReports.id),
    studentId: int("student_id").notNull().references(() => students.id),
    status: mysqlEnum("status", ["present", "absent"]),
    reason: mysqlEnum("reason", ["sick", "permission", "no_info", "other"]),
    note: varchar("note", { length: 500 }),
    ...stamps(),
  },
  (t) => [uniqueIndex("attendance_report_student").on(t.reportId, t.studentId), index("attendance_student").on(t.studentId)],
);

export const cheatingReports = mysqlTable("cheating_reports", {
  id: id(),
  reporterStudentId: int("reporter_student_id").notNull().references(() => students.id),
  sessionId: int("session_id").references(() => sessions.id),
  roomId: int("room_id").references(() => rooms.id),
  subjectId: int("subject_id").references(() => subjects.id),
  examDate: date("exam_date", { mode: "string" }).notNull(),
  description: text("description").notNull(),
  evidenceFileId: int("evidence_file_id").references(() => files.id),
  status: mysqlEnum("status", ["new", "reviewed", "resolved"]).notNull().default("new"),
  adminNotes: text("admin_notes"),
  ...stamps(),
});

export const settings = mysqlTable("settings", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: text("value").notNull(),
  ...stamps(),
});

export const auditLog = mysqlTable(
  "audit_log",
  {
    id: id(),
    actorRole: mysqlEnum("actor_role", ["admin", "supervisor", "student", "system"]).notNull(),
    actorId: int("actor_id"),
    action: varchar("action", { length: 64 }).notNull(),
    entity: varchar("entity", { length: 64 }).notNull(),
    entityId: int("entity_id"),
    ip: varchar("ip", { length: 64 }),
    userAgent: varchar("user_agent", { length: 300 }),
    createdAt: createdAt(),
  },
  (t) => [index("audit_entity").on(t.entity, t.entityId)],
);
