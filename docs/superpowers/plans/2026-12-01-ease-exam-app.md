# EASE Exam Management App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Next.js web app on Vercel that runs A-EASE 1 exam week: admin imports and roster, supervisor exam report with autosave and signature, live submission dashboard, and Indonesian A4 PDFs.

**Architecture:** Next.js App Router with server actions. All DB access goes through `lib/db/repos/*` (Drizzle + mysql2, one pooled connection per instance). Pure domain logic (participants, auto-assign, validation, import parsing) lives in `lib/domain/*` and `lib/import/*` with no DB or React imports, so it is unit-tested directly. PDFs are rendered server-side with `@react-pdf/renderer`.

**Tech Stack:** Node 22 LTS, Next.js 15 (App Router) + TypeScript + Tailwind CSS, Drizzle ORM + drizzle-kit + mysql2, Auth.js v5 (`next-auth@beta`), bcryptjs, zod, exceljs, papaparse, signature_pad, @react-pdf/renderer, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-ease-exam-app-design.md`

## Global Constraints

- UI copy in English, sentence case; PDFs in Indonesian.
- Exam period: "A-EASE 1", semester 1, academic year "2026/2027", dates 2026-12-07 to 2026-12-11.
- School name on PDFs: "PRIBADI BILINGUAL BOARDING SCHOOL". Default letterhead lines: "Jl. H. Alwi, Margonda Raya No. 229, Depok | Telp. (021) 7775460, 7775620" and "Email: info@pribadidepok.sch.id | Website: www.pribadidepok.sch.id" (editable in settings).
- Exam Officer seed: "Muhammad Dhzuhri Agistian, S.Pd."
- Timezone `Asia/Jakarta`. Exam dates `DATE`, schedule times `TIME` (WIB wall-clock, "HH:MM"); timestamps `DATETIME` in UTC.
- MySQL compatibility: target MySQL 5.7+ / MariaDB 10.3+ until the hosting version is known. No JSON column type (store JSON as `TEXT`), no CHECK constraints relied on, no window functions or CTEs. `utf8mb4` / `utf8mb4_unicode_ci`.
- DB pool: `connectionLimit: 1`, `maxIdle: 1`, `idleTimeout: 10000`; one module-level instance.
- Files (signatures, evidence, logo) stored in MySQL `files.data MEDIUMBLOB`; max upload 4 MB; images downscaled client-side to max 1600 px JPEG.
- Secrets only in env: `DATABASE_URL`, `AUTH_SECRET`, `ADMIN_PASSWORD_HASH`, `SUPERVISOR_PASSWORD_HASH`, `AUTH_GOOGLE_ENABLED`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `STUDENT_EMAIL_DOMAIN=pribadidepok.sch.id`, `DEV_STUDENT_LOGIN`. Never commit `.env*` (except `.env.example`) or the original brief.
- Colour tokens: `--color-primary #1F6FB2`, `--color-primary-light #4FA3E0`, `--color-primary-tint #E8F3FC`, `--color-accent #C62828`, `--color-navy #1F3A5F`.
- No seat grid / seat numbers anywhere.
- Gender rule: PUTRI rooms ↔ supervisors gender F; PUTRA ↔ M.
- Phase 1 (Tasks 0–12) must be deployed by Sat 5 Dec 2026; Phase 2 (Tasks 13–14) during exam week.

## Review Focus

1. **Same report open on two devices** (supervisor's phone and Chromebook): a stale save must not overwrite newer data. Expect a conflict response and a reload. → test in Task 8 (`saveDraft` stale version).
2. **Flaky Wi-Fi when submitting or saving**: the form must never show "Submitted" or clear the local backup until the server confirms; reopening must offer the unsent local copy; a repeated submit must be harmless. → tests in Task 8 (`pickRestoreSource`, `submitReport` idempotent).
3. **Re-importing data after reports exist**: a corrected student file must not delete attendance on existing reports. Students missing from the new file are flagged, not deleted, if they have attendance. → test in Task 6 (`planStudentImport`).
4. **Dates around midnight UTC**: WIB is UTC+7, so "today's duties" computed in UTC shows the wrong day between 00:00 and 07:00 WIB. → test in Task 2 (`todayInJakarta`).
5. **Oversized or unsupported uploads from phones** (e.g. an 8 MB photo or a .mov): expect a clear message, not a 413 crash. → test in Task 8 (`validateUpload`).

---

## File structure

```
app/
  layout.tsx, globals.css                 tokens + fonts
  login/page.tsx                          role picker: admin / supervisor / student
  (admin)/admin/layout.tsx                sidebar shell, requireAdmin()
  (admin)/admin/page.tsx                  dashboard
  (admin)/admin/import/page.tsx + actions.ts
  (admin)/admin/participants|rooms|supervisors|subjects/page.tsx + actions.ts
  (admin)/admin/timetable/page.tsx + actions.ts
  (admin)/admin/roster/page.tsx + actions.ts
  (admin)/admin/submissions/page.tsx
  (admin)/admin/reports/[id]/page.tsx + actions.ts (unlock)
  (admin)/admin/rules|pointers|settings|export/page.tsx + actions.ts
  (admin)/admin/cheating/page.tsx + actions.ts           (Phase 2)
  (supervisor)/supervisor/layout.tsx, page.tsx (my schedule)
  (supervisor)/supervisor/rules/page.tsx
  (supervisor)/supervisor/report/[sessionId]/[roomId]/page.tsx + actions.ts
  (student)/student/...                                  (Phase 2)
  api/auth/[...nextauth]/route.ts
  api/files/[id]/route.ts                 authenticated file stream
  api/pdf/report/[reportId]/route.ts      ?type=berita|hadir|both
  api/pdf/day/[date]/route.ts             ?type=berita|hadir|both
  api/export/[table]/route.ts             CSV
auth.ts                                   Auth.js config
components/ui/*                           Button, Card, Chip, Segmented, Sidebar, StatCard
components/report/*                       ReportForm, AttendanceList, AbsentCard, Checklist, SignaturePad, useAutosave.ts
lib/domain/types.ts                       shared types (below)
lib/domain/subjects.ts                    normalizeSubject, levelOfGrade, subjectLevelWarning
lib/domain/participants.ts                participantsFor, neededRoomSessions
lib/domain/roster.ts                      autoAssign, validateAssignment, loadByGroup
lib/domain/report.ts                      canSubmit, pickRestoreSource
lib/domain/time.ts                        todayInJakarta, sessionNumberFor
lib/domain/upload.ts                      validateUpload
lib/checklist.ts                          CHECKLIST items (key, en, id)
lib/import/students.ts                    parseStudentWorkbook
lib/import/schedule.ts                    parseScheduleGrid
lib/import/supervisors.ts                 parseSupervisors
lib/import/csv.ts                         parseCleanCsv variants
lib/import/plan.ts                        planStudentImport (diff vs DB)
lib/db/schema.ts, client.ts
lib/db/repos/*.ts                         one file per aggregate
lib/auth/guards.ts, passwords.ts, student-email.ts
lib/audit.ts                              logAudit
lib/pdf/strings.ts, Letterhead.tsx, BeritaAcara.tsx, LembarKehadiran.tsx, data.ts, logo.ts
scripts/seed.ts, scripts/export-sql.ts, scripts/hash-password.ts, scripts/make-logo.ts
data/seed/source/                         students.xlsx, schedule.csv, supervisors.csv
db/migrations/*.sql, db/schema.sql, db/seed.sql
tests/unit/**, tests/integration/**, tests/fixtures/**
```

### Shared types (`lib/domain/types.ts`, created in Task 2; every later task uses these names)

```ts
export type Level = 'SMP' | 'SMA';
export type SupervisorGender = 'F' | 'M';
export type RoomGender = 'PUTRI' | 'PUTRA';
export type SessionNo = 1 | 2 | 3;
export interface RoomRow { number: number; capacity: number; homeroomClass: string; gender: RoomGender }
export interface StudentRow { nis: string; name: string; className: string; grade: number; level: Level; roomNumber: number; email?: string | null }
export interface SupervisorRow { name: string; gender: SupervisorGender }
export interface TimetableRow { date: string; session: SessionNo; grade: number; subject: string; start: string; end: string } // date YYYY-MM-DD, times HH:MM
export interface RoomSessionKey { date: string; session: SessionNo; roomNumber: number }
export interface ParticipantGroup { subject: string; start: string; end: string; grades: number[]; students: StudentRow[] }
export interface Assignment extends RoomSessionKey { supervisorName: string }
export interface ImportIssue { code: string; message: string; sheet?: string; row?: number }
export interface ImportResult<T> { data: T; warnings: ImportIssue[]; errors: ImportIssue[] }
export type AttendanceStatus = 'present' | 'absent';
export type AbsenceReason = 'sick' | 'permission' | 'no_info' | 'other';
export type ChecklistAnswer = 'yes' | 'no' | 'na';
export interface DraftPayload {
  actualStart: string | null; actualEnd: string | null;
  attendance: Record<string /* nis */, { status: AttendanceStatus | null; reason?: AbsenceReason | null; note?: string | null }>;
  checklist: Partial<Record<ChecklistKey, ChecklistAnswer>>;
  notes: string;
  hasSignature: boolean;
}
export type ChecklistKey = 'exam_card' | 'bags_phones' | 'grade_seating' | 'school_email' | 'non_school_chromebook' | 'chrome_only' | 'live_caption' | 'screen_check' | 'min_75' | 'essay_identity';
```

---

## Phase 1

### Task 0: Tooling, repository and project skeleton

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `tailwind.config.ts`, `app/globals.css`, `app/layout.tsx`, `vitest.config.ts`, `.gitignore`, `.env.example`, `docker-compose.yml` (optional), `README.md` (stub)
- Test: `tests/unit/smoke.test.ts`

- [ ] **Step 1: Ask the user before installing Node 22 LTS and a local MySQL/MariaDB** (`winget install OpenJS.NodeJS.LTS`, `winget install MariaDB.Server`). Wait for a yes. Verify: `node -v` → `v22.x`, `mysql --version` prints a version.
- [ ] **Step 2: `git init`**, `.gitignore` containing `node_modules`, `.next`, `.env*`, `!.env.example`, `*.local`, `data/seed/source/*.xlsx` is **kept** (it's the seed source, no secrets).
- [ ] **Step 3: Scaffold** with `npx create-next-app@15 . --ts --tailwind --app --eslint --no-src-dir --import-alias "@/*"` (folder already has `docs/`, `Design/`; scaffold alongside). Add deps: `drizzle-orm mysql2 next-auth@beta bcryptjs zod exceljs papaparse signature_pad @react-pdf/renderer`; dev: `drizzle-kit vitest @types/bcryptjs @types/papaparse tsx`.
- [ ] **Step 4: Tokens** in `app/globals.css` as CSS variables from Global Constraints, mapped in `tailwind.config.ts` as `primary`, `primary-light`, `primary-tint`, `accent`, `navy`. Font: Plus Jakarta Sans via `next/font/google`.
- [ ] **Step 5: `.env.example`** listing every env var from Global Constraints with empty values and a comment each.
- [ ] **Step 6: Smoke test** `tests/unit/smoke.test.ts`: `expect(1 + 1).toBe(2)`. Run `npx vitest run` → 1 passed. Run `npm run build` → succeeds.
- [ ] **Step 7: Commit** `chore: scaffold Next.js app with tokens and tooling`.

### Task 1: Database schema and client

**Files:**
- Create: `lib/db/schema.ts`, `lib/db/client.ts`, `drizzle.config.ts`, `db/migrations/0000_init.sql` (generated), `scripts/export-sql.ts`
- Test: `tests/integration/schema.test.ts`

**Interfaces:**
- Produces: `getDb(): MySql2Database<typeof schema>`; table objects `examPeriods, rooms, students, supervisors, subjects, examDays, sessions, timetableEntries, supervisorAssignments, examRules, pointers, examReports, attendance, cheatingReports, files, settings, auditLog` with columns exactly as in spec §9 Data model.

- [ ] **Step 1: Write `lib/db/schema.ts`** per spec §9. Specifics: `examReports.checklist` and `settings.value` are `text`; `examReports.version` int default 1; `files.data` `customType` MEDIUMBLOB; unique indexes: `rooms(period_id, number)`, `students(nis)`, `students(email)`, `supervisors(name)`, `subjects(name)`, `exam_days(date)`, `sessions(day_id, number)`, `timetable_entries(session_id, grade)`, `supervisor_assignments(session_id, room_id)`, `supervisor_assignments(session_id, supervisor_id)`, `exam_rules(subject_id)`, `pointers(subject_id)`, `exam_reports(session_id, room_id)`, `attendance(report_id, student_id)`. Table options `utf8mb4_unicode_ci`.
- [ ] **Step 2: `lib/db/client.ts`** — module singleton `mysql.createPool({ uri: process.env.DATABASE_URL, connectionLimit: 1, maxIdle: 1, idleTimeout: 10000, timezone: 'Z', dateStrings: true })` wrapped in `drizzle()`; cached on `globalThis` in dev.
- [ ] **Step 3: Generate migration** `npx drizzle-kit generate` → `db/migrations/0000_*.sql`. Apply to local `ease_dev` and `ease_test`: `npx drizzle-kit migrate`.
- [ ] **Step 4: Failing test** `schema.test.ts` against `DATABASE_URL_TEST`: inserting two `supervisor_assignments` with same `(session_id, supervisor_id)` rejects with `ER_DUP_ENTRY`; same for two `exam_reports` with same `(session_id, room_id)`.
- [ ] **Step 5: Run** `npx vitest run tests/integration/schema.test.ts` → PASS.
- [ ] **Step 6: `scripts/export-sql.ts`** concatenates migrations into `db/schema.sql` (with `SET NAMES utf8mb4;` header). Run `npx tsx scripts/export-sql.ts` → file exists and imports cleanly into an empty DB via `mysql < db/schema.sql`.
- [ ] **Step 7: Commit** `feat(db): schema, pooled client, migrations`.

### Task 2: Domain core — subjects, time, participants

**Files:**
- Create: `lib/domain/types.ts`, `lib/domain/subjects.ts`, `lib/domain/time.ts`, `lib/domain/participants.ts`, `lib/checklist.ts`
- Test: `tests/unit/subjects.test.ts`, `tests/unit/time.test.ts`, `tests/unit/participants.test.ts`, `tests/fixtures/small.ts` (fake dataset: 3 rooms, 12 students across grades 7, 9, 11, 2 days × 2 sessions)

**Interfaces:**
- Produces:
  - `normalizeSubject(raw: string): string` — trims, collapses spaces, alias map `{ 'Mathematic': 'Mathematics' }`.
  - `levelOfGrade(grade: number): Level` — 7–9 SMP, 10–12 SMA.
  - `subjectLevelWarning(subject: string, grade: number): ImportIssue | null` — `Arabic` only grades 7–9, `Arabic/Turkish` only 10–12, code `SUBJECT_LEVEL`.
  - `todayInJakarta(now: Date): string` (YYYY-MM-DD), `formatTimeWib(hhmm: string): string` ("08.00").
  - `sessionNumberFor(start: string): SessionNo` — `< "10:00"` → 1, `< "13:00"` → 2, else 3.
  - `participantsFor(key: RoomSessionKey, students: StudentRow[], timetable: TimetableRow[]): ParticipantGroup[]` — groups by (subject, start, end), groups sorted by start then min grade, students sorted by class then name.
  - `neededRoomSessions(rooms: RoomRow[], students: StudentRow[], timetable: TimetableRow[]): RoomSessionKey[]` — sorted date, session, room.
  - `CHECKLIST: { key: ChecklistKey; en: string; id: string }[]` — 10 items in brief order, `id` text exactly as the approved PDF mockup (spec §8 / mockup), `live_caption` en "Turned off Live Caption (for exams with listening)".

- [ ] **Step 1: Failing tests**
  - `normalizeSubject('Mathematic') === 'Mathematics'`; `normalizeSubject('  Bahasa  Indonesia ') === 'Bahasa Indonesia'`.
  - `subjectLevelWarning('Arabic', 10)?.code === 'SUBJECT_LEVEL'`; `subjectLevelWarning('Arabic/Turkish', 11) === null`.
  - `todayInJakarta(new Date('2026-12-06T17:30:00Z')) === '2026-12-07'`; `todayInJakarta(new Date('2026-12-07T16:59:00Z')) === '2026-12-07'`. *(Review Focus 4)*
  - `sessionNumberFor('10:00') === 2`; `sessionNumberFor('08:00') === 1`.
  - fixture room with grade 9 (Biology 08:00–09:30) + grade 11 (Biology 08:00–10:00) → 2 groups, first is grade 9.
  - a room whose only grade has no entry in that session is absent from `neededRoomSessions`.
  - `CHECKLIST.length === 10`.
- [ ] **Step 2: Run** `npx vitest run tests/unit` → FAIL (modules missing).
- [ ] **Step 3: Implement** the functions above. `todayInJakarta` uses `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' })`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(domain): subjects, time, participants, checklist`.

### Task 3: Import parsers for the original layouts

**Files:**
- Create: `lib/import/students.ts`, `lib/import/schedule.ts`, `lib/import/supervisors.ts`, `lib/import/csv.ts`
- Test: `tests/unit/import-students.test.ts`, `tests/unit/import-schedule.test.ts`, `tests/unit/import-supervisors.test.ts`, `tests/fixtures/workbook.ts` (builds an in-memory xlsx with exceljs), `tests/fixtures/schedule-grid.ts` (the real 18-row grid as `string[][]`, copied from the sheet)

**Interfaces:**
- Consumes: Task 2 `normalizeSubject`, `levelOfGrade`, `subjectLevelWarning`, `sessionNumberFor`.
- Produces:
  - `parseStudentWorkbook(buf: ArrayBuffer | Buffer): Promise<ImportResult<{ rooms: RoomRow[]; students: StudentRow[] }>>`
  - `parseScheduleGrid(rows: string[][], year: number): ImportResult<TimetableRow[]>`
  - `parseSupervisors(rows: string[][]): ImportResult<SupervisorRow[]>` (header `Nama Pengawas`, `Gender`; gender must be F or M else error `BAD_GENDER`)
  - `parseCleanCsv(kind: 'students' | 'rooms' | 'schedule' | 'supervisors', text: string): ImportResult<...>` with headers: students `room,nis,name,class,email`; rooms `number,capacity,homeroom,gender`; schedule `date,session,grade,subject,start,end`; supervisors `name,gender`.

Rules (spec §4): room tabs match `^(\d+)-(\d+)-(\S+) (PUTRI|PUTRA)$`; homeroom from the in-sheet header cell matching `^\d+/(\w+)$` (warn `HOMEROOM_MISMATCH` if it differs from the tab); table starts at the row whose cells include `NO.`, `NIS`, `NAMES`, `CLASS`; rows end at the first row with empty NIS; non-room tabs ignored; grade = leading digits of CLASS; duplicate NIS across tabs → error `DUPLICATE_NIS`. Schedule: carry the day label down; parse `"Monday, 7 December"` + year; parse `"08.00 - 10.00"`; column headers `Grade N`; empty cells skipped; subject via `normalizeSubject`; `subjectLevelWarning` added to warnings.

- [ ] **Step 1: Failing tests**
  - workbook fixture with tabs `1-22-7A PUTRI` (2 students), `3-22-10A PUTRI` with header `3/12A` and a stray cell `7` above the table (2 students), and `SKEMA RUANG` → 2 rooms, 4 students, room 3 `homeroomClass === '12A'`, one warning `HOMEROOM_MISMATCH`, no errors.
  - `parseScheduleGrid(realGrid, 2026).data.length === 55`; contains `{ date: '2026-12-11', session: 2, grade: 9, subject: 'Pendidikan Pancasila', start: '10:00', end: '12:00' }` and `{ date: '2026-12-10', session: 2, grade: 7, subject: 'Arabic', start: '10:30', end: '12:30' }`; no entry has subject `Mathematic`; no grade-7 entry on `2026-12-09` session 2.
  - `parseSupervisors([['Nama Pengawas','Gender'],['A','F'],['B','X']])` → 1 row, 1 error `BAD_GENDER`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** with exceljs (`workbook.xlsx.load`) and papaparse.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(import): parsers for workbook, schedule grid, supervisors, clean CSV`.

### Task 4: Real seed data and seed script

**Files:**
- Create: `data/seed/source/students.xlsx`, `data/seed/source/schedule.csv`, `data/seed/source/supervisors.csv`, `scripts/seed.ts`, `lib/db/repos/seed.ts`, `db/seed.sql` (generated)
- Test: `tests/integration/seed.test.ts`

**Interfaces:**
- Consumes: Task 3 parsers, Task 2 `neededRoomSessions`.
- Produces: `seedAll(db, input: { rooms; students; supervisors; timetable; settings: Record<string,string> }): Promise<void>` (idempotent upsert by natural keys); `npm run db:seed`.

- [ ] **Step 1: Fetch sources via connectors** (read-only; ask the user before saving the files into the repo): Drive file `1TbJrnY8BGp8BNSZO9rjyiKKc0zONq0h-` → `students.xlsx`; Sheet `1udY07pUlQa7acIT0llYZtWYOc460_Dl8BTRGgLmSdlA` tabs `Supervisor/Teacher` and `Schedule` → CSV.
- [ ] **Step 2: Failing test** after `seedAll` on `ease_test`: 12 rooms, 229 students, 28 supervisors (14 F, 14 M), 14 subjects, 5 exam days, 10 sessions, 55 timetable entries; `neededRoomSessions(...)` length 112, and none for rooms 1, 6, 7, 8 on `2026-12-11`; settings `exam_officer_name === 'Muhammad Dhzuhri Agistian, S.Pd.'`, `school_name === 'PRIBADI BILINGUAL BOARDING SCHOOL'`; running `seedAll` twice leaves counts unchanged.
- [ ] **Step 3: Run** → FAIL.
- [ ] **Step 4: Implement** `seedAll` (single transaction) and `scripts/seed.ts` (reads sources, runs parsers, prints warnings, calls `seedAll`). Seed one active `exam_periods` row from Global Constraints.
- [ ] **Step 5: Run** → PASS. Then `npx tsx scripts/export-sql.ts --seed` writes `db/seed.sql` (INSERTs) and it imports into a fresh DB.
- [ ] **Step 6: Commit** `feat(seed): real A-EASE 1 data and seed script`.

### Task 5: Authentication, guards and audit log

**Files:**
- Create: `auth.ts`, `app/api/auth/[...nextauth]/route.ts`, `middleware.ts`, `lib/auth/guards.ts`, `lib/auth/passwords.ts`, `lib/auth/student-email.ts`, `lib/audit.ts`, `lib/db/repos/audit.ts`, `scripts/hash-password.ts`, `app/login/page.tsx`
- Test: `tests/unit/auth.test.ts`

**Interfaces:**
- Produces:
  - Session shape `{ role: 'admin' } | { role: 'supervisor'; supervisorId: number; name: string } | { role: 'student'; studentId: number; nis: string }`.
  - `requireAdmin(): Promise<void>`, `requireSupervisor(): Promise<{ supervisorId: number; name: string }>`, `requireStudent(): Promise<{ studentId: number }>` — redirect to `/login` when unauthenticated, throw `ForbiddenError` on wrong role.
  - `verifyPassword(plain: string, hash: string): Promise<boolean>`.
  - `isAllowedStudentEmail(email: string, domain: string, exists: (email: string) => Promise<boolean>): Promise<boolean>`.
  - `logAudit(entry: { actorRole; actorId: number | null; action: string; entity: string; entityId: number | null }): Promise<void>` (reads IP/user agent from `headers()`).

Providers: credentials `admin` (password vs `ADMIN_PASSWORD_HASH`), credentials `supervisor` (supervisorId + password vs `SUPERVISOR_PASSWORD_HASH`, supervisor must be active), Google only when `AUTH_GOOGLE_ENABLED === 'true'` (authorization param `hd`), credentials `dev-student` only when `NODE_ENV !== 'production' && DEV_STUDENT_LOGIN === 'true'`. JWT strategy, cookie httpOnly/secure/sameSite lax. Middleware redirects `/admin/*`, `/supervisor/*`, `/student/*` by role.

- [ ] **Step 1: Failing tests**: `isAllowedStudentEmail('a@gmail.com', 'pribadidepok.sch.id', async () => true) === false`; `isAllowedStudentEmail('a@pribadidepok.sch.id', ..., async () => false) === false`; `('A@Pribadidepok.sch.id', ..., async () => true) === true`; `verifyPassword('x', await hash('x'))` true, wrong password false; dev-student provider list excludes it when `NODE_ENV='production'` (test `buildProviders(env)` exported from `auth.ts`).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Login page**: tabs Admin / Supervisor / Student; supervisor dropdown from active supervisors sorted by name; errors "That password isn't right. Try again." Manually verify each role reaches its home and is bounced from the others.
- [ ] **Step 6: `scripts/hash-password.ts`** prints a bcrypt hash (cost 12) for an argument; document in README.
- [ ] **Step 7: Commit** `feat(auth): admin, supervisor, student logins with server guards and audit log`.

### Task 6: Admin shell, master data CRUD and import screens

**Files:**
- Create: `app/(admin)/admin/layout.tsx`, `components/ui/*`, `app/(admin)/admin/{participants,rooms,supervisors,subjects,import}/page.tsx` + `actions.ts`, `lib/db/repos/{students,rooms,supervisors,subjects}.ts`, `lib/import/plan.ts`
- Test: `tests/unit/import-plan.test.ts`, `tests/integration/repos-master.test.ts`

**Interfaces:**
- Consumes: Task 3 parsers, Task 5 `requireAdmin`, `logAudit`.
- Produces: repos `listStudents(filter?)`, `upsertStudent(row)`, `deleteStudent(id)` (refuses if attendance exists → `{ ok:false, reason:'HAS_ATTENDANCE' }`), same pattern for rooms/supervisors/subjects; `planStudentImport(incoming: StudentRow[], current: { nis: string; hasAttendance: boolean }[]): { create: StudentRow[]; update: StudentRow[]; removeSafe: string[]; keepFlagged: string[] }`; server actions `previewImport(kind, file)` → `ImportResult` + plan, `commitImport(token)`.

- [ ] **Step 1: Failing test** *(Review Focus 3)*: `planStudentImport` with current NIS `A` (hasAttendance true) and `B` (false) and incoming without both → `keepFlagged: ['A']`, `removeSafe: ['B']`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Integration test**: `deleteStudent` on a student with an attendance row returns `HAS_ATTENDANCE` and the row remains.
- [ ] **Step 6: UI**: sidebar (Dashboard, Import, Participants, Rooms, Supervisors, Subjects, Timetable, Roster, Submissions, Rules, Pointers, Settings, Export); mobile drawer. Lists with search, add/edit dialog, delete confirm. Import page: choose type, upload, preview table + warnings (amber) + errors (red, block confirm), confirm button. Participants table shows email column (editable).
- [ ] **Step 7: Verify manually**: import the real workbook through the UI on a fresh DB → 229 students, room 3 shows 12A with the mismatch warning.
- [ ] **Step 8: Commit** `feat(admin): shell, master data CRUD, import with preview`.

### Task 7: Timetable and duty roster

**Files:**
- Create: `lib/domain/roster.ts`, `lib/db/repos/{timetable,roster}.ts`, `app/(admin)/admin/timetable/page.tsx` + `actions.ts`, `app/(admin)/admin/roster/page.tsx` + `actions.ts`
- Test: `tests/unit/roster.test.ts`, `tests/integration/roster-real.test.ts`

**Interfaces:**
- Consumes: Task 2 `neededRoomSessions`; Task 4 seed.
- Produces:
  - `validateAssignment(a: Assignment, others: Assignment[], rooms: RoomRow[], sups: SupervisorRow[]): 'GENDER_MISMATCH' | 'DOUBLE_BOOKED' | null`
  - `autoAssign(needed: RoomSessionKey[], rooms: RoomRow[], sups: SupervisorRow[], fixed: Assignment[]): Assignment[]` — keeps `fixed`, fills the rest per spec §5 (fewest total duties, then fewest that day, then name; eligible = same gender group and not already in that session).
  - `loadByGroup(assignments: Assignment[], sups: SupervisorRow[]): { F: { name: string; count: number }[]; M: {...}[]; spread: { F: number; M: number } }` (spread = max − min).
  - Repo `saveAssignment(sessionId, roomId, supervisorId | null)` maps `ER_DUP_ENTRY` to `DOUBLE_BOOKED`; refused with `REPORT_SUBMITTED` when that room-session's report is submitted; when a draft exists, its `supervisor_id` moves to the new supervisor in the same transaction.
  - Repo `replaceTimetable(rows: TimetableRow[])` (creates missing `exam_days`, `sessions`, `subjects` after `normalizeSubject`), used by the schedule import on the Import page.

- [ ] **Step 1: Failing unit tests** (plus integration: reassigning a room-session with a draft moves the draft's `supervisor_id`; with a submitted report → `REPORT_SUBMITTED`): M supervisor on a PUTRI room → `GENDER_MISMATCH`; same supervisor in two rooms same session → `DOUBLE_BOOKED`; `autoAssign` on the small fixture never violates either; `fixed` assignments are preserved.
- [ ] **Step 2: Failing integration test on real seed**: `autoAssign(needed112, ...)` returns 112 assignments, F counts all in {3,4} (sum 48), M counts all in {4,5} (sum 64), `spread.F <= 1`, `spread.M <= 1`, zero validation errors.
- [ ] **Step 3: Run** → FAIL. **Step 4: Implement.** **Step 5: Run** → PASS.
- [ ] **Step 6: UI**: Timetable page per day with sessions 1–3 (default start/end editable) and entries table (grade, subject select, start, end; add/remove). Roster page: day tabs, grid rooms × sessions (cell shows needed/not needed, room gender chip, select of eligible supervisors only); "Auto-assign" (fills empty needed cells, confirm dialog); load sidebar with F and M sections, counts coloured: min = grey, max = primary, over min+1 = accent. Saving an invalid cell shows the error inline and doesn't save.
- [ ] **Step 7: Commit** `feat(roster): timetable editor, duty roster with auto-assign and rules`.

### Task 8: Supervisor schedule, rules and the exam report form

**Files:**
- Create: `lib/domain/report.ts`, `lib/domain/upload.ts`, `lib/db/repos/{reports,files}.ts`, `app/(supervisor)/supervisor/{layout,page}.tsx`, `app/(supervisor)/supervisor/rules/page.tsx`, `app/(supervisor)/supervisor/report/[sessionId]/[roomId]/page.tsx` + `actions.ts`, `components/report/*`, `app/api/files/[id]/route.ts`
- Test: `tests/unit/report.test.ts`, `tests/unit/upload.test.ts`, `tests/integration/reports.test.ts`

**Interfaces:**
- Consumes: Task 2 `participantsFor`, `CHECKLIST`, `todayInJakarta`; Task 5 `requireSupervisor`, `logAudit`; Task 7 roster repo.
- Produces:
  - `canSubmit(d: DraftPayload, nisList: string[]): { ok: true } | { ok: false; gap: 'attendance' | 'reason' | 'checklist' | 'signature'; ref?: string }` — reason `other` needs a non-empty note.
  - `pickRestoreSource(server: { version: number; updatedAt: string }, local: { baseVersion: number; savedAt: string; unsent: boolean } | null): 'server' | 'local'`
  - `validateUpload(f: { mime: string; size: number }, kind: 'signature' | 'evidence'): { ok: true } | { ok: false; message: string }` — max 4 MB; signature `image/png` only; evidence `image/jpeg|png|webp`, `application/pdf`.
  - Repo: `getOrCreateDraft(sessionId, roomId, supervisorId): Promise<ReportDto>`; `saveDraft(reportId, supervisorId, payload: DraftPayload, version: number): Promise<{ ok: true; version: number; savedAt: string } | { ok: false; conflict: true; current: ReportDto } | { ok: false; locked: true }>`; `saveSignature(reportId, supervisorId, png: Buffer): Promise<number>` (file id); `submitReport(reportId, supervisorId): Promise<{ ok: true; submittedAt: string } | { ok: false; gap: ... }>` (idempotent when already submitted); `unlockReport(reportId)` (admin). `ReportDto` = row + `attendance` + `checklist` parsed + `signatureFileId` + `participants: ParticipantGroup[]`.
  - Every repo call that takes `supervisorId` checks the report's room-session is assigned to them, else `ForbiddenError`.

- [ ] **Step 1: Failing unit tests**
  - `canSubmit` gaps in order: unmarked student → `attendance`; absent with reason `other` and empty note → `reason`; 9/10 checklist → `checklist`; no signature → `signature`; complete → ok.
  - *(Review Focus 2)* `pickRestoreSource({version:3, updatedAt:'…08:40'}, {baseVersion:3, savedAt:'…08:42', unsent:true}) === 'local'`; with `unsent:false` → `'server'`; `local === null` → `'server'`.
  - *(Review Focus 5)* `validateUpload({ mime:'image/jpeg', size: 8_000_000 }, 'evidence').ok === false` with message "That file is over 4 MB. Choose a smaller one."; `video/quicktime` rejected with "Upload a photo (JPG, PNG, WebP) or a PDF."
- [ ] **Step 2: Failing integration tests**
  - *(Review Focus 1)* two `saveDraft` calls with the same `version` → first ok (version+1), second `{ conflict: true }` and DB keeps the first payload.
  - *(Review Focus 2)* `submitReport` twice → both ok, `submitted_at` unchanged by the second; `saveDraft` after submit → `{ locked: true }`.
  - supervisor B calling `saveDraft` on supervisor A's report → `ForbiddenError`.
- [ ] **Step 3: Run** → FAIL. **Step 4: Implement** domain + repos + server actions (each action: guard → repo → `logAudit`). **Step 5: Run** → PASS.
- [ ] **Step 6: My schedule page**: today's duties first (via `todayInJakarta`), then the week; each duty card (day, session, time range = min start–max end of its groups, room + gender chip, report status chip) links to the report; below, full timetable and room list.
- [ ] **Step 7: Rules page**: for today's duties, rules/allowed materials/duration for each subject in the room.
- [ ] **Step 8: Report form** exactly as the approved mockup (spec §6): sticky status strip "Draft saved at HH:MM" + present count; `useAutosave` (local-storage key `ease:report:<id>` written on every change with `{ payload, baseVersion, savedAt, unsent:true }`; 1.5 s debounced `saveDraft`; on ok set `unsent:false`; on conflict show "Updated on another device — reloaded" and load `current`; on network error keep `unsent:true` and show "Not saved yet — retrying" with retry every 10 s). Signature via `signature_pad`; on stroke end export PNG and call `saveSignature` (debounced). Submit: confirm dialog → `submitReport`; show "Submitted" only on ok; on gap scroll to it. Locked view after submit.
- [ ] **Step 9: Verify manually** on a phone-width viewport: fill half a report, refresh → restored; kill network, edit, restore network → saves; submit → locked.
- [ ] **Step 10: Commit** `feat(supervisor): schedule, rules, exam report with autosave and signature`.

### Task 9: Admin monitoring — dashboard, submissions, report view, settings, rules, pointers

**Files:**
- Create: `app/(admin)/admin/page.tsx`, `app/(admin)/admin/submissions/page.tsx`, `app/(admin)/admin/reports/[id]/page.tsx` + `actions.ts`, `app/(admin)/admin/{settings,rules,pointers}/page.tsx` + `actions.ts`, `lib/db/repos/{settings,rules,pointers,dashboard}.ts`
- Test: `tests/integration/dashboard.test.ts`

**Interfaces:**
- Consumes: Task 7 roster/needed, Task 8 reports repo.
- Produces: `getSubmissionGrid(date: string): Promise<{ rooms: number[]; sessions: SessionNo[]; cells: Record<`${number}-${number}`, { needed: boolean; supervisor: string | null; status: 'not_started' | 'draft' | 'submitted'; reportId: number | null }> }>`; `getDashboardStats(date)`; `getSettings(): Promise<Settings>` / `updateSettings(patch)` with keys `exam_period_name, semester, academic_year, exam_officer_name, school_name, letterhead_line1, letterhead_line2, logo_file_id`.

- [ ] **Step 1: Failing test**: after creating a draft for room 2 Wed S1 and submitting room 3 Wed S1, `getSubmissionGrid('2026-12-09')` cells `2-1.status === 'draft'`, `3-1.status === 'submitted'`, `1-2.needed === true` (8A Global Perspective), and on `2026-12-11` `1-1.needed === false`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: UI**: dashboard stat cards (submitted / draft / not started today, attendance %, supervisors on duty) + today's grid; Submissions page with day tabs, chips Not started (grey) / Draft (amber) / Submitted (green), polling `router.refresh()` every 30 s and on window focus; cell → report view (read-only render of the form data, audit trail list, "Unlock" with confirm, PDF buttons). Settings form for all keys + logo upload. Rules editor per subject (rules, allowed materials, duration minutes). Pointers editor per subject (Drive URL, must start with `https://drive.google.com/` or `https://docs.google.com/`) with overview "N of 14 uploaded" and missing list.
- [ ] **Step 6: Commit** `feat(admin): dashboard, submission grid, report view, settings, rules, pointers`.

### Task 10: PDFs

**Files:**
- Create: `lib/pdf/strings.ts`, `lib/pdf/logo.ts` (generated by `scripts/make-logo.ts` from `Design/assets/logo-pribadi.jpg`), `lib/pdf/Letterhead.tsx`, `lib/pdf/BeritaAcara.tsx`, `lib/pdf/LembarKehadiran.tsx`, `lib/pdf/data.ts`, `app/api/pdf/report/[reportId]/route.ts`, `app/api/pdf/day/[date]/route.ts`
- Test: `tests/unit/pdf-strings.test.ts`, `tests/integration/pdf.test.ts`

**Interfaces:**
- Consumes: Task 8 `ReportDto`, Task 9 `getSettings`, Task 2 `CHECKLIST`.
- Produces:
  - `formatTanggalID(date: string): string` ("Rabu, 9 Desember 2026"), `formatTanggalPendek(date)` ("9 Desember 2026"), `reasonID(r: AbsenceReason): string` (Sakit/Izin/Tanpa Keterangan/Lainnya), `answerID(a: ChecklistAnswer)` (Ya/Tidak/Tidak berlaku), `statusID(s)` (Hadir/Tidak Hadir).
  - `buildReportPdfData(reportId: number): Promise<ReportPdfData>` — header fields, groups with registered/present/absent counts, absent list, checklist rows, notes, signature PNG buffer, settings.
  - `renderReportPdf(data: ReportPdfData[], type: 'berita' | 'hadir' | 'both'): Promise<Buffer>` — one `<Document>`, pages in input order (per report: berita then hadir when `both`).
  - Routes: admin only; day route uses submitted reports ordered session → room and returns header `X-Missing-Reports` listing room-sessions not submitted; filename `BeritaAcara_2026-12-09.pdf` etc.

Layout per spec §8 and the approved mockup v2: Helvetica; letterhead (logo 50 pt left, school name 17 pt bold `#1F3A5F`, two address lines 9.5 pt, rules 2.5 pt + 0.5 pt navy); title bold 12.5 pt; subtitle "A-EASE 1 SEMESTER 1 TAHUN AJARAN 2026/2027" from settings; table headers navy fill white text; group/total rows `#E8EEF6`; signature block left "Mengetahui," / "Exam Officer / Kepala EASE" / name bold underlined, right "Depok, <formatTanggalPendek>" / "Pengawas" / signature image 110×40 pt / name bold underlined; footer grey 8.5 pt "<doc> A-EASE 1 - Ruang N - Sesi N - <tanggal> - Halaman N" via `render={({ pageNumber }) => …}`; table header rows `fixed` so they repeat on page breaks.

- [ ] **Step 1: Failing tests**: `formatTanggalID('2026-12-09') === 'Rabu, 9 Desember 2026'`; `reasonID('no_info') === 'Tanpa Keterangan'`; integration: for a submitted room 2 Wed S1 report with one absent, `buildReportPdfData` gives 2 groups (4 and 16 registered), totals 20/19/1; `renderReportPdf([data], 'both')` returns a Buffer starting with `%PDF` and the text layer contains "BERITA ACARA PELAKSANAAN UJIAN" and "LEMBAR KEHADIRAN PESERTA UJIAN" (check with `pdf-parse` dev dependency).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Verify visually**: download room 2 and a full day; compare with mockup v2; check a 22-student room fits the attendance table on one page and long notes flow onto page 2 with repeated headers.
- [ ] **Step 6: Commit** `feat(pdf): berita acara and attendance sheet, single and day batch`.

### Task 11: Export

**Files:**
- Create: `app/api/export/[table]/route.ts`, `app/(admin)/admin/export/page.tsx`, `lib/db/repos/export.ts`
- Test: `tests/integration/export.test.ts`

**Interfaces:**
- Produces: `exportCsv(table: 'participants' | 'attendance' | 'reports' | 'roster'): Promise<string>` — UTF-8 with BOM (so Excel shows names correctly), headers in English; attendance rows: date, session, room, nis, name, class, subject, status, reason, note.

- [ ] **Step 1: Failing test**: `exportCsv('participants')` starts with `﻿nis,name,class,level,grade,room,email` and has 229 data lines on the seeded DB.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(admin): CSV export for backups`.

### Task 12: Deploy, README and dry run

**Files:**
- Create/Modify: `README.md`, `vercel.json` (region `sin1`)

- [ ] **Step 1: README** sections: env vars (from `.env.example`), generating password hashes, local setup, cPanel MySQL (create DB + user, grant only that DB, enable Remote MySQL host `%` and its risks, `max_allowed_packet` ≥ 16 MB recommended), migrations vs phpMyAdmin import of `db/schema.sql` + `db/seed.sql`, Google OAuth (consent screen Internal, authorised redirect `https://<domain>/api/auth/callback/google`, set `AUTH_GOOGLE_ENABLED=true`), Vercel deployment and Hobby-vs-Pro note, what the user must provide (host, port, DB name, user, password, MySQL version).
- [ ] **Step 2: Ask the user** for the GitHub private repo (or confirm Vercel CLI deploy) and the school DB details. If the DB isn't ready, deploy against a temporary DB only with the user's explicit agreement; never put real student data in a third-party DB without it.
- [ ] **Step 3: Deploy**: set env vars in Vercel, run migrations + seed against the target DB, deploy.
- [ ] **Step 4: Dry run** against the brief's acceptance checklist: restart/redeploy keeps data; role isolation (try admin URLs as supervisor → forbidden); double-booking blocked; load view counts; refresh mid-report restores; absent list with notes; signature in PDF; single and day PDFs; non-school Google account rejected (or dev login absent in production); submission grid updates after submit. Record results in `docs/dry-run-2026-12-05.md`.
- [ ] **Step 5: Commit** `docs: README and dry-run results`.

---

## Phase 2 (during exam week)

### Task 13: Student portal

**Files:**
- Create: `app/(student)/student/{layout,page}.tsx` (timetable), `card/page.tsx`, `pointers/page.tsx`, `rules/page.tsx`, `lib/db/repos/student-portal.ts`
- Test: `tests/integration/student-portal.test.ts`

**Interfaces:**
- Consumes: Task 5 `requireStudent`, Task 2 `participantsFor`, Task 9 rules/pointers repos.
- Produces: `getStudentHome(studentId): Promise<{ student; room: RoomRow; timetable: TimetableRow[] }>` — only the student's grade.

- [ ] **Step 1: Failing test**: a grade 7 student's timetable has no entries on `2026-12-11` and none on `2026-12-09` session 2; a grade 9 student sees `Business Studies` on `2026-12-09` session 2.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: UI**: timetable cards by day; exam card (logo, name, NIS, level/grade/class, "Room N · Putri/Putra", optional QR of NIS via a small QR library, print CSS for A6); pointers list (link or "Not uploaded yet"); rules per subject.
- [ ] **Step 6: Commit** `feat(student): timetable, exam card, pointers, rules`.

### Task 14: Cheating reports

**Files:**
- Create: `app/(student)/student/report-cheating/page.tsx` + `actions.ts`, `app/(admin)/admin/cheating/page.tsx` + `actions.ts`, `lib/db/repos/cheating.ts`, `components/upload/ImageUpload.tsx` (client downscale)
- Test: `tests/integration/cheating.test.ts`

**Interfaces:**
- Consumes: Task 8 `validateUpload`, files repo; Task 5 guards.
- Produces: `createCheatingReport(studentId, input: { date; session; roomNumber; subject; description; evidenceFileId?: number })`, `listCheatingReports()` (admin; includes reporter), `updateCheatingReport(id, { status, adminNotes })`. Evidence served via `/api/files/[id]` to admin only.

- [ ] **Step 1: Failing tests**: student creates a report → admin list shows it with reporter NIS; a supervisor or another student requesting the evidence file id → 403; description shorter than 10 characters → validation error "Describe what happened in a few words."
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: UI**: student form with confirmation "Your report was received. Only the exam officer can see who sent it."; admin inbox with status chips New (accent) / Reviewed / Resolved, notes, evidence preview.
- [ ] **Step 6: Commit** `feat(cheating): confidential student reports and admin inbox`.

---

## Schedule against the deadline

| Day | Tasks |
|---|---|
| Tue 1 Dec (evening) | 0 |
| Wed 2 Dec | 1, 2, 3, 4 |
| Thu 3 Dec | 5, 6, 7 |
| Fri 4 Dec | 8, 9 |
| Sat 5 Dec | 10, 11, 12 (deploy + dry run) |
| Mon 7 – Wed 9 Dec | 13, 14, fixes |
