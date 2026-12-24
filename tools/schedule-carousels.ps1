# Registers the Windows task "Kimi Carousels": runs post-carousel.ps1 every 30 minutes from 18:00 to 22:00 MYT daily.
# It posts only entries in carousels/schedule.json. Run once from E:\Video\ig-api.
# Remove: Unregister-ScheduledTask -TaskName 'Kimi Carousels'
$script = Join-Path $PSScriptRoot 'post-carousel.ps1'
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$script`"" -WorkingDirectory $PSScriptRoot
$trigger = New-ScheduledTaskTrigger -Daily -At '18:00'
$trigger.Repetition = (New-ScheduledTaskTrigger -Once -At '18:00' -RepetitionInterval (New-TimeSpan -Minutes 30) -RepetitionDuration (New-TimeSpan -Hours 4)).Repetition
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 20)
$principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType S4U -RunLevel Limited
Register-ScheduledTask -TaskName 'Kimi Carousels' -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
Write-Host "Registered 'Kimi Carousels' (every 30 min, 18:00-22:00 daily)."
