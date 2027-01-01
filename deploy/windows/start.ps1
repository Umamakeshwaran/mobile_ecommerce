<#
Runs the site and starts it again if it stops. The startup task uses this script.
The site listens on this computer only; visitors reach it through IIS.
  .\deploy\windows\start.ps1 [-Port 3000]
#>
param([int]$Port = 3000)
. "$PSScriptRoot\common.ps1"
Set-Location $AppRoot
$node = Get-Node
if (-not (Test-Path '.next\BUILD_ID')) { throw 'There is no production build yet. Run install.ps1 or update.ps1 first.' }

$logs = Join-Path $AppRoot 'logs'
New-Item -ItemType Directory -Force $logs | Out-Null
Get-ChildItem $logs -Filter 'app-*.log' | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-30) } | Remove-Item
$env:NODE_ENV = 'production'

while ($true) {
    $log = Join-Path $logs ('app-{0:yyyy-MM-dd}.log' -f (Get-Date))
    Add-Content $log ('{0:s} starting on port {1}' -f (Get-Date), $Port)
    # Paths go in as variables because PowerShell 5.1 breaks quoted paths such as C:\Program Files.
    $env:SHOP_NODE = $node; $env:SHOP_LOG = $log
    & cmd.exe /d /s /c "call `"%SHOP_NODE%`" node_modules\next\dist\bin\next start -H 127.0.0.1 -p $Port >> `"%SHOP_LOG%`" 2>&1"
    Write-Warning "The site stopped. See $log"
    Add-Content $log ('{0:s} stopped with code {1}; starting again in 5 seconds' -f (Get-Date), $LASTEXITCODE)
    Start-Sleep 5
}
