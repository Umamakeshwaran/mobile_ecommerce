<#
First installation: packages, tables, admin account and production build.
  .\deploy\windows\install.ps1                              empty shop
  .\deploy\windows\install.ps1 -Demo                        with the demo phones and orders
  .\deploy\windows\install.ps1 -ImportFrom D:\old\.data\pg  with the data of the earlier version
#>
param([switch]$Demo, [string]$ImportFrom)
. "$PSScriptRoot\common.ps1"
if ($Demo -and $ImportFrom) { throw 'Use either -Demo or -ImportFrom.' }
$null = Get-Node

$envFile = Join-Path $AppRoot '.env.local'
if (-not (Test-Path $envFile)) { Copy-Item (Join-Path $AppRoot '.env.example') $envFile }
if (-not (Get-Setting 'DATABASE_URL') -and -not $env:DATABASE_URL) {
    Write-Host "Add the SQL Server connection string as DATABASE_URL in $envFile, then run this script again."
    exit 1
}

Invoke-Npm @('ci', '--include=dev', '--no-audit', '--no-fund')
Invoke-Npm @('run', '--silent', 'db:check')
if ($ImportFrom) { Invoke-Npm @('run', '--silent', 'db:import', '--', (Resolve-Path $ImportFrom).Path) }
if ($Demo) { Invoke-Npm @('run', '--silent', 'setup') } else { Invoke-Npm @('run', '--silent', 'setup', '--', '--no-demo') }
Invoke-Npm @('run', 'build')
Write-Host 'Installed. Next: register-startup.ps1, then setup-iis.ps1.'
