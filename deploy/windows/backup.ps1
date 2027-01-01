<#
Saves the database and the uploaded pictures in a new dated folder.
  .\deploy\windows\backup.ps1 -Folder D:\Backups\shop
  .\deploy\windows\backup.ps1 -Folder D:\Backups\shop -DailyAt 02:00     run it every day (administrator)
Dated folders older than -KeepDays are removed after a successful backup.
#>
param([Parameter(Mandatory)][string]$Folder, [int]$KeepDays = 30, [string]$DailyAt)
. "$PSScriptRoot\common.ps1"
$node = Get-Node
New-Item -ItemType Directory -Force $Folder | Out-Null
$Folder = (Resolve-Path $Folder).Path

if ($DailyAt) {
    Assert-Administrator
    # Backups hold customer details: administrators, the system and the backup task only.
    Invoke-Icacls @($Folder, '/inheritance:r', '/grant:r', '*S-1-5-32-544:(OI)(CI)F', '*S-1-5-18:(OI)(CI)F', "${LocalService}:(OI)(CI)M", '/Q')
    $action = New-ScheduledTaskAction -Execute 'powershell.exe' -WorkingDirectory $AppRoot -Argument "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Folder `"$Folder`" -KeepDays $KeepDays"
    $account = New-ScheduledTaskPrincipal -UserId 'S-1-5-19' -LogonType ServiceAccount
    Register-ScheduledTask -TaskName 'MobileShopBackup' -Description 'Mobile shop daily backup' -Action $action -Trigger (New-ScheduledTaskTrigger -Daily -At $DailyAt) -Settings (New-ScheduledTaskSettingsSet -StartWhenAvailable) -Principal $account -Force | Out-Null
    Write-Host "Daily backup registered for $DailyAt. Test it now with: Start-ScheduledTask MobileShopBackup"
    exit 0
}

$target = Join-Path $Folder (Get-Date -Format 'yyyy-MM-dd_HHmmss')
New-Item -ItemType Directory $target | Out-Null
Push-Location $AppRoot
try {
    & $node 'node_modules\tsx\dist\cli.mjs' 'scripts\backup.ts' 'backup' (Join-Path $target 'database.json')
    if ($LASTEXITCODE -ne 0) { Remove-Item $target -Recurse; throw 'The database backup failed. Nothing was removed.' }
    $uploads = Get-Setting 'UPLOAD_DIR' '.data/uploads'
    if (Test-Path $uploads) { Compress-Archive -Path $uploads -DestinationPath (Join-Path $target 'uploads.zip') }
} finally { Pop-Location }

Get-ChildItem $Folder -Directory | Where-Object { $_.Name -match '^\d{4}-\d{2}-\d{2}_\d{6}$' -and $_.LastWriteTime -lt (Get-Date).AddDays(-$KeepDays) } | Remove-Item -Recurse
Write-Host "Saved in $target"
