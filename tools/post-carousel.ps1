# Posts due image carousels to Instagram and the Facebook Page with Kimi's own Meta app tokens (config.json).
# Kimi OK'd the 26, 28 and 30 Dec 2026 carousels; add an entry only after he approves that carousel.
# Reads carousels/schedule.json from the FITNESS-QUIZ ig-media branch:
#   [{ "date": "2026-12-26", "time": "18:00", "id": "T1", "caption": "<text>", "images": ["<public jpg>", ...] }]
# An entry goes out once its date and time have come (up to 2 days late), once per platform.
# Usage (from E:\Video\ig-api):
#   powershell -ExecutionPolicy Bypass -File post-carousel.ps1 -Check    # read-only: tokens, every image link, what is due
#   powershell -ExecutionPolicy Bypass -File post-carousel.ps1 -DryRun   # shows what would go out now, posts nothing
#   powershell -ExecutionPolicy Bypass -File post-carousel.ps1           # posts any due entry not posted yet
# Log: carousels\carousel-log.txt. Pause: "carousels_paused": true in config.json.
param([switch]$Check, [switch]$DryRun, [switch]$SkipInstagram, [switch]$SkipFacebook)
$ErrorActionPreference = 'Stop'
$cfg = Get-Content (Join-Path $PSScriptRoot 'config.json') -Raw | ConvertFrom-Json
if ($cfg.skip_facebook) { $SkipFacebook = $true }  # "skip_facebook": true in config.json stops the Facebook Page only (Kimi, 30 Dec 2026).
$hostUrl = if ($cfg.api_host) { $cfg.api_host } else { 'https://graph.facebook.com' }
$ver = if ($cfg.api_version) { $cfg.api_version } else { 'v21.0' }
$api = "$hostUrl/$ver"
$page = $cfg.fb_page_id; $ptok = $cfg.fb_page_token; $tok = $cfg.access_token; $ig = $cfg.ig_user_id
$manifest = 'https://raw.githubusercontent.com/Kimidullz/FITNESS-QUIZ/ig-media/carousels/schedule.json'
$dir = Join-Path $PSScriptRoot 'carousels'; New-Item -ItemType Directory -Force $dir | Out-Null
$log = Join-Path $dir 'carousel-log.txt'

function Log($msg) { $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')`t$msg"; Write-Host $line; Add-Content $log $line -Encoding UTF8 }
function Call($method, $uri, $body = @{}) {
  try { return Invoke-RestMethod -Method $method $uri -Body $body }
  catch {
    # Facebook's reason is in the body or the WWW-Authenticate header; PowerShell often shows only "400 Bad Request".
    $d = $_.ErrorDetails.Message; $r = $_.Exception.Response
    if (-not $d -and $r) {
      try { $s = $r.GetResponseStream(); if ($s.CanSeek) { $s.Position = 0 }; $d = (New-Object IO.StreamReader($s)).ReadToEnd() } catch { }
      if (-not $d) { $d = "$($r.Headers['WWW-Authenticate'])" }
    }
    if (-not $d) { $d = $_.Exception.Message }
    throw "$method $uri failed: $($d -replace '\s+', ' ')"
  }
}
function Wait-Ready($id) {
  for ($i = 0; $i -lt 60; $i++) {
    $st = Call GET "$api/$id" @{ fields = 'status_code,status'; access_token = $tok }
    if ($st.status_code -eq 'FINISHED') { return }
    if ($st.status_code -eq 'ERROR') { throw "IG container $id failed: $($st.status)" }
    Start-Sleep -Seconds 3
  }
  throw "IG container $id was not ready in time."
}
# Sends the image file itself. On 26 Dec 2026 Facebook began refusing GitHub links ("Missing or invalid image file", code 324).
function Add-PagePhoto($url) {
  Add-Type -AssemblyName System.Net.Http
  $tmp = [IO.Path]::GetTempFileName(); $http = New-Object System.Net.Http.HttpClient; $form = New-Object System.Net.Http.MultipartFormDataContent
  try {
    Invoke-WebRequest $url -OutFile $tmp -UseBasicParsing
    $img = New-Object System.Net.Http.ByteArrayContent -ArgumentList @(,[IO.File]::ReadAllBytes($tmp))
    $img.Headers.ContentType = [System.Net.Http.Headers.MediaTypeHeaderValue]::Parse('image/jpeg')
    $form.Add((New-Object System.Net.Http.StringContent('false')), '"published"')
    $form.Add((New-Object System.Net.Http.StringContent($ptok)), '"access_token"')
    $form.Add($img, '"source"', '"slide.jpg"')
    $res = $http.PostAsync("$api/$page/photos", $form).GetAwaiter().GetResult()
    $txt = $res.Content.ReadAsStringAsync().GetAwaiter().GetResult()
    if (-not $res.IsSuccessStatusCode) { throw "photo upload failed: $($txt -replace '\s+', ' ')" }
    return ($txt | ConvertFrom-Json)
  } finally { $form.Dispose(); $http.Dispose(); Remove-Item $tmp -ErrorAction SilentlyContinue }
}
function First-Line($text) { if ($text) { ($text -split "`n")[0].Trim() } else { '' } }

if (-not $page -or -not $ptok) { throw 'config.json has no fb_page_id / fb_page_token. Run save-page-token.ps1 first.' }
$raw = Invoke-RestMethod "$($manifest)?t=$([DateTimeOffset]::Now.ToUnixTimeSeconds())"; $entries = @($raw)
$now = Get-Date
$posted = if (Test-Path $log) { @(Get-Content $log -Encoding UTF8) } else { @() }
function Logged($kind, $id) { @($posted | Where-Object { $_ -like "*`t$kind`t$id`t*" }).Count -gt 0 }
$due = @($entries | Where-Object {
  $at = [datetime]::ParseExact("$($_.date) $($_.time)", 'yyyy-MM-dd HH:mm', $null)
  $at -le $now -and $at -gt $now.AddDays(-2) -and (-not (Logged 'IG OK' $_.id) -or (-not $SkipFacebook -and -not (Logged 'FB OK' $_.id)))
})

if ($Check) {
  $p = Call GET "$api/$page" @{ fields = 'id,name'; access_token = $ptok }
  Write-Host "FB Page: $($p.name) ($($p.id)) - token OK"
  $me = Call GET "$api/$ig" @{ fields = 'id,username'; access_token = $tok }
  Write-Host "Instagram: @$($me.username) - token OK"
  foreach ($e in $entries) {
    $ok = 0
    foreach ($u in $e.images) { $r = Invoke-WebRequest $u -Method Head -UseBasicParsing; if ($r.StatusCode -eq 200 -and "$($r.Headers['Content-Type'])" -like 'image/jpeg*') { $ok++ } }
    Write-Host "$($e.id) $($e.date) $($e.time): $ok of $($e.images.Count) images OK, caption $($e.caption.Length) characters: $(First-Line $e.caption)"
  }
  Write-Host "Local time: $now. Due now and not posted: $(($due | ForEach-Object { $_.id }) -join ', ')"
  exit 0
}
if ($cfg.carousels_paused) { Write-Host 'Carousels are paused (carousels_paused in config.json).'; exit 0 }
if ($due.Count -eq 0) { Write-Host 'Nothing due.'; exit 0 }
if ($DryRun) { $due | ForEach-Object { Write-Host "Would post $($_.id): $(First-Line $_.caption)" }; exit 0 }

$failed = $false
foreach ($e in $due) {
  $n = @($e.images).Count
  if ($n -lt 2 -or $n -gt 10) { $failed = $true; Log "SKIP`t$($e.id)`tneeds 2 to 10 images, found $n"; continue }
  $first = First-Line $e.caption
  if (-not $SkipInstagram -and -not (Logged 'IG OK' $e.id)) {
    try {
      # A publish call can fail on our side after Instagram accepted it, so look before posting again.
      $live = @((Call GET "$api/$ig/media" @{ fields = 'id,caption'; limit = 15; access_token = $tok }).data | Where-Object { (First-Line $_.caption) -eq $first })
      if ($live.Count -gt 0) { Log "IG OK`t$($e.id)`t$($live[0].id)`talready live" }
      else {
        $kids = @()
        foreach ($u in $e.images) { $c = Call POST "$api/$ig/media" @{ image_url = $u; is_carousel_item = 'true'; access_token = $tok }; Wait-Ready $c.id; $kids += $c.id }
        $car = Call POST "$api/$ig/media" @{ media_type = 'CAROUSEL'; children = ($kids -join ','); caption = $e.caption; access_token = $tok }
        Wait-Ready $car.id
        $pub = Call POST "$api/$ig/media_publish" @{ creation_id = $car.id; access_token = $tok }
        Log "IG OK`t$($e.id)`t$($pub.id)"
      }
    } catch { $failed = $true; Log "IG FAIL`t$($e.id)`t$_" }
  }
  if (-not $SkipFacebook -and -not (Logged 'FB OK' $e.id)) {
    try {
      $live = @((Call GET "$api/$page/published_posts" @{ fields = 'id,message'; limit = 15; access_token = $ptok }).data | Where-Object { (First-Line $_.message) -eq $first })
      if ($live.Count -gt 0) { Log "FB OK`t$($e.id)`t$($live[0].id)`talready live" }
      else {
        $body = @{ message = $e.caption; access_token = $ptok }; $i = 0
        foreach ($u in $e.images) { $ph = Add-PagePhoto $u; $body["attached_media[$i]"] = "{`"media_fbid`":`"$($ph.id)`"}"; $i++ }
        $post = Call POST "$api/$page/feed" $body
        Log "FB OK`t$($e.id)`t$($post.id)"
      }
    } catch { $failed = $true; Log "FB FAIL`t$($e.id)`t$_" }
  }
}
if ($failed) { exit 1 }
