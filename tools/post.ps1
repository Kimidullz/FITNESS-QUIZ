# Post a carousel to Instagram with the official Instagram API (Instagram Login).
# Usage:  powershell -ExecutionPolicy Bypass -File post.ps1 -Folder "E:\Video\carousel-meal-replacement"
# The folder must hold urls.txt (one public JPEG link per line, 2 to 10 lines) and caption.txt.
# Add -DryRun to check everything without publishing.
param([Parameter(Mandatory=$true)][string]$Folder, [switch]$DryRun)
$ErrorActionPreference = 'Stop'
$cfgPath = Join-Path $PSScriptRoot 'config.json'
$cfg = Get-Content $cfgPath -Raw | ConvertFrom-Json
$hostUrl = if ($cfg.api_host) { $cfg.api_host } else { 'https://graph.facebook.com' }
$api = $hostUrl + $(if ($cfg.api_version) { '/' + $cfg.api_version } else { '' })
$tok = $cfg.access_token
$urls = Get-Content (Join-Path $Folder 'urls.txt') | Where-Object { $_.Trim() -ne '' }
$caption = Get-Content (Join-Path $Folder 'caption.txt') -Raw -Encoding UTF8
if ($urls.Count -lt 2 -or $urls.Count -gt 10) { throw "A carousel needs 2 to 10 images; found $($urls.Count)." }

$ig = $cfg.ig_user_id
$me = Invoke-RestMethod "$api/$ig`?fields=id,username&access_token=$tok"
Write-Host "Account: @$($me.username) ($($me.id))"
foreach ($u in $urls) { $r = Invoke-WebRequest $u -Method Head -UseBasicParsing; Write-Host "OK $($r.StatusCode) $u" }
if ($DryRun) { Write-Host "Dry run finished. Nothing was posted."; exit 0 }

function Wait-Ready($id) {
  for ($i = 0; $i -lt 30; $i++) {
    $s = Invoke-RestMethod "$api/$id`?fields=status_code&access_token=$tok"
    if ($s.status_code -eq 'FINISHED') { return }
    if ($s.status_code -eq 'ERROR') { throw "Container $id failed." }
    Start-Sleep -Seconds 3
  }
  throw "Container $id was not ready in time."
}
$children = @()
foreach ($u in $urls) {
  $c = Invoke-RestMethod -Method Post "$api/$ig/media" -Body @{ image_url = $u; is_carousel_item = 'true'; access_token = $tok }
  Wait-Ready $c.id; $children += $c.id; Write-Host "Slide ready: $($c.id)"
}
$car = Invoke-RestMethod -Method Post "$api/$ig/media" -Body @{ media_type = 'CAROUSEL'; children = ($children -join ','); caption = $caption; access_token = $tok }
Wait-Ready $car.id
$pub = Invoke-RestMethod -Method Post "$api/$ig/media_publish" -Body @{ creation_id = $car.id; access_token = $tok }
$link = Invoke-RestMethod "$api/$($pub.id)?fields=permalink&access_token=$tok"
Write-Host "PUBLISHED: $($link.permalink)"
