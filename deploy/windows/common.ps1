# Shared helpers. Works with Windows PowerShell 5.1, which is included in Windows Server.
$ErrorActionPreference = 'Stop'
$AppRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$LocalService = '*S-1-5-19'   # LOCAL SERVICE: a built-in account with few rights

function Assert-Administrator {
    $me = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    if (-not $me.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Open PowerShell with "Run as administrator" and try again.' }
}

function Get-Node {
    $node = Get-Command node.exe -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $node) { throw 'Node.js was not found. Install the 64-bit LTS version for all users, then open a new PowerShell window.' }
    $version = [version]((& $node.Source --version).TrimStart('v'))
    if ($version -lt [version]'20.9.0') { throw "Node.js $version is too old. Install version 22 LTS or newer." }
    return $node.Source
}

# Reads one value from .env.local without printing it.
function Get-Setting([string]$Name, [string]$Default = '') {
    $file = Join-Path $AppRoot '.env.local'
    if (Test-Path $file) {
        foreach ($line in [IO.File]::ReadAllLines($file)) {
            if ($line -match "^\s*$Name\s*=\s*(.*?)\s*$") { $value = $Matches[1].Trim('"', "'"); if ($value) { return $value } }
        }
    }
    return $Default
}

function Invoke-Npm([string[]]$Arguments) {
    Push-Location $AppRoot
    try { & npm.cmd @Arguments; if ($LASTEXITCODE -ne 0) { throw "Stopped at: npm $($Arguments -join ' ')" } } finally { Pop-Location }
}

function Invoke-Icacls([string[]]$Arguments) {
    & icacls.exe @Arguments | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Could not set permissions on $($Arguments[0])" }
}

# Waits until the site and its database both answer.
function Wait-Healthy([int]$Port, [int]$Seconds = 60) {
    for ($i = 0; $i -lt $Seconds; $i++) {
        try { if ((Invoke-WebRequest "http://127.0.0.1:$Port/api/health" -UseBasicParsing -TimeoutSec 5).StatusCode -eq 200) { return $true } } catch { }
        Start-Sleep 1
    }
    return $false
}
