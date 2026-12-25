# EASE Exams — Pribadi Bilingual Boarding School

Web app for running the A-EASE exam week: participants, rooms, timetable, supervisor duty roster, exam reports (*berita acara*) with attendance and signatures, and Indonesian PDFs.

- **Admin** (Exam Officer / Head of EASE): imports, roster, monitoring, PDFs, exports, settings. Signs in at `/invigilatorEASE` (Admin tab) with a password, which can be changed under *Settings → Admin password*.
- **Invigilator** (*pengawas*): signs in at `/invigilatorEASE` by choosing their name (no password), sees their room duties and corridor duties side by side (tabs on a phone), and fills in the exam report on a phone or Chromebook. An unfinished report can be cleared to start over; a report counts as a draft only once something is filled in. Anyone who can open the page can pick any name, so every save and submit is logged with the device that made it (visible on the report view).
- **Sign in with Synapse** (staff, optional): appears on `/invigilatorEASE` once `SYNAPSE_ISSUER`, `SYNAPSE_CLIENT_ID` and `SYNAPSE_CLIENT_SECRET` are set on the server (Synapse → Administration → Apps & Sign-in → *Sign-in key*, return address `https://ease.pribadidepok.sch.id/api/auth/callback/synapse`). An invigilator is matched by the verified email entered under *Invigilators → School emails*; admins are the emails under *Settings → Admins*. Anyone else is refused. The tile in Synapse opens `/invigilatorEASE/synapse`. Name picking and the admin password still work.
- **Student**: signs in at the site address itself (`https://YOUR-SITE/`) with their school email (Google). Switched on once Google Workspace is set up. Staff use `https://YOUR-SITE/invigilatorEASE` (any capitalisation works; the old `/supervisorEASE` address forwards there); there is no `/login` page.

Stack: Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · Drizzle ORM + MySQL/MariaDB · Auth.js v5 · @react-pdf/renderer. Hosted on the school's cPanel (Node.js app + MySQL on the same server): see **[DEPLOY-CPANEL.md](DEPLOY-CPANEL.md)**.

Design and plan: [`docs/superpowers/specs/2026-12-01-ease-exam-app-design.md`](docs/superpowers/specs/2026-12-01-ease-exam-app-design.md), [`docs/superpowers/plans/2026-12-01-ease-exam-app.md`](docs/superpowers/plans/2026-12-01-ease-exam-app.md).

---

## 1. Environment variables

Copy `.env.example` to `.env.local` for development. In production set them in **Vercel → Project → Settings → Environment Variables**. Never commit real values.

| Variable | What it is |
|---|---|
| `DATABASE_URL` | `mysql://USER:PASSWORD@HOST:3306/DBNAME` (URL-encode special characters in the password) |
| `DATABASE_URL_TEST` | Local test database for `npm test` (never the school database) |
| `AUTH_SECRET` | Random 32+ character string. Generate with `npx auth secret` |
| `ADMIN_PASSWORD_HASH` | First admin password: output of `npm run hash-password -- "the admin password"`. Once the admin changes it in Settings, the new one is stored in the database and takes over. If it is ever forgotten, remove the `admin_password_hash` row from the `settings` table (phpMyAdmin) and the environment value works again. |
| `AUTH_GOOGLE_ENABLED` | `true` to show Google sign-in for students |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Google OAuth client (see section 4) |
| `STUDENT_EMAIL_DOMAIN` | `pribadidepok.sch.id` |
| `DEV_STUDENT_LOGIN` | `true` only on a developer machine: adds a test-student picker at `/dev-student` (the student sign-in page itself only ever shows Google). Ignored in production. |

The password hashes are base64-encoded bcrypt hashes, so they're safe in `.env` files (Next.js would otherwise mangle the `$` signs).

## 2. Local development

Requirements: Node.js 22 LTS and MySQL 5.7+ or MariaDB 10.3+.

```bash
npm install
npm run db:start            # Windows dev machine only: starts the local MariaDB
npm run db:migrate          # creates the tables in DATABASE_URL
npm run db:migrate -- --test
npm run db:seed             # loads the real data from data/seed/source (kept off git)
npm run dev                 # http://localhost:3000
npm test                    # unit + integration tests (uses DATABASE_URL_TEST)
```

The real student list lives in `data/seed/source/` on the exam officer's machine only (it is git-ignored). Anyone else can import the original spreadsheets through **Admin → Import**.

## 3. School database on cPanel (MySQL)

**What the developer needs from the school hosting:** host name, port (usually 3306), database name, user name, password, the MySQL/MariaDB version, and the `max_allowed_packet` value (Admin → phpMyAdmin → Variables).

1. **cPanel → MySQL® Databases**
   - *Create New Database*, e.g. `pribadi_ease`.
   - *Add New User* with a long random password.
   - *Add User To Database* → tick **ALL PRIVILEGES** for this database only.
2. **cPanel → Remote MySQL®**: Vercel has no fixed IP addresses, so add the host `%` (any host).
   - ⚠️ This lets anyone on the internet *try* to log in to this database user. Keep the password long and random, give the user access to this one database only, and remove the `%` entry after exam week if the app is no longer needed. If the host offers SSL for MySQL, add `?ssl={"rejectUnauthorized":true}` to `DATABASE_URL`.
   - Alternative: buy Vercel's static IP add-on and allow only those IPs.
3. **Create the tables**, either:
   - from a developer machine: set `DATABASE_URL` to the school database and run `npm run db:migrate`, then `npm run db:seed`; or
   - in **phpMyAdmin → Import**: first `db/schema.sql`, then `db/seed.sql` (both made by `npm run db:export-sql -- --seed`; `seed.sql` contains real student data — don't share it).
4. Character set: tables are created as `utf8mb4_unicode_ci` even if the database default is latin1.
5. Signatures, uploaded evidence and the logo are stored inside MySQL (`files` table, ≤ 4 MB each). Ask for `max_allowed_packet` of at least 16 MB.

Shared hosting limits simultaneous connections, so each app instance keeps a single pooled connection that closes after 10 s idle. Every connection uses UTC (`SET time_zone = '+00:00'`); the app shows times in WIB.

## 4. Student sign-in with Google (domain restricted)

1. Google Cloud Console → create a project → **OAuth consent screen**: *Internal* (only `pribadidepok.sch.id` accounts).
2. **Credentials → Create OAuth client ID → Web application**.
   - Authorised JavaScript origin: `https://YOUR-APP.vercel.app`
   - Authorised redirect URI: `https://YOUR-APP.vercel.app/api/auth/callback/google`
3. Put the client ID and secret into `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`, set `AUTH_GOOGLE_ENABLED=true`, redeploy.
4. **Allow the app for students** (Google Workspace super admin, once). Students are usually marked as under 18, and Google blocks unconfigured apps for them ("Access blocked" / "This app is blocked").
   - admin.google.com → **Security → Access and data control → API controls → Manage Third-Party App Access → Configure new app**.
   - Search by the OAuth **Client ID** from step 3, choose the organisational unit that holds the students (or the whole school) and set access to **Trusted**. It can take a few minutes, sometimes up to an hour, to take effect. Menu names change from time to time; look for *App access control* / *Third-party app access* under Security.
5. **Put the students' emails in the app.** The timetable data has no emails, and the Admin Console has no NIS, so the app matches them by name:
   - admin.google.com → **Directory → Users**, filter to the students (by organisational unit), **Download users** → *Currently filtered list*, *CSV*.
   - Admin → Import → **Student emails**, upload that file as it is (or paste a Google Sheets link). It reads *First Name*, *Last Name*, *Email Address*, *Status* and *Org Unit Path*. Teachers, other grades and suspended accounts are skipped; when the Org Unit Path ends in a class (like `/Students/SMP/7A`) the match is narrowed to that class.
   - Instead of the export you can use a workbook with **one tab per class** (tab named `7A`, `10B` …) holding `name` and `email`, or one sheet with `name`, `class`, `email`. The template is on the Import page.
   - The preview lists every name it couldn't match (spelt differently, or two students with the same name). Fix those in the file or type the email on **Participants**, then import again: only emails change, and repeating the import is safe.
   - The file holds student names and emails: delete it after the import, and don't e-mail it around or commit it.

A student can sign in only if the account is on the school domain **and** its email is on the participant list; everyone else sees an explanation on the sign-in page.

| What the student sees | Cause | Fix |
|---|---|---|
| "Access blocked" / "This app is blocked" / "admin has not approved" | The app is not Trusted for under-18 users | Step 4, for the right organisational unit; wait a few minutes |
| The app's "Use your school Google account … check your email on the participant list" message | Signed in with a personal Gmail, or their email isn't saved on their student record | Use the @pribadidepok.sch.id account; check the student under Participants |

## 5. Deploying

**On the school's cPanel (the chosen setup):** follow [DEPLOY-CPANEL.md](DEPLOY-CPANEL.md). The code goes to `~/repositories/EASE`, cPanel's *Setup Node.js App* runs `server.js`, and `bash ~/repositories/EASE/scripts/cpanel-deploy.sh` installs, migrates, builds and restarts. The database is on the same server, so Remote MySQL stays closed.

**Alternative, on Vercel:**

1. Push this repository to a **private** GitHub repository (the real student data is not in it).
2. Vercel → *Add New Project* → import the repository. Framework: Next.js. Region: **Singapore (sin1)** (set in `vercel.json`).
3. Add the environment variables from section 1 (Production).
4. Deploy. Then sign in as admin and check *Dashboard*, *Duty roster* and a PDF.
5. Vercel's free Hobby plan is for personal, non-commercial use; a school deployment probably needs the Pro plan.

## 6. Importing data

*Admin → Import* accepts the original spreadsheets or simple `.xlsx` / `.csv` files, and every import shows a preview before anything is saved:

- **Templates:** the top of the Import page has an example `.xlsx` for every kind of import (columns, a few made-up rows, and a "Read me" tab). Share them with whoever prepares the data for the next exam. They are checked in the tests by importing them back, so they always match the importer.
- **Student workbook** (one tab per room) replaces the participant list and rooms.
- **Students list** (`room, nis, name, class, email`), **Rooms** (`number, capacity, homeroom, gender`) and **Invigilators** (`Invigilator name, Gender`; the older `Nama Pengawas` heading also works) can be `.xlsx` or `.csv`.
- **Exam schedule** is also available under *Settings*, next to the exam dates. Uploading a schedule for different dates removes the exam days that are no longer used.
- Each import can come from a **Google Sheets or Drive link** instead of a file. The file must be shared as *Anyone with the link → Viewer* (the server has no Google sign-in). The app only ever downloads from `docs.google.com` and `drive.google.com`, and builds the download address itself.

## 7. PDF letterhead and footer

Both PDFs follow the school's stationery: logo and school name on the left, then the foundation name with address, telephone, email and website, and a red-and-navy footer band with the tagline. All of these texts (and the logo) are editable under *Admin → Settings → Printed reports*. A new logo replaces the current one on the next PDF.

## 8. Exam-week checklist

- Before Monday: import/confirm data, press **Auto-assign** on the roster and check the load panel, choose the **corridor** teachers (top two rows of the roster: one female and one male teacher per session, picked by hand, not counted in the load panel), fill in the exam information (rules, allowed and prohibited tools, exam password code) and the pointer links, check *Settings* (Exam Officer name, letterhead).
- During each session: watch **Submissions** and **Absences** (who did not join, by session, day and student); open a report to see who saved what from which device; **Unlock** a submitted report if it needs a correction.
- After each day: download the day PDFs (berita acara and attendance) from *Submissions*, and the CSV backups from *Export*.
