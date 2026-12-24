# Creates (or updates) the Windows scheduled task that posts one CTA Story every day.
# Usage: powershell -ExecutionPolicy Bypass -File schedule-stories.ps1 [-At 20:00] [-List urls] [-TaskName 'Kimi Daily Story']
# Remove it with:  Unregister-ScheduledTask -TaskName 'Kimi Daily Story' -Confirm:$false
param([string]$At = '20:00', [string]$List = 'urls', [string]$TaskName = 'Kimi Daily Story')
$script = Join-Path $PSScriptRoot 'post-story.ps1'
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$script`" -List $List" -WorkingDirectory $PSScriptRoot
$trigger = New-ScheduledTaskTrigger -Daily -At $At
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 15)
$principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType S4U -RunLevel Limited
Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
Get-ScheduledTask -TaskName $TaskName | Get-ScheduledTaskInfo | Select-Object TaskName, NextRunTime | Format-List
