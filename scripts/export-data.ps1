# Exports the data of the local database (Windows dev machine) to db\ease-data.sql,
# to load into the school database once its tables exist (DEPLOY-CPANEL.md, step 6).
#
#   npm run db:export-data
#
# Data only (the server makes the tables itself with db:migrate). Leaves out what
# only exists from testing: exam reports, attendance, cheating reports, uploaded
# files (signatures, photos) and the activity log.
# The file contains real student names and emails: it is git-ignored; delete it after the import.
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$envFile = Join-Path $root ".env.local"
$line = Select-String -Path $envFile -Pattern '^DATABASE_URL=(.+)$' | Select-Object -First 1
if (-not $line) { throw "DATABASE_URL is not set in .env.local" }
$uri = [Uri]$line.Matches[0].Groups[1].Value.Trim()
$user, $pass = $uri.UserInfo.Split(":", 2) | ForEach-Object { [Uri]::UnescapeDataString($_) }
$db = $uri.AbsolutePath.TrimStart("/")
$port = if ($uri.Port -gt 0) { $uri.Port } else { 3306 }

$dump = "C:\Program Files\MariaDB 13.1\bin\mariadb-dump.exe"
if (-not (Test-Path $dump)) { throw "mariadb-dump not found at $dump" }

$tables = "exam_periods", "exam_days", "sessions", "subjects", "rooms", "students", "supervisors",
  "timetable_entries", "supervisor_assignments", "corridor_duties", "exam_rules", "pointers", "settings"
$out = Join-Path $root "db\ease-data.sql"
$tmp = "$out.part"

$env:MYSQL_PWD = $pass
try {
  # --result-file writes the bytes as they are (PowerShell would re-encode names with accents).
  & $dump --host=$($uri.Host) --port=$port --user=$user --no-create-info --complete-insert --hex-blob `
    --skip-triggers --single-transaction --skip-add-locks --skip-comments --default-character-set=utf8mb4 `
    --result-file=$tmp $db @tables
  if ($LASTEXITCODE -ne 0) { throw "mariadb-dump failed" }
} finally {
  Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
}

$utf8 = New-Object Text.UTF8Encoding $false
# Empty the same tables first, so the import gives exactly this data even if the server
# already has some rows (defaults, an earlier import) instead of failing with "Duplicate entry".
$clear = ($tables | ForEach-Object { "DELETE FROM ``$_``;" }) -join "`n"
$header = "-- EASE data export ($(Get-Date -Format 'yyyy-MM-dd HH:mm')). Import into the school database AFTER its tables exist (db:migrate).`n" +
  "-- It REPLACES these tables: $($tables -join ', '). Import it before exam week starts (it does not touch reports or attendance).`n" +
  "-- Contains real student data: don't share it, delete it after the import.`n" +
  "SET NAMES utf8mb4;`nSET FOREIGN_KEY_CHECKS = 0;`n$clear`n"
$body = [IO.File]::ReadAllText($tmp, $utf8)
[IO.File]::WriteAllText($out, $header + $body + "`nSET FOREIGN_KEY_CHECKS = 1;`n", $utf8)
Remove-Item $tmp
$size = [math]::Round((Get-Item $out).Length / 1KB)
Write-Output "Wrote db\ease-data.sql ($size KB): $($tables -join ', ')."
