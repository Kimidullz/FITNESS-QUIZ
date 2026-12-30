# Post the day's autopilot reel to Instagram (Reels) and the Facebook Page (Page Reel) with Kimi's own Meta app tokens (config.json).
# Kimi chose this over Metricool for Instagram on 20 Dec 2026 (no third-party app; allows Trial Reels later). TikTok stays on Metricool.
# The cloud autopilot can't reach graph.facebook.com, so this runs on Kimi's PC from E:\Video\ig-api.
# It reads reels/schedule.json from the FITNESS-QUIZ ig-media branch: [{ "date": "2026-12-21", "time": "11:30", "id": "K62",
#   "url": "<public mp4>", "ig_caption": "<text>", "caption": "<FB text>", "cover_ms": 1500 }]. An entry goes out once its date and time have come, once only.
# Usage:
#   powershell -ExecutionPolicy Bypass -File post-fb-reel.ps1 -Check    # read-only: Page, token, today's entry
#   powershell -ExecutionPolicy Bypass -File post-fb-reel.ps1 -DryRun   # shows what would go out now, posts nothing
#   powershell -ExecutionPolicy Bypass -File post-fb-reel.ps1           # posts any due entry not posted yet
# Log: reels\fb-reel-log.txt (IG OK / FB OK lines). Pause: "reels_paused": true in config.json. -SkipInstagram / -SkipFacebook.
param([switch]$Check, [switch]$DryRun, [switch]$SkipInstagram, [switch]$SkipFacebook)
$ErrorActionPreference = 'Stop'
$cfg = Get-Content (Join-Path $PSScriptRoot 'config.json') -Raw | ConvertFrom-Json
if ($cfg.skip_facebook) { $SkipFacebook = $true }  # "skip_facebook": true in config.json stops the Facebook Page only (Kimi, 30 Dec 2026).
$hostUrl = if ($cfg.api_host) { $cfg.api_host } else { 'https://graph.facebook.com' }
$ver = if ($cfg.api_version) { $cfg.api_version } else { 'v21.0' }
$api = "$hostUrl/$ver"
$page = $cfg.fb_page_id; $ptok = $cfg.fb_page_token; $tok = $cfg.access_token; $ig = $cfg.ig_user_id
$manifest = 'https://raw.githubusercontent.com/Kimidullz/FITNESS-QUIZ/ig-media/reels/schedule.json'
$dir = Join-Path $PSScriptRoot 'reels'; New-Item -ItemType Directory -Force $dir | Out-Null
$log = Join-Path $dir 'fb-reel-log.txt'

function Log($msg) { $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')`t$msg"; Write-Host $line; if (-not $Check -and -not $DryRun) { Add-Content $log $line -Encoding UTF8 } }
function Call($method, $uri, $body = @{}, $headers = @{}) {
  try { return Invoke-RestMethod -Method $method $uri -Body $body -Headers $headers }
  catch { $d = $_.ErrorDetails.Message; if (-not $d) { $d = $_.Exception.Message }; throw "$method $uri failed: $d" }
}

if (-not $page -or -not $ptok) { throw 'config.json has no fb_page_id / fb_page_token. Run save-page-token.ps1 first.' }
$raw = Invoke-RestMethod "$($manifest)?t=$([DateTimeOffset]::Now.ToUnixTimeSeconds())"; $entries = @($raw)
$now = Get-Date
$posted = if (Test-Path $log) { Get-Content $log -Encoding UTF8 } else { @() }
function Done($kind, $id) { @($posted | Where-Object { $_ -like "*`t$kind OK`t$id`t*" }).Count -gt 0 }
$due = @($entries | Where-Object {
  $at = [datetime]::ParseExact("$($_.date) $($_.time)", 'yyyy-MM-dd HH:mm', $null)
  $at -le $now -and $at -gt $now.AddDays(-2) -and (-not (Done 'IG' $_.id) -or (-not $SkipFacebook -and -not (Done 'FB' $_.id)))
})
function Wait-Ready($id) {
  for ($i = 0; $i -lt 90; $i++) {
    $st = Call GET "$api/$id" @{ fields = 'status_code,status'; access_token = $tok }
    if ($st.status_code -eq 'FINISHED') { return }
    if ($st.status_code -eq 'ERROR') { throw "IG container $id failed: $($st.status)" }
    Start-Sleep -Seconds 10
  }
  throw "IG container $id was not ready after 15 min."
}

if ($Check) {
  $p = Call GET "$api/$page" @{ fields = 'id,name'; access_token = $ptok }
  Write-Host "FB Page: $($p.name) ($($p.id)) - token OK"
  $me = Call GET "$api/$ig" @{ fields = 'id,username'; access_token = $tok }
  Write-Host "Instagram: @$($me.username) - token OK"
  Write-Host "Manifest: $($entries.Count) entries; due now and not posted: $(($due | ForEach-Object { $_.id }) -join ', ')"
  exit 0
}
if ($cfg.reels_paused) { Write-Host 'Reels are paused (reels_paused in config.json).'; exit 0 }
if ($due.Count -eq 0) { Write-Host 'Nothing due.'; exit 0 }
if ($DryRun) { $due | ForEach-Object { Write-Host "Would post $($_.id) (IG done: $(Done 'IG' $_.id), FB done: $(Done 'FB' $_.id)): $($_.url)" }; exit 0 }

$failed = $false
foreach ($e in $due) {
  if (-not $SkipInstagram -and -not (Done 'IG' $e.id)) {
    try {
      $cap = if ($e.ig_caption) { $e.ig_caption } else { $e.caption }
      $body = @{ media_type = 'REELS'; video_url = $e.url; caption = $cap; share_to_feed = 'true'; access_token = $tok }
      if ($e.cover_ms) { $body['thumb_offset'] = "$($e.cover_ms)" }
      $c = Call POST "$api/$ig/media" $body
      Wait-Ready $c.id
      $pub = Call POST "$api/$ig/media_publish" @{ creation_id = $c.id; access_token = $tok }
      Log "IG OK`t$($e.id)`t$($pub.id)"
    } catch { $failed = $true; Log "IG FAIL`t$($e.id)`t$_" }
  }
  if (-not $SkipFacebook -and -not (Done 'FB' $e.id)) {
    try {
      $start = Call POST "$api/$page/video_reels" @{ upload_phase = 'start'; access_token = $ptok }
      $null = Call POST "https://rupload.facebook.com/video-upload/$ver/$($start.video_id)" @{} @{ Authorization = "OAuth $ptok"; file_url = $e.url }
      $fin = Call POST "$api/$page/video_reels" @{ upload_phase = 'finish'; video_id = $start.video_id; video_state = 'PUBLISHED'; description = $e.caption; access_token = $ptok }
      if (-not $fin.success) { throw "finish returned: $($fin | ConvertTo-Json -Compress)" }
      Log "FB OK`t$($e.id)`t$($start.video_id)"
    } catch { $failed = $true; Log "FB FAIL`t$($e.id)`t$_" }
  }
}
if ($failed) { exit 1 }
