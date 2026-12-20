# Registers the Windows task "Kimi Daily Reel": runs post-reel.ps1 every 30 minutes from 10:00 to 14:00 MYT daily.
# Run once from E:\Video\ig-api in an admin PowerShell. Remove: Unregister-ScheduledTask -TaskName 'Kimi Daily Reel'
$script = Join-Path $PSScriptRoot 'post-reel.ps1'
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$script`"" -WorkingDirectory $PSScriptRoot
$trigger = New-ScheduledTaskTrigger -Daily -At '10:00'
$trigger.Repetition = (New-ScheduledTaskTrigger -Once -At '10:00' -RepetitionInterval (New-TimeSpan -Minutes 30) -RepetitionDuration (New-TimeSpan -Hours 4)).Repetition
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 20)
$principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType S4U -RunLevel Limited
Register-ScheduledTask -TaskName 'Kimi Daily Reel' -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
Write-Host "Registered 'Kimi Daily Reel' (every 30 min, 10:00-14:00 daily)."
