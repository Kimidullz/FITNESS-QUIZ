# Post the day's autopilot reel to the Facebook Page as a Reel, with Kimi's own Page token (config.json).
# The cloud autopilot can't reach graph.facebook.com, so this runs on Kimi's PC from E:\Video\ig-api.
# It reads reels/schedule.json from the FITNESS-QUIZ ig-media branch: [{ "date": "2026-12-21", "time": "11:30", "id": "K62",
#   "url": "<public mp4>", "caption": "<text>" }]. An entry goes out once its date and time have come, once only.
# Usage:
#   powershell -ExecutionPolicy Bypass -File post-fb-reel.ps1 -Check    # read-only: Page, token, today's entry
#   powershell -ExecutionPolicy Bypass -File post-fb-reel.ps1 -DryRun   # shows what would go out now, posts nothing
#   powershell -ExecutionPolicy Bypass -File post-fb-reel.ps1           # posts any due entry not posted yet
# Log: reels\fb-reel-log.txt. Pause: "fb_reels_paused": true in config.json.
param([switch]$Check, [switch]$DryRun)
$ErrorActionPreference = 'Stop'
$cfg = Get-Content (Join-Path $PSScriptRoot 'config.json') -Raw | ConvertFrom-Json
$hostUrl = if ($cfg.api_host) { $cfg.api_host } else { 'https://graph.facebook.com' }
$ver = if ($cfg.api_version) { $cfg.api_version } else { 'v21.0' }
$api = "$hostUrl/$ver"
$page = $cfg.fb_page_id; $ptok = $cfg.fb_page_token
$manifest = 'https://raw.githubusercontent.com/Kimidullz/FITNESS-QUIZ/ig-media/reels/schedule.json'
$dir = Join-Path $PSScriptRoot 'reels'; New-Item -ItemType Directory -Force $dir | Out-Null
$log = Join-Path $dir 'fb-reel-log.txt'

function Log($msg) { $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')`t$msg"; Write-Host $line; if (-not $Check -and -not $DryRun) { Add-Content $log $line -Encoding UTF8 } }
function Call($method, $uri, $body = @{}, $headers = @{}) {
  try { return Invoke-RestMethod -Method $method $uri -Body $body -Headers $headers }
  catch { $d = $_.ErrorDetails.Message; if (-not $d) { $d = $_.Exception.Message }; throw "$method $uri failed: $d" }
}

if (-not $page -or -not $ptok) { throw 'config.json has no fb_page_id / fb_page_token. Run save-page-token.ps1 first.' }
$entries = @(Invoke-RestMethod "$($manifest)?t=$([DateTimeOffset]::Now.ToUnixTimeSeconds())")
$now = Get-Date
$posted = if (Test-Path $log) { Get-Content $log -Encoding UTF8 } else { @() }
$due = @($entries | Where-Object {
  $id = $_.id
  $at = [datetime]::ParseExact("$($_.date) $($_.time)", 'yyyy-MM-dd HH:mm', $null)
  $done = @($posted | Where-Object { $_ -like "*`tFB OK`t$id`t*" }).Count -gt 0
  $at -le $now -and $at -gt $now.AddDays(-2) -and -not $done
})

if ($Check) {
  $p = Call GET "$api/$page" @{ fields = 'id,name'; access_token = $ptok }
  Write-Host "FB Page: $($p.name) ($($p.id)) - token OK"
  Write-Host "Manifest: $($entries.Count) entries; due now and not posted: $(($due | ForEach-Object { $_.id }) -join ', ')"
  exit 0
}
if ($cfg.fb_reels_paused) { Write-Host 'FB reels are paused (fb_reels_paused in config.json).'; exit 0 }
if ($due.Count -eq 0) { Write-Host 'Nothing due.'; exit 0 }
if ($DryRun) { $due | ForEach-Object { Write-Host "Would post $($_.id): $($_.url)" }; exit 0 }

$failed = $false
foreach ($e in $due) {
  try {
    $start = Call POST "$api/$page/video_reels" @{ upload_phase = 'start'; access_token = $ptok }
    $null = Call POST "https://rupload.facebook.com/video-upload/$ver/$($start.video_id)" @{} @{ Authorization = "OAuth $ptok"; file_url = $e.url }
    $fin = Call POST "$api/$page/video_reels" @{ upload_phase = 'finish'; video_id = $start.video_id; video_state = 'PUBLISHED'; description = $e.caption; access_token = $ptok }
    if (-not $fin.success) { throw "finish returned: $($fin | ConvertTo-Json -Compress)" }
    Log "FB OK`t$($e.id)`t$($start.video_id)"
  } catch { $failed = $true; Log "FB FAIL`t$($e.id)`t$_" }
}
if ($failed) { exit 1 }
