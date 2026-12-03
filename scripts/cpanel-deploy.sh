#!/usr/bin/env bash
# Deploys (or updates) EASE on cPanel. Run it in cPanel → Terminal:
#
#   bash ~/repositories/EASE/scripts/cpanel-deploy.sh
#
# It fetches the latest code from GitHub, installs packages, updates the
# database tables, builds the site and restarts it. Safe to run again.
# Everything is inside main(), so a `git pull` that changes this file can't
# break the run that is in progress.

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

  echo "• Installing packages (a few minutes the first time)…"
  # npm install, not npm ci: cPanel keeps node_modules as a link into the Node.js environment.
  npm install --include=dev --no-audit --no-fund

  echo "• Updating the database tables…"
  npm run db:migrate

  echo "• Building the site (several minutes)…"
  # The compiler (SWC) otherwise starts a thread per CPU core of the server, which
  # shared hosting refuses ("Resource temporarily unavailable" / SIGABRT).
  local threads="${EASE_BUILD_THREADS:-2}"
  RAYON_NUM_THREADS="$threads" TOKIO_WORKER_THREADS="$threads" UV_THREADPOOL_SIZE="$threads" \
  EASE_FAST_BUILD=1 NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=${EASE_BUILD_MEMORY_MB:-1536}" npm run build

  echo "• Restarting…"
  mkdir -p tmp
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
