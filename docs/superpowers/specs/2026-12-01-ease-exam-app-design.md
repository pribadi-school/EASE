# EASE Exam Management App — Design

**Date:** 2026-12-01 · **Exam period:** A-EASE 1, Semester 1, Academic Year 2026/2027, **Mon 7 – Fri 11 Dec 2026**
**School:** Pribadi Bilingual Boarding School (SMP–SMA Pribadi Depok)

Decisions are marked **(user)** when the user made them and **(call)** when they are the builder's/designer's choice that the user can still overrule.

---

## 1. Intent

The Exam Officer currently runs EASE exam week from spreadsheets and paper. This app replaces that with one place to:

- hold the participants, rooms, timetable and supervisor duty roster
- let each supervisor fill in the official exam report (*berita acara*) and attendance on a phone or Chromebook in the room, in under 2 minutes, without losing work
- give the Exam Officer a live view of which reports are in, and print-ready Indonesian PDFs of every report

**Success:** on Mon 7 Dec every supervisor can log in, see their duty, and submit a signed report, and the Exam Officer can download each day's PDFs.

**Anti-goals:** a report that disappears on refresh; a supervisor in two rooms at once; a male supervisor in a girls' room or the other way round; students seeing who reported cheating.

### Non-goals
- **No seating plan** (user): no seat grid, no seat numbers, no same-grade adjacency warning. Rooms only group students for attendance and reports.
- No live sync with Google Sheets; data comes in through CSV/Excel uploads.
- No online exam delivery (the exam itself runs elsewhere on Chromebooks).

---

## 2. Delivery phases (call)

The exam starts six days after this design. Scope is split:

| Phase | Deadline | Contents |
|---|---|---|
| **1** | Deployed by **Sat 5 Dec** for a dry run | Admin: imports, master data, timetable, duty roster (auto-assign, gender rule, double-booking block, load view), settings, submission dashboard, read-only report view, both PDFs (single + day batch), CSV export. Supervisor: login, my schedule, today's rules, exam report form with autosave, signature, submit/lock. |
| **2** | During exam week | Student portal (timetable, exam card, pointers, rules, cheating report), admin cheating-report inbox, pointers overview, exam rules editing UI polish. |

Exam information and pointers *data* exist in Phase 1 (supervisors need the exam information view); only the student-facing screens wait.

---

## 3. Users and login

| Role | Login | Notes |
|---|---|---|
| Admin (Exam Officer / Head of EASE) | Single admin password | |
| Supervisor (*Pengawas*) | Pick name from dropdown (28 active supervisors); **no password** (user decision 2026-12-02, to make exam day quicker). Same page as the admin: `/supervisorEASE` | |
| Student | Google sign-in, school domain only (`@pribadidepok.sch.id`) **— pending Workspace confirmation**. Until then a dev-only login (pick from participant list). | Phase 2 |

- The admin password starts as a bcrypt hash in an env var (`ADMIN_PASSWORD_HASH`); the admin can change it in Settings, after which the new hash is kept in the database and takes over. The plaintext passwords appear in the original brief, which must not be committed. Recommend changing the admin password before launch.
- Students sign in at the site address (`/`) with their school email; admin and supervisors share `/supervisorEASE` (user decisions 2026-12-02). The staff address is not a secret or a security control, only a separate page.
- Google: enabled by `GOOGLE_CLIENT_ID/SECRET` + `AUTH_GOOGLE_ENABLED=true`. Pass `hd` to Google, and on the server also check the email domain **and** that the email matches a student row. Reject otherwise.
- Dev student login works only when `NODE_ENV !== "production"` and `DEV_STUDENT_LOGIN=true`.
- Sessions: Auth.js JWT in an HTTP-only, Secure, SameSite=Lax cookie carrying `{ role, supervisorId | studentId }`.
- **Every** server action / route handler calls a guard (`requireAdmin()`, `requireSupervisor()`, `requireStudent()`) and scopes queries by the session's id. A supervisor can read/write only reports for duties assigned to them.
- **No supervisor password (user):** anyone who can open the page can act as any supervisor. Mitigation: an `audit_log` row (who, action, IP, user agent, time) for every report save/submit, shown on the admin report view; the admin can unlock a report that was changed wrongly.

---

## 4. Real data (verified 2026-12-01 against the source sheets)

- **Supervisors:** 28 (user confirmed), each with Gender F/M — 14 F, 14 M. Source: Google Sheet "Data", tab *Supervisor/Teacher* (columns `Nama Pengawas`, `Gender`).
- **Rooms:** 12. Rooms 1–5 **PUTRI**, 6–12 **PUTRA**. Capacity and number from the tab name `N-CAP-HOMEROOM GENDER`.
- **Students:** 229, keyed by **NIS**. Room is fixed for the whole week.
- **Schedule:** 55 entries over 5 days, 2 sessions per day, start/end per grade (SMA 08.00–10.00, SMP 08.00–09.30 in session 1; session 2 mostly 10.30–12.00, Thu SMP Arabic 10.30–12.30, Fri grade 9 PPKn 10.00–12.00).
- **Supervised room-sessions:** 112 (rooms 1, 6, 7, 8 hold only grades 7–8 and are empty on Friday). Load: F group 48 duties (6×4, 8×3), M group 64 duties (8×5, 6×4).
- **Exam Officer:** Muhammad Dhzuhri Agistian, S.Pd. (seed value for settings).

### Import rules (user)
1. Homeroom comes from the header **inside** each room sheet (e.g. `3/12A`), not the tab name. Room 3 = **12A**. Warn on mismatch.
2. "Mathematic" → **Mathematics** (alias map, applied on every import).
3. **Arabic** (SMP, grades 7–9) and **Arabic/Turkish** (SMA, 10–12) are separate subjects. Warn if either appears at the wrong level.

### Import rules (call)
- Class comes from the CLASS column, never derived from NIS (several NIS prefixes don't match the current class).
- Only tabs matching `^\d+-\d+-\S+ (PUTRI|PUTRA)$` are room tabs; skip *SKEMA RUANG*, *LIST PESERTA*, *LIST PESERTA (2)*.
- Find the table by locating the `NO. / NIS / NAMES / CLASS` header row; ignore stray cells (room 11 has a lone "7").
- Room tabs are the source of truth for names (class list has different capitalisation for one student).
- Schedule: day name only on a day's first row; carry it down. Year comes from the exam period. Session number = order of distinct time blocks within the day, where blocks starting before 10:00 are session 1 and from 10:00 are session 2 (so Fri grade 9 PPKn 10.00 is session 2).
- Room 3 capacity 22 with 20 students is fine (not an error).
- Every import runs as **preview → confirm**: show parsed rows and warnings, write in one transaction on confirm. Re-import upserts by natural key (NIS, room number, supervisor name, date+session+grade).

---

## 5. Domain rules

- **Who sits in a room-session:** students of that room whose grade has a timetable entry in that session. Grouped by (subject, start, end) — e.g. room 2 Wed S1 = grade 9 Biology 08.00–09.30 + grades 10–12 Biology 08.00–10.00.
- **A room-session needs a supervisor** only if that set is non-empty.
- **Gender rule (user):** PUTRI rooms → F supervisors only; PUTRA rooms → M only. Enforced on save and in auto-assign.
- **No double-booking:** one supervisor per session at most once — enforced by a DB unique key `(session_id, supervisor_id)` plus a friendly check before save. Also unique `(session_id, room_id)`.
- **Auto-assign:** per gender group, fill each needed room-session with the eligible supervisor who has the fewest duties so far, tie-break by fewest duties that day then name; never two rooms in one session. Admin can then edit any cell. Load view shows counts per supervisor, coloured against the group's min/max, so F and M groups are balanced separately.
- **Reassigning a duty** is allowed while its report is not submitted. A draft follows the room-session; the report's supervisor becomes the newly assigned one (call).

---

## 6. Screens

UI language: English. Visual style: card-based dashboard inspired by the Dribbble "Examone" reference; Inter/Plus Jakarta Sans; 12–16px radius; soft shadows.

**Colour tokens (call):** `--color-primary: #1F6FB2` (buttons, top bar — passes WCAG AA with white text), `--color-primary-light: #4FA3E0` and tint `#E8F3FC` (highlights, group headers), `--color-accent: #C62828` (school red: Absent, alerts, cheating), `--color-navy: #1F3A5F` (PDF headings), neutrals grey/navy text on white.

### Admin (left sidebar, top bar; drawer on mobile)
- **Dashboard:** stat cards (reports submitted / draft / not started today, attendance %, supervisors on duty) + today's room × session grid.
- **Imports:** student workbook, supervisors, schedule (original layouts and clean CSV), with preview/warnings.
- **Participants**, **Rooms**, **Supervisors**, **Subjects** — list, add, edit, delete; participants carry an `email` column fillable by import.
- **Timetable:** per day, sessions 1–3 with entries (grade, subject, start, end).
- **Duty roster:** grid of rooms × sessions per day; cells pick from eligible supervisors; Auto-assign button; load sidebar with counts per supervisor (F/M sections).
- **Absences recap:** a page listing every student who did not join, for each session and each day (room, subject, reason, note, who reported it), an overview table by day and session, a whole-week view by student to spot repeat absences, and a CSV download. It counts reports still in progress, so it fills in live during the exam.
- **Submission dashboard:** room × session grid per day; cell status Not started / Draft / Submitted; updates on page focus and every 30 s.
- **Report view:** read-only report with audit trail; **Unlock** button (returns it to draft).
- **PDFs:** single room-session (berita acara, attendance, or both) and full-day batch. Batch includes only submitted reports and lists the missing ones before download (call).
- **Exam information** (per subject: rules, allowed tools, prohibited tools, exam password code, duration) and **Pointers** (Drive URL per subject, with uploaded/missing overview, one Save all button). The exam code is shown only to the admin and to supervisors of rooms sitting that subject, never to students (user decision 2026-12-02; renamed from "Exam rules").
- **Cheating reports** inbox (Phase 2): status New/Reviewed/Resolved, internal notes, evidence view.
- **Settings:** exam period name/semester/year, Exam Officer name and title, school name, letterhead address lines (default from the reference PDF), logo.
- **Export:** CSV/Excel of participants, attendance, reports.

### Supervisor (mobile-first, large tap targets)
- **My schedule:** my duties (day, session, time, room) + full timetable and room list.
- **Exam information:** exam password code, rules, allowed and prohibited tools and duration for every subject sat in my rooms, one block per subject.
- **Exam report form** — approved mockup (2026-12-01):
  - pre-filled room, supervisor, date, session; editable actual start/end
  - attendance grouped by subject+time; ✓/✗ per student; "Mark all present"
  - absent students appear in a red "Absent" card below with one-tap reason (Sick / Permission / No information / Other) + optional note; "Other" requires a note (call)
  - checklist of 10 items, each Yes / No / N/A
  - notes textarea; signature pad (`signature_pad`) with Clear
  - status strip: "Draft saved at HH:MM" and present count
  - **Submit** with confirm dialog; blocked until every student is marked, every checklist item answered and a signature drawn (jumps to the first gap); after submit the form is read-only for the supervisor.

### Student (Phase 2)
Timetable for their grade; digital exam card (logo, name, NIS, level/grade/class, room + gender, optional QR containing NIS); pointers; rules; cheating report form (date, session, subject, room, description, optional evidence) with "received confidentially" confirmation.

---

## 7. Draft autosave

- Report row is created when the supervisor first opens a duty (status `draft`).
- Every change updates local state, writes a local-storage backup (`ease:report:<id>`), and after a 1.5 s debounce calls `saveDraft(reportId, payload, version)`.
- Server uses optimistic concurrency (`version` column). On conflict (same report open on two devices) the newer save wins and the other device shows "Updated on another device — reloaded".
- On open: load server draft; if local backup is newer and unsent, offer to restore it; otherwise discard local copy. Server is the source of truth.
- Signature is saved as PNG (data URL → `files` row) on stroke end, also debounced.
- Submit sets status `submitted`, `submitted_at`, locks edits. Admin unlock sets it back to `draft` and logs it.

---

## 8. PDFs (user: Indonesian; formal design delegated to Claude)

Generated server-side with `@react-pdf/renderer`, A4 portrait, built-in Helvetica (Arial-like). Style follows the school's reference document (`Analisis_CP_TP_ATP_…pdf`): logo-left letterhead, navy school name, address/phone/email/website lines, thick + thin navy rule; bold uppercase centred title; colon key-value block; navy "A./B./C./D." headings; tables with navy header row and light-blue group rows; grey footer `<document> - Ruang N - Sesi N - <date> - Halaman N`.

**Berita Acara Pelaksanaan Ujian:** Hari/Tanggal, Sesi, Ruang (+Putri/Putra), Waktu Pelaksanaan (actual), Pengawas → A. Mata Pelajaran dan Jumlah Peserta (per grade group: kelas, mapel, jadwal, terdaftar, hadir, tidak hadir, total) → B. Peserta Tidak Hadir (nama, kelas, keterangan) → C. Prosedur Pelaksanaan Ujian (10 items, Ya/Tidak/Tidak berlaku) → D. Catatan Pengawas.

**Lembar Kehadiran Peserta Ujian:** header block, table No. / NIS / Nama / Kelas / Status (Hadir/Tidak Hadir) / Keterangan, grouped by grade+subject+time, totals row.

**Signature block (user):** left "Mengetahui, Exam Officer / Kepala EASE" + name from settings (bold, underlined, signs on paper); right "Depok, <date> / Pengawas" + captured signature image + supervisor name.

Translations: Present→Hadir, Absent→Tidak Hadir, Sick→Sakit, Permission→Izin, No information→Tanpa Keterangan, Other→Lainnya (+note); free-text notes printed as typed. Indonesian day/month names.

Day batch = one merged PDF rendered as a single react-pdf `<Document>` with pages for each submitted room-session, ordered session → room.

---

## 9. Architecture

| Area | Choice |
|---|---|
| App | Next.js (App Router) + TypeScript + Tailwind; server actions for mutations |
| Hosting | **Vercel (user)**, region `sin1` |
| DB | **MySQL on school cPanel via Remote MySQL** — details deferred (user: "discuss later"). Local dev DB until then; switching = `DATABASE_URL` only |
| ORM | **Drizzle + mysql2** (call): plain `.sql` migrations importable in phpMyAdmin; tiny pool (`connectionLimit: 1`, short idle timeout) reused via a module singleton |
| Auth | Auth.js v5 (credentials ×2 + Google) |
| PDF | `@react-pdf/renderer` (call; Puppeteer too heavy for Vercel) |
| Files | **Stored in MySQL (user)** in a `files` table; ≤4 MB per upload (Vercel 4.5 MB body limit); images downscaled client-side to ~1600 px JPEG; served only by an authenticated route |
| Excel | A maintained xlsx parser (builder's choice, e.g. `exceljs`) |
| Data access | All DB access through `lib/db/*` repositories; pages/components never query directly |
| Time | Exam dates as `DATE`, schedule times as `TIME` in WIB wall-clock (call); timestamps `DATETIME` in UTC, displayed in Asia/Jakarta |
| Charset | `utf8mb4` / `utf8mb4_unicode_ci` |
| Schema/seed delivery | `npm run db:migrate` + `npm run db:seed` (real data from `data/seed/`), plus generated `db/schema.sql` and `db/seed.sql` for phpMyAdmin import. Seed CSVs are exported from the source sheets read on 2026-12-01 |
| Subjects | Created automatically from the schedule import (after the alias map) |

### Data model

All tables have `id` PK, `created_at`, `updated_at` unless noted.

- `exam_periods` (name, semester, academic_year, start_date, end_date, is_active)
- `rooms` (period_id FK, number UNIQUE per period, name — default "Ruang N", capacity, homeroom_class, gender PUTRI|PUTRA)
- `students` (nis UNIQUE, name, email NULL UNIQUE, level SMP|SMA, grade 7–12, class_name, room_id FK)
- `supervisors` (name UNIQUE, gender F|M, is_active)
- `subjects` (name UNIQUE, level SMP|SMA|NULL=both)
- `exam_days` (period_id FK, date UNIQUE)
- `sessions` (day_id FK, number 1–3, default_start, default_end; UNIQUE(day_id, number))
- `timetable_entries` (session_id FK, grade, subject_id FK, start_time, end_time; UNIQUE(session_id, grade))
- `supervisor_assignments` (session_id, room_id, supervisor_id; UNIQUE(session_id, room_id), UNIQUE(session_id, supervisor_id))
- `exam_rules` (the exam information of a subject: subject_id UNIQUE FK, rules TEXT, allowed_materials TEXT, prohibited_materials TEXT, exam_code VARCHAR(100), duration_minutes)
- `pointers` (subject_id UNIQUE FK, drive_url)
- `exam_reports` (session_id, room_id, supervisor_id, status draft|submitted, actual_start, actual_end, checklist JSON, notes TEXT, signature_file_id FK NULL, version INT, submitted_at, unlocked_at, unlocked_count; UNIQUE(session_id, room_id))
- `attendance` (report_id FK, student_id FK, status present|absent|NULL, reason sick|permission|no_info|other NULL, note; UNIQUE(report_id, student_id))
- `cheating_reports` (reporter_student_id FK, session_id, room_id, subject_id, description, evidence_file_id NULL, status new|reviewed|resolved, admin_notes)
- `files` (kind signature|evidence|logo, mime, size, sha256, data MEDIUMBLOB, created_by_role, created_by_id; no updated_at)
- `settings` (key PK, value TEXT)
- `audit_log` (actor_role, actor_id, action, entity, entity_id, ip, user_agent, created_at)

Checklist JSON: `{ "<item_key>": "yes" | "no" | "na" }` with item keys and EN/ID labels defined in code (`lib/checklist.ts`) so PDF and form stay in sync.

---

## 10. Testing

- Unit tests (Vitest) on domain logic with a small fake dataset: room-session participants and grouping, which room-sessions need supervisors (expects 112 on real seed), auto-assign (gender rule, no double-booking, F 3–4 / M 4–5 spread), import parsers against fixtures shaped like the real workbook and schedule grid, PDF data assembly.
- Integration tests on server actions for role guards (supervisor can't touch another's report; student can't hit admin routes).
- Manual dry run on Sat 5 Dec against the acceptance checklist in the brief.

---

## 11. Open items (user to provide later)

1. **Database:** MySQL/MariaDB version, `max_allowed_packet`, DB quota, Remote MySQL enabled, credentials, SSL support. Remote MySQL from Vercel likely needs host `%` (Vercel has no static IPs without a paid add-on) — mitigate with a DB user limited to this database and a long random password.
2. **Google Workspace OAuth** for students, and student emails (not in the data yet).
3. **Vercel plan:** Hobby is for non-commercial personal use; a school deployment probably needs Pro.
4. **Letterhead address** for Pribadi Bilingual Boarding School (defaulting to the reference PDF's SMP Pribadi Beji address; editable in settings).
5. **Local tooling:** Node 22 LTS and a local MySQL/MariaDB need installing on the dev machine (ask before installing).

## 12. Left to the builder

Component library choice, exact page routes, icon set, chart library for the dashboard, xlsx parser, test fixtures, README structure (must cover env vars, cPanel DB/user creation, migrations or phpMyAdmin import, Google OAuth with domain restriction, Vercel deployment and Remote MySQL).
