# Deploying EASE on cPanel

The app runs on the school's cPanel hosting as a Node.js app, next to its MySQL database. The code lives in **`~/repositories/EASE`** (cloned from GitHub); cPanel's *Setup Node.js App* runs it.

```
GitHub (pribadi-school/EASE) ──git pull──▶ ~/repositories/EASE ──npm run build──▶ Node.js app (server.js) ──▶ https://YOUR-SITE
                                                  │
                                                  └── .env.local (database, secrets: only on the server)
```

Who does it: someone with the school's **cPanel** login. Every command below is typed in **cPanel → Terminal**. Replace `YOUR-SITE` with the real address (e.g. `ease.pribadidepok.sch.id`) and `cpuser` with the cPanel user name (shown at the top right of cPanel).

**What the hosting must offer:** *Setup Node.js App* in cPanel (CloudLinux) with Node.js **20 or newer**, *Terminal*, and *MySQL Databases*. If *Setup Node.js App* or *Terminal* is missing, ask the hosting provider to enable them.

---

## 1. Create the database (once)

cPanel → **MySQL® Databases**:

1. *Create New Database*: `ease` (cPanel names it `cpuser_ease`).
2. *Add New User*: `ease` (→ `cpuser_ease`) with a long random password (use the *Password Generator*; keep it for step 4).
3. *Add User To Database*: that user → that database → tick **ALL PRIVILEGES**.

The app and the database are on the same server, so **Remote MySQL is not needed**: leave it alone.

## 2. Put the code in ~/repositories (once)

```bash
mkdir -p ~/repositories && cd ~/repositories && git clone https://github.com/pribadi-school/EASE.git
```

This makes `~/repositories/EASE`. (Instead you can use cPanel → *Git™ Version Control* → *Create*: Clone URL `https://github.com/pribadi-school/EASE.git`, Repository Path `repositories/EASE`.)

## 3. Create the Node.js app (once)

cPanel → **Setup Node.js App** → **Create Application**:

| Field | Value |
|---|---|
| Node.js version | the newest offered, at least 20 |
| Application mode | **Production** |
| Application root | `repositories/EASE` |
| Application URL | the site's address, e.g. `ease.pribadidepok.sch.id` (make the subdomain first under *Domains* if needed) |
| Application startup file | `server.js` |

Press **Create**. Don't press *Run NPM Install*: the deploy script does that.

## 4. Settings file (once)

The settings with passwords live in `~/repositories/EASE/.env.local` on the server only (never on GitHub).

```bash
cd ~/repositories/EASE && cp .env.example .env.local && openssl rand -base64 32
```

The last command prints a random secret for `AUTH_SECRET`. Now open the file in cPanel → **File Manager** → `repositories/EASE` (tick *Settings → Show Hidden Files*) → `.env.local` → **Edit**, and fill in:

```ini
DATABASE_URL=mysql://cpuser_ease:THE-DB-PASSWORD@localhost:3306/cpuser_ease
AUTH_SECRET=the secret printed above
AUTH_URL=https://YOUR-SITE
ADMIN_PASSWORD_HASH=see below
AUTH_GOOGLE_ENABLED=false
AUTH_GOOGLE_ID=
AUTH_GOOGLE_SECRET=
STUDENT_EMAIL_DOMAIN=pribadidepok.sch.id
DEV_STUDENT_LOGIN=false
SYNAPSE_ISSUER=https://synapse.pribadidepok.sch.id
SYNAPSE_CLIENT_ID=
SYNAPSE_CLIENT_SECRET=
```

- If the database password has special characters (`@ : / # ? &` …), write them URL-encoded, e.g. `@` → `%40`, `#` → `%23`.
- `ADMIN_PASSWORD_HASH`: on the exam officer's PC, in the project folder, run `npm run hash-password -- "the admin password"` and paste the line it prints. (The admin can change the password later in *Settings*.)
- Leave Google off until the Google sign-in client exists (README, section 4), then set `AUTH_GOOGLE_ENABLED=true`, the ID and secret, and run the deploy again.

## 5. Deploy

```bash
bash ~/repositories/EASE/scripts/cpanel-deploy.sh
```

It gets the latest code, installs packages, creates/updates the database tables, builds the site and restarts it. The first run takes several minutes. It ends with `✓ EASE is deployed`.

Then open `https://YOUR-SITE/invigilatorEASE` and sign in as admin.

## 6. Load the data (once, after the first deploy)

The tables are empty now. The data prepared on the exam officer's PC (students with their emails, rooms, timetable, supervisors, duty roster, exam information, pointers, settings) goes over in one file:

1. On the **PC**, in the project folder: `npm run db:export-data` → writes `db\ease-data.sql`. It leaves out test reports, attendance and test uploads.
2. cPanel → **phpMyAdmin** → click the database `cpuser_ease` on the left → **Import** → choose `ease-data.sql` → **Import**.
3. Delete `ease-data.sql` from the PC afterwards: it contains student names and emails.

The file **replaces** the data in those tables (students, rooms, timetable, supervisors, roster, exam information, pointers, settings), so importing it again later is safe and simply overwrites them. Do that only before exam week: exam reports and attendance aren't in the file and would no longer match. (Alternatively import everything through *Admin → Import* with the original spreadsheets.)

Check in the app: *Participants* shows 229 students, *Duty roster* is filled, *Settings* shows the Exam Officer.

## Updating the site later

On the PC: commit and push to GitHub (only from the `github-main` branch). Then in cPanel → Terminal:

```bash
bash ~/repositories/EASE/scripts/cpanel-deploy.sh
```

New database changes are applied automatically; data is kept. The new build replaces the live one only when it is complete: if the build dies, the old version keeps running.

**If the server can't build** (the shared host runs out of processes or memory: `failed to initiate panic`, `newosproc`, `Killed`), publish from a developer machine that has SSH access to the server. It builds there, uploads the result and runs the same deploy script:

```bash
bash scripts/publish.sh
```

It needs `main` committed and pushed, `npm ci` done, and an SSH host named `pribadi` (or set `EASE_SSH`). The previous build stays in `.next-old`; to go back to it: `cd ~/repositories/EASE && rm -rf .next && mv .next-old .next && touch tmp/restart.txt && pkill -f "lsnode:$PWD/"` (database changes stay).

When the site can't answer yet, visitors see one of three screens (all from `public/maintenance.html`), each of which goes on to the site by itself:

- **"Opening EASE…"** (loading, sleepy buddy): the app is starting. The host stops the app when nobody has used the site for a while, so the first visit after a quiet spell shows this for a few seconds.
- **"Hi there! EASE is getting a quick update"** (buddy with gears): the deploy script is updating packages and building. The site comes back when the script prints `✓ EASE is deployed`.
- **"Sorry, EASE can't open right now · Error 503"** (worried buddy): a real error. Either the app can't start (see `stderr.log`), or the web server itself answered 503: the script copies this page next to the site's `.htaccess` (as `ease-maintenance.html`, with an `ErrorDocument 503` line) for that.

## Keeping the site awake

The host shuts the app down after 5 minutes without visitors, and the next visitor waits while it starts (usually a few seconds, sometimes much longer). A cron job on the server visits the sign-in page every 4 minutes, Monday to Saturday, 06:00–18:00 (server time, WIB):

```cron
*/4 6-17 * * 1-6 curl -s -o /dev/null -m 60 https://ease.pribadidepok.sch.id/invigilatorEASE
```

See it with `crontab -l`; edit with `crontab -e` (the account has other jobs: keep them). The catch: the app holds its memory and processes on the shared host all through those hours, so remove this line first if other sites on the account run short.

## Troubleshooting

| What you see | What to do |
|---|---|
| `✗ No Node.js app for this folder yet` | Step 3: the Application root must be exactly `repositories/EASE`. |
| `✗ Missing .env.local` / `needs DATABASE_URL and AUTH_SECRET` | Step 4. |
| `Access denied for user` during "Updating the database tables" | Wrong user, password or database name in `DATABASE_URL`, or step 1.3 (privileges) was skipped. |
| The build stops with `Killed` or `JavaScript heap out of memory` | The hosting memory limit is too low. Try `EASE_BUILD_MEMORY_MB=1024 bash ~/repositories/EASE/scripts/cpanel-deploy.sh`; if it still fails, ask the provider for more memory (at least 2 GB) for the account. |
| The build stops with `ThreadPoolBuildError` / `Resource temporarily unavailable` / `SIGABRT` | The account's process limit was hit. The script already builds with 2 threads; try 1: `EASE_BUILD_THREADS=1 bash ~/repositories/EASE/scripts/cpanel-deploy.sh`. Stopping other Node.js apps of the account (Setup Node.js App → *Stop*) during the build also helps. |
| The site keeps showing "EASE is getting a quick update" | A deploy stopped halfway, so the page stayed on. Fix what the script reported and run it again. If the site was fine and you only want the page off: `rm ~/repositories/EASE/tmp/maintenance.on`. |
| The site shows "Sorry, EASE can't open right now · Error 503" | The app can't start: read `stderr.log` (next row). |
| Site shows "Incomplete response" / 503 / a Passenger error page | Read `~/repositories/EASE/stderr.log`: `tail -50 ~/repositories/EASE/stderr.log`. Then cPanel → Setup Node.js App → **Restart**. |
| The site's pages show "Something went wrong" | Usually the database: check `DATABASE_URL`, then the same `stderr.log`. |
| Students get Google "Access blocked" | README, section 4, step 4 (Trusted app). Also add `https://YOUR-SITE/api/auth/callback/google` as a redirect URI on the Google client. |
| `git pull` says "Your local changes would be overwritten" | Someone edited files on the server. Don't edit code there: run `cd ~/repositories/EASE && git status`, then `git checkout -- <file>` to drop the server-side edit. |
