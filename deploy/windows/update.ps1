<#
Installs a new version after the files have been replaced (for example with git pull).
Backs up first, then updates packages and tables and rebuilds. The site is offline meanwhile.
  .\deploy\windows\update.ps1 -BackupFolder D:\Backups\shop
#>
param([Parameter(Mandatory)][string]$BackupFolder, [int]$Port = 3000, [string]$TaskName = 'MobileShop')
. "$PSScriptRoot\common.ps1"
Assert-Administrator
$null = Get-Node
& "$PSScriptRoot\backup.ps1" -Folder $BackupFolder
$task = Get-ScheduledTask $TaskName -ErrorAction SilentlyContinue
if ($task) { Stop-ScheduledTask $TaskName; Start-Sleep 3 }
Invoke-Npm @('ci', '--include=dev', '--no-audit', '--no-fund')
Invoke-Npm @('run', '--silent', 'db:migrate')
Invoke-Npm @('run', 'build')
if ($task) {
    Start-ScheduledTask $TaskName
    if (-not (Wait-Healthy $Port)) { throw "The site is not answering. Read the newest file in $AppRoot\logs." }
}
Write-Host 'Updated.'
