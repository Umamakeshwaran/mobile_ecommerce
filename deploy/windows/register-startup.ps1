<#
Starts the site now and after every reboot, before anyone signs in. Run as administrator.
  .\deploy\windows\register-startup.ps1 [-Port 3000]
Remove it with: Unregister-ScheduledTask MobileShop
#>
param([int]$Port = 3000, [string]$TaskName = 'MobileShop')
. "$PSScriptRoot\common.ps1"
Assert-Administrator
$null = Get-Node

# The site may read its folder, and write only where it has to.
$uploads = Get-Setting 'UPLOAD_DIR' '.data/uploads'
if (-not [IO.Path]::IsPathRooted($uploads)) { $uploads = Join-Path $AppRoot $uploads }
Invoke-Icacls @($AppRoot, '/grant', "${LocalService}:(OI)(CI)RX", '/Q')
foreach ($folder in @($uploads, (Join-Path $AppRoot '.next\cache'), (Join-Path $AppRoot 'logs'))) {
    New-Item -ItemType Directory -Force $folder | Out-Null
    Invoke-Icacls @($folder, '/grant', "${LocalService}:(OI)(CI)M", '/Q')
}
# Passwords: administrators, the system and the site only.
Invoke-Icacls @((Join-Path $AppRoot '.env.local'), '/inheritance:r', '/grant:r', '*S-1-5-32-544:F', '*S-1-5-18:F', "${LocalService}:R", '/Q')

$action = New-ScheduledTaskAction -Execute 'powershell.exe' -WorkingDirectory $AppRoot -Argument "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$PSScriptRoot\start.ps1`" -Port $Port"
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew -RestartCount 10 -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
$account = New-ScheduledTaskPrincipal -UserId 'S-1-5-19' -LogonType ServiceAccount
Register-ScheduledTask -TaskName $TaskName -Description 'Mobile shop website' -Action $action -Trigger (New-ScheduledTaskTrigger -AtStartup) -Settings $settings -Principal $account -Force | Out-Null
Stop-ScheduledTask $TaskName
Start-ScheduledTask $TaskName
if (Wait-Healthy $Port) { Write-Host "Running on http://127.0.0.1:$Port and set to start with Windows." }
else { throw "The task is registered but the site is not answering. Read the newest file in $AppRoot\logs." }
