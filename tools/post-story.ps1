# Post today's CTA Story to Instagram (and the Facebook Page, when the token allows it).
# Usage (from E:\Video\ig-api):
#   powershell -ExecutionPolicy Bypass -File post-story.ps1 -Check    # read-only check: account, permissions, Page; makes an IG story container but does NOT publish it
#   powershell -ExecutionPolicy Bypass -File post-story.ps1 -DryRun   # shows which story would go out today, posts nothing
#   powershell -ExecutionPolicy Bypass -File post-story.ps1           # posts today's story (once per day)
# -List tips|myths|urls picks stories\<name>.txt (default urls = the 8 PM CTA list). Each list posts once a day.
# Options: -Index N picks story N (1-based) instead of today's rotation; -Force posts even if today already has a post; -SkipFacebook.
# Story list: stories\urls.txt (one public link per line: 1080x1920 JPEG, or .mp4 video for Instagram only; lines starting with # are skipped).
# Log: stories\story-log.txt. Set "stories_paused": true in config.json to pause without touching the scheduled task.
# Set "story_skip_days": ["Monday"] in config.json to keep a day free for a poll Story posted by hand.
param([switch]$Check, [switch]$DryRun, [int]$Index = 0, [switch]$Force, [switch]$SkipFacebook, [string]$List = 'urls')
$ErrorActionPreference = 'Stop'
$cfg = Get-Content (Join-Path $PSScriptRoot 'config.json') -Raw | ConvertFrom-Json
$hostUrl = if ($cfg.api_host) { $cfg.api_host } else { 'https://graph.facebook.com' }
$api = $hostUrl + $(if ($cfg.api_version) { '/' + $cfg.api_version } else { '' })
$tok = $cfg.access_token; $ig = $cfg.ig_user_id
$dir = Join-Path $PSScriptRoot 'stories'; $log = Join-Path $dir 'story-log.txt'
$today = (Get-Date).ToString('yyyy-MM-dd')
$tag = if ($List -eq 'urls') { 'story' } else { "$List story" }

function Log($msg) { $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')`t$msg"; Write-Host $line; if (-not $Check -and -not $DryRun) { Add-Content $log $line -Encoding UTF8 } }
function Graph($method, $path, $body = @{}, $token = $tok) {
  $body['access_token'] = $token
  try {
    if ($method -eq 'GET') { return Invoke-RestMethod -Method Get "$api/$path" -Body $body }
    return Invoke-RestMethod -Method Post "$api/$path" -Body $body
  } catch {
    $detail = $_.ErrorDetails.Message; if (-not $detail) { $detail = $_.Exception.Message }
    throw "Graph $method $path failed: $detail"
  }
}
function Add-PagePhoto($pageId, $pageToken, $url) {
  # Facebook stopped taking image links on /photos (26 Dec 2026, code 324), so upload the JPEG itself.
  Add-Type -AssemblyName System.Net.Http
  $tmp = [IO.Path]::GetTempFileName(); $http = New-Object System.Net.Http.HttpClient; $form = New-Object System.Net.Http.MultipartFormDataContent
  try {
    Invoke-WebRequest $url -OutFile $tmp -UseBasicParsing
    $img = New-Object System.Net.Http.ByteArrayContent -ArgumentList @(,[IO.File]::ReadAllBytes($tmp))
    $img.Headers.ContentType = [System.Net.Http.Headers.MediaTypeHeaderValue]::Parse('image/jpeg')
    $form.Add((New-Object System.Net.Http.StringContent('false')), '"published"')
    $form.Add((New-Object System.Net.Http.StringContent($pageToken)), '"access_token"')
    $form.Add($img, '"source"', '"story.jpg"')
    $res = $http.PostAsync("$api/$pageId/photos", $form).GetAwaiter().GetResult()
    $txt = $res.Content.ReadAsStringAsync().GetAwaiter().GetResult()
    if (-not $res.IsSuccessStatusCode) { throw "Graph POST $pageId/photos failed: $($txt -replace '\s+', ' ')" }
    return ($txt | ConvertFrom-Json)
  } finally { $form.Dispose(); $http.Dispose(); Remove-Item $tmp -ErrorAction SilentlyContinue }
}
function Wait-Ready($id) {
  for ($i = 0; $i -lt 60; $i++) {
    $s = Graph GET $id @{ fields = 'status_code,status' }
    if ($s.status_code -eq 'FINISHED') { return }
    if ($s.status_code -eq 'ERROR') { throw "Container $id failed: $($s.status)" }
    Start-Sleep -Seconds 5
  }
  throw "Container $id was not ready in time."
}
function Get-Page {
  if ($cfg.fb_page_id -and $cfg.fb_page_token) { return [pscustomobject]@{ id = $cfg.fb_page_id; name = 'Page from config'; access_token = $cfg.fb_page_token; tasks = @('CREATE_CONTENT') } }
  $pages = (Graph GET 'me/accounts' @{ fields = 'id,name,access_token,tasks' }).data
  if ($cfg.fb_page_id) { $pages = @($pages | Where-Object { $_.id -eq $cfg.fb_page_id }) }
  if ($pages.Count -eq 1) { return $pages[0] }
  if ($pages.Count -gt 1) { Write-Host "Several Pages found; set fb_page_id in config.json to one of: $(($pages | ForEach-Object { "$($_.name)=$($_.id)" }) -join ', ')" }
  return $null
}

$urls = @(Get-Content (Join-Path $dir "$List.txt") -Encoding UTF8 | Where-Object { $_.Trim() -ne '' -and -not $_.Trim().StartsWith('#') })
if ($urls.Count -lt 1) { throw "stories\$List.txt has no links." }
if ($Index -lt 1) { $Index = ([int](((Get-Date).Date - [datetime]'2026-01-01').TotalDays) % $urls.Count) + 1 }
$url = $urls[$Index - 1].Trim()
$isVideo = $url -match '\.mp4($|\?)'
$media = if ($isVideo) { @{ video_url = $url; media_type = 'STORIES' } } else { @{ image_url = $url; media_type = 'STORIES' } }

$me = Graph GET $ig @{ fields = 'id,username' }
Write-Host "Instagram: @$($me.username)   Story $Index of $($urls.Count): $url"

if ($Check) {
  try { $perms = (Graph GET 'me/permissions').data | Where-Object { $_.status -eq 'granted' } | ForEach-Object { $_.permission }; Write-Host "Granted: $($perms -join ', ')" } catch { Write-Host "Could not read permissions: $_" }
  $r = Invoke-WebRequest $url -Method Head -UseBasicParsing; Write-Host "Image link OK ($($r.StatusCode))"
  try { $c = Graph POST "$ig/media" $media; Wait-Ready $c.id; Write-Host "IG STORY: OK (container $($c.id) is ready; not published, it expires by itself)" } catch { Write-Host "IG STORY: NOT OK. $_" }
  try { $p = Get-Page; if ($p) { Write-Host "FB PAGE: $($p.name) ($($p.id)); tasks: $($p.tasks -join ',')"; if ($p.tasks -contains 'CREATE_CONTENT') { Write-Host 'FB STORY: probably OK (needs pages_manage_posts in the list above)' } } else { Write-Host 'FB STORY: NOT OK. The token sees no Facebook Page (needs pages_show_list + pages_manage_posts).' } } catch { Write-Host "FB STORY: NOT OK. $_" }
  exit 0
}
if ($cfg.stories_paused) { Write-Host 'Stories are paused (stories_paused in config.json).'; exit 0 }
if ($cfg.story_skip_days -and ($cfg.story_skip_days -contains (Get-Date).DayOfWeek.ToString())) { Write-Host "Skipped: $((Get-Date).DayOfWeek) is a manual poll day (story_skip_days in config.json)."; exit 0 }
if (-not $Force -and (Test-Path $log) -and (Select-String -Path $log -Pattern "^$today .*`tIG OK`t$tag " -Quiet)) { Write-Host "Today's story is already posted."; exit 0 }
if ($DryRun) { Write-Host 'Dry run finished. Nothing was posted.'; exit 0 }

$failed = $false
try {
  $c = Graph POST "$ig/media" $media
  Wait-Ready $c.id
  $pub = Graph POST "$ig/media_publish" @{ creation_id = $c.id }
  Log "IG OK`t$tag $Index`t$($pub.id)`t$url"
} catch { $failed = $true; Log "IG FAIL`t$tag $Index`t$_" }

if (-not $SkipFacebook -and -not $cfg.skip_facebook) {
  try {
    $p = if ($isVideo) { $null } else { Get-Page }
    if ($isVideo) { Log "FB SKIP`tvideo stories go to Instagram only" }
    elseif ($p) {
      $photo = Add-PagePhoto $p.id $p.access_token $url
      $st = Graph POST "$($p.id)/photo_stories" @{ photo_id = $photo.id } $p.access_token
      Log "FB OK`t$tag $Index`t$($st.post_id)"
    } else { Log "FB SKIP`tno Page visible to this token" }
  } catch { Log "FB FAIL`t$tag $Index`t$_" }
}
if ($failed) { exit 1 }
