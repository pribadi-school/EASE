#!/usr/bin/env bash
# Publishes EASE from a developer machine: builds here (the shared host often has
# no room to), uploads the build and runs scripts/cpanel-deploy.sh on the server.
#
#   bash scripts/publish.sh
#
# The server is the SSH host "pribadi" (set EASE_SSH for another).
set -euo pipefail
cd "$(dirname "$0")/.."
host="${EASE_SSH:-pribadi}"
site="${EASE_SITE:-https://ease.pribadidepok.sch.id}"

git fetch -q origin main
if [ -n "$(git status --porcelain)" ] || [ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ]; then
  echo "✗ Commit and push to main first, so the server gets the same code."
  exit 1
fi
commit=$(git rev-parse HEAD)

echo "• Checking types and building here…"
npx tsc --noEmit -p .
rm -rf .next-new
NEXT_DIST_DIR=.next-new EASE_FAST_BUILD=1 NEXT_TELEMETRY_DISABLED=1 npm run build
rm -rf .next-new/cache

pack=$(mktemp)
trap 'rm -f "$pack"' EXIT
# COPYFILE_DISABLE: no macOS "._" files in the archive.
COPYFILE_DISABLE=1 tar czf "$pack" .next-new

# One connection at a time: the server is shared and small.
echo "• Uploading…"
ssh "$host" 'mkdir -p ~/repositories/EASE/tmp && cat > ~/repositories/EASE/tmp/build.tgz' <"$pack"
echo "• Publishing…"
ssh "$host" "cd ~/repositories/EASE && git pull --ff-only -q && EASE_PREBUILT=tmp/build.tgz EASE_EXPECT_COMMIT=$commit bash scripts/cpanel-deploy.sh && rm -f tmp/build.tgz"

echo "• Checking the site (the app takes a moment to start)…"
for _ in 1 2 3 4 5 6; do
  sleep 10
  if curl -fsS -m 30 -o /dev/null "$site/invigilatorEASE"; then
    echo "✓ $site/invigilatorEASE answers."
    exit 0
  fi
done
echo "✗ $site/invigilatorEASE doesn't answer. Read ~/repositories/EASE/stderr.log on the server."
exit 1
