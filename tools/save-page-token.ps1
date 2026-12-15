# Saves a Facebook Page token into config.json so Stories also post to the Facebook Page.
# How to use: copy your EXTENDED user token (Access Token Debugger > Extend Access Token > copy),
# then right-click this file > Run with PowerShell. The token is read from the clipboard and never shown.
$ErrorActionPreference = 'Stop'
$cfgPath = Join-Path $PSScriptRoot 'config.json'
$cfg = Get-Content $cfgPath -Raw | ConvertFrom-Json
$api = $(if ($cfg.api_host) { $cfg.api_host } else { 'https://graph.facebook.com' }) + $(if ($cfg.api_version) { '/' + $cfg.api_version } else { '' })
$userTok = (Get-Clipboard | Out-String).Trim()
if ($userTok -notmatch '^EA[A-Za-z0-9]+$') { Write-Host 'The clipboard does not hold a token. Copy the extended token first, then run this again.'; Read-Host 'Press Enter to close'; exit 1 }
try {
  $pages = (Invoke-RestMethod "$api/me/accounts?fields=id,name,access_token,tasks&access_token=$userTok").data
} catch { Write-Host "Meta refused the token: $($_.ErrorDetails.Message)"; Read-Host 'Press Enter to close'; exit 1 }
if (-not $pages) { Write-Host 'This token sees no Facebook Page. Generate it again and tick your Page in the Meta pop-up.'; Read-Host 'Press Enter to close'; exit 1 }
$page = $pages[0]
if ($pages.Count -gt 1) {
  for ($i = 0; $i -lt $pages.Count; $i++) { Write-Host "$($i + 1). $($pages[$i].name)" }
  $page = $pages[[int](Read-Host 'Which Page number?') - 1]
}
Copy-Item $cfgPath (Join-Path $PSScriptRoot 'config.backup-pagetoken.json') -Force
$cfg | Add-Member -NotePropertyName fb_page_id -NotePropertyValue $page.id -Force
$cfg | Add-Member -NotePropertyName fb_page_token -NotePropertyValue $page.access_token -Force
$cfg | ConvertTo-Json -Depth 5 | Set-Content $cfgPath -Encoding ASCII
Set-Clipboard -Value ' '
Write-Host "Saved. Stories will also go to the Facebook Page: $($page.name)"
Read-Host 'Press Enter to close'
