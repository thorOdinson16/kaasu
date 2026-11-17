# Tailscale Funnel hosting for Kaasu (Supabase mode), run from the repo root.
#   powershell -File scripts/funnel.ps1            build, start the server, publish via Funnel
#   powershell -File scripts/funnel.ps1 -SkipBuild reuse the existing build
#   powershell -File scripts/funnel.ps1 -Down      stop the server and the Funnel
#   powershell -File scripts/funnel.ps1 -Status
param([switch]$Down, [switch]$SkipBuild, [switch]$Status, [int]$Port = 3000)

$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
$pidFile = ".funnel.pid"

function Stop-Server {
  if (Test-Path $pidFile) {
    $id = [int](Get-Content $pidFile)
    cmd /c "taskkill /PID $id /T /F >nul 2>&1"
    Remove-Item $pidFile -Force
    Write-Host "Server stopped."
  }
}

if ($Status) { tailscale funnel status; exit 0 }

if ($Down) {
  tailscale funnel reset
  Stop-Server
  Write-Host "Funnel off. The site is no longer public."
  exit 0
}

if (-not (Get-Command tailscale -ErrorAction SilentlyContinue)) { throw "tailscale is not installed." }
Stop-Server
if (-not $SkipBuild) { npm run build; if ($LASTEXITCODE) { throw "build failed" } }

Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
  ForEach-Object { cmd /c "taskkill /PID $($_.OwningProcess) /T /F >nul 2>&1" }
$env:PORT = "$Port"
$p = Start-Process -FilePath "npm.cmd" -ArgumentList "run", "start:prod" -PassThru -WindowStyle Hidden `
  -RedirectStandardOutput "server.log" -RedirectStandardError "server.err.log"
$p.Id | Set-Content $pidFile

$up = $false
foreach ($i in 1..30) {
  Start-Sleep -Seconds 1
  try { Invoke-WebRequest "http://127.0.0.1:$Port/" -UseBasicParsing -TimeoutSec 3 | Out-Null; $up = $true; break } catch {}
}
if (-not $up) { Stop-Server; throw "Server did not start. See server.log and server.err.log." }

tailscale funnel --bg $Port
Write-Host ""
tailscale funnel status
Write-Host "`nStop with: powershell -File scripts/funnel.ps1 -Down"
