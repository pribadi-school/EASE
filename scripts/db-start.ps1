# Starts the local MariaDB used for development (Windows only) and waits until it accepts connections.
# The server gets its own hidden console, so Ctrl+C or closing the terminal tab does not stop it.
$base = Join-Path $env:LOCALAPPDATA "ease-mariadb"
$ini = Join-Path $base "data\my.ini"
$bin = "C:\Program Files\MariaDB 13.1\bin"
$exe = Join-Path $bin "mariadbd.exe"
$port = 3306

function Test-DbPort {
  try {
    $c = New-Object System.Net.Sockets.TcpClient
    $iar = $c.BeginConnect("127.0.0.1", $port, $null, $null)
    $ok = $iar.AsyncWaitHandle.WaitOne(500) -and $c.Connected
    $c.Close()
    return $ok
  } catch { return $false }
}

if (Test-DbPort) { Write-Output "MariaDB is already running (127.0.0.1:$port)."; exit 0 }

if (-not (Test-Path $exe)) { Write-Error "MariaDB not found at $exe"; exit 1 }
if (-not (Test-Path $ini)) { Write-Error "Database config not found at $ini"; exit 1 }

# A leftover process that is not listening (e.g. still starting or crashed) would block a new start.
Get-Process -Name mariadbd -ErrorAction SilentlyContinue | Where-Object { -not (Test-DbPort) } | ForEach-Object {
  Start-Sleep -Seconds 3
  if (-not (Test-DbPort)) { Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue }
}

$proc = Start-Process -FilePath $exe -ArgumentList "--defaults-file=`"$ini`"" -WindowStyle Hidden -PassThru `
  -RedirectStandardError (Join-Path $base "server.err") -RedirectStandardOutput (Join-Path $base "server.out")

# After an unclean stop MariaDB runs crash recovery first, which can take several seconds.
for ($i = 0; $i -lt 120; $i++) {
  if (Test-DbPort) { Write-Output "MariaDB started (127.0.0.1:$port)."; exit 0 }
  if ($proc.HasExited) { break }
  Start-Sleep -Milliseconds 500
}

Write-Error "MariaDB did not start (see its log below)."
Get-Content (Join-Path $base "server.err") -Tail 20 -ErrorAction SilentlyContinue
exit 1
