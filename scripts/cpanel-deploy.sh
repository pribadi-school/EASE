#!/usr/bin/env bash
# Deploys (or updates) EASE on cPanel. Run it in cPanel → Terminal:
#
#   bash ~/repositories/EASE/scripts/cpanel-deploy.sh
#
# It fetches the latest code from GitHub, installs packages, updates the
# database tables, builds the site and restarts it. Safe to run again.
# The new build is made in .next-new and replaces the live one (.next) only when
# it is complete, so a build that dies leaves the old site running.
# scripts/publish.sh builds on a developer machine instead and passes the result
# in EASE_PREBUILT (for when the shared host has no room to build).
# Everything is inside main(), so a `git pull` that changes this file can't
# break the run that is in progress.

# The web server answers "503 Service Unavailable" itself when it can't reach the app
# at all. Put the maintenance page next to the site's .htaccess (the one cPanel wrote
# for this app) and tell the web server to show it for 503. Safe to run again.
# No "< <(…)" here: cPanel's shell (CageFS) has no /dev/fd, so process substitution fails.
install_503_page() {
  local app_dir="$1" htaccess docroot found
  found=$(find "$HOME" -maxdepth 3 -name .htaccess -not -path "$app_dir/*" -exec grep -lE "PassengerAppRoot[[:space:]]+\"?$app_dir\"?[[:space:]]*$" {} + 2>/dev/null || true)
  if [ -z "$found" ]; then
    echo "! No .htaccess for this app found, so the web server's own 503 page is unchanged (the site still works)."
    return 0
  fi
  while IFS= read -r htaccess; do
    docroot=$(dirname "$htaccess")
    if ! cp "$app_dir/public/maintenance.html" "$docroot/ease-maintenance.html"; then
      echo "! Couldn't copy the 503 page to $docroot (the site still works)."
      continue
    fi
    if ! grep -q "BEGIN EASE maintenance page" "$htaccess"; then
      printf '\n# BEGIN EASE maintenance page\nErrorDocument 503 /ease-maintenance.html\n# END EASE maintenance page\n' >>"$htaccess" ||
        echo "! Couldn't add the 503 page to $htaccess (the site still works)."
    fi
    echo "• 503 page set up in $docroot"
  done <<<"$found"
}

build_here() {
  echo "• Building the site (several minutes)…"
  rm -rf .next-new
  mkdir -p .next-new
  if [ -d .next/cache ]; then mv .next/cache .next-new/cache; fi
  # The compiler (SWC) otherwise starts a thread per CPU core of the server, which
  # shared hosting refuses ("Resource temporarily unavailable" / SIGABRT).
  local threads="${EASE_BUILD_THREADS:-2}"
  RAYON_NUM_THREADS="$threads" TOKIO_WORKER_THREADS="$threads" UV_THREADPOOL_SIZE="$threads" \
  EASE_FAST_BUILD=1 NEXT_TELEMETRY_DISABLED=1 NEXT_DIST_DIR=.next-new NODE_OPTIONS="--max-old-space-size=${EASE_BUILD_MEMORY_MB:-1536}" npm run build
}

# Runs if the deploy stops early. Once packages and tables are fine, the old build
# (still in .next, untouched) can serve again; before that the page stays on.
on_stop() {
  if [ "$EASE_PACKAGES_OK" = 1 ] && [ -f .next/BUILD_ID ]; then
    rm -f tmp/maintenance.on
    echo "✗ The deploy stopped. The old version of the site is still running."
    echo "  If the build ran out of room, publish from the developer machine: bash scripts/publish.sh"
  else
    echo "✗ The deploy stopped, so the site still shows the maintenance page."
    echo "  Fix the problem and run this script again (or switch the page off: rm $PWD/tmp/maintenance.on)."
  fi
}

main() {
  set -euo pipefail
  local app_dir="$HOME/repositories/EASE"
  cd "$app_dir"

  # The Node.js environment cPanel made in "Setup Node.js App" (newest Node version if there are several).
  local activate
  activate=$(ls -d "$HOME"/nodevenv/repositories/EASE/*/bin/activate 2>/dev/null | sort -V | tail -1 || true)
  if [ -z "$activate" ]; then
    echo "✗ No Node.js app for this folder yet."
    echo "  cPanel → Setup Node.js App → Create Application, Application root: repositories/EASE, startup file: server.js"
    exit 1
  fi
  # cPanel's activate script reads variables that may be unset, so relax `set -u` while it runs.
  set +u
  # shellcheck disable=SC1090
  source "$activate"
  set -u
  echo "• Node $(node -v), npm $(npm -v)"

  if [ ! -f .env.local ]; then
    echo "✗ Missing $app_dir/.env.local (database, sign-in secret, admin password)."
    echo "  Create it from the example:  cp .env.example .env.local   then fill it in (see DEPLOY-CPANEL.md, step 4)."
    exit 1
  fi
  if ! grep -qE '^DATABASE_URL=.+' .env.local || ! grep -qE '^AUTH_SECRET=.+' .env.local; then
    echo "✗ .env.local needs DATABASE_URL and AUTH_SECRET (see DEPLOY-CPANEL.md, step 4)."
    exit 1
  fi

  echo "• Getting the latest code from GitHub…"
  git pull --ff-only

  if [ -n "${EASE_EXPECT_COMMIT:-}" ] && [ "$(git rev-parse HEAD)" != "$EASE_EXPECT_COMMIT" ]; then
    echo "✗ The server has different code from the build. Push to GitHub and publish again. Nothing changed."
    exit 1
  fi
  # Unpack an uploaded build before touching the site, so a damaged upload changes nothing.
  local prebuilt="${EASE_PREBUILT:-}"
  if [ -n "$prebuilt" ]; then
    rm -rf .next-new
    if ! tar xzf "$prebuilt" || [ ! -f .next-new/BUILD_ID ]; then
      echo "✗ The uploaded build is damaged or incomplete. Nothing changed."
      exit 1
    fi
  fi

  # From here until the new build is in place the site shows the maintenance page
  # (server.js checks for this file), so visitors don't see errors while packages
  # and tables change.
  mkdir -p tmp
  touch tmp/maintenance.on
  # Not local: the trap runs after main() has returned.
  EASE_PACKAGES_OK=0
  trap 'on_stop' EXIT
  echo "• Maintenance page is on while the site updates."

  echo "• Installing packages (a few minutes the first time)…"
  # npm install, not npm ci: cPanel keeps node_modules as a link into the Node.js environment.
  npm install --include=dev --no-audit --no-fund

  echo "• Updating the database tables…"
  # Plain node, not `npm run db:migrate`: the shared host has no room for tsx's extra processes.
  node scripts/migrate.mjs
  EASE_PACKAGES_OK=1

  if [ -n "$prebuilt" ]; then
    echo "• Using the build made on the developer machine."
  else
    build_here
  fi
  [ -f .next-new/BUILD_ID ] || { echo "✗ The build is incomplete."; exit 1; }
  # The swap: two renames, so the live folder is never half written.
  rm -rf .next-old
  if [ -d .next ]; then mv .next .next-old; fi
  mv .next-new .next
  # Optional extra: if it fails, the site still deploys.
  install_503_page "$app_dir" || echo "! Couldn't set up the web server's 503 page (the site still works)."

  echo "• Restarting…"
  trap - EXIT
  rm -f tmp/maintenance.on
  touch tmp/restart.txt
  if command -v cloudlinux-selector >/dev/null 2>&1; then
    cloudlinux-selector restart --json --interpreter nodejs --app-root repositories/EASE >/dev/null 2>&1 || true
  fi
  # LiteSpeed (lsnode) can keep the old copy of the app running with the old build and
  # settings; stop it, and the next visit starts a fresh one. Other apps are not touched.
  pkill -f "lsnode:$app_dir/" 2>/dev/null || true

  echo "✓ EASE is deployed ($(git log -1 --format='%h %s'))."
  echo "  Open the site and sign in at /invigilatorEASE. If it shows an error, read $app_dir/stderr.log"
}

main "$@"
