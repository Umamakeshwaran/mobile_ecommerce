<#
Replaces the current database with a backup, and puts its uploaded pictures back.
  .\deploy\windows\restore.ps1 -From D:\Backups\shop\2027-01-01_020000
#>
param([Parameter(Mandatory)][string]$From, [switch]$Force)
. "$PSScriptRoot\common.ps1"
$node = Get-Node
$sql = Join-Path $From 'database.sql'
if (-not (Test-Path $sql)) { throw "$sql was not found." }
if (-not $Force -and (Read-Host "This replaces all current shop data with $From. Type RESTORE to continue") -cne 'RESTORE') { Write-Host 'Nothing was changed.'; exit 1 }
$sql = (Resolve-Path $sql).Path
$zip = Join-Path (Resolve-Path $From).Path 'uploads.zip'
Push-Location $AppRoot
try {
    & $node 'node_modules\tsx\dist\cli.mjs' 'scripts\backup.ts' 'restore' $sql '--yes'
    if ($LASTEXITCODE -ne 0) { throw 'The restore failed.' }
    if (Test-Path $zip) {
        $uploads = Get-Setting 'UPLOAD_DIR' '.data/uploads'
        if (-not [IO.Path]::IsPathRooted($uploads)) { $uploads = Join-Path $AppRoot $uploads }
        New-Item -ItemType Directory -Force (Split-Path $uploads) | Out-Null
        Expand-Archive $zip -DestinationPath (Split-Path $uploads) -Force
    }
} finally { Pop-Location }
Write-Host 'Restored. If this backup came from an older version, run: npm run db:migrate'
