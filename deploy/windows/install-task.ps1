# Starts FXWright at every logon. MetaTrader 5 needs a logged-in desktop session, so on a VPS
# enable automatic logon; a Windows service would not see the terminal.
param(
    [string] $Config = (Join-Path (Get-Location) 'config.yaml'),
    [string] $Python = (Get-Command python).Source
)
$ErrorActionPreference = 'Stop'
$Config = (Resolve-Path $Config).Path
$script = Join-Path $PSScriptRoot 'run-forever.ps1'
$arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`" -Config `"$Config`" -Python `"$Python`""
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arguments
$trigger = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -StartWhenAvailable `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName 'FXWright' -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
Write-Host "Installed. Start it now with: Start-ScheduledTask FXWright"
