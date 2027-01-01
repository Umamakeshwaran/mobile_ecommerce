<#
Creates the IIS site that passes visitors to the shop. Run as administrator.
  .\deploy\windows\setup-iis.ps1 -Domain shop.example.com
  .\deploy\windows\setup-iis.ps1 -Domain shop.example.com -RequireHttps     after the certificate is installed
#>
param([Parameter(Mandatory)][string]$Domain, [int]$Port = 3000, [string]$SiteName = 'MobileShop', [string]$SiteFolder = 'C:\inetpub\mobile-shop', [switch]$RequireHttps)
. "$PSScriptRoot\common.ps1"
Assert-Administrator
if ($PSVersionTable.PSEdition -eq 'Core') { throw 'Use Windows PowerShell (powershell.exe) for this script.' }

if (-not (Get-WindowsFeature Web-Server).Installed) { Install-WindowsFeature Web-Server -IncludeManagementTools | Out-Null }
Import-Module WebAdministration
if (-not (Get-WebGlobalModule -Name 'RewriteModule')) { throw 'Install the IIS URL Rewrite module first: https://www.iis.net/downloads/microsoft/url-rewrite' }
if (-not (Get-WebGlobalModule -Name 'ApplicationRequestRouting')) { throw 'Install IIS Application Request Routing first: https://www.iis.net/downloads/microsoft/application-request-routing' }

$server = 'MACHINE/WEBROOT/APPHOST'
Set-WebConfigurationProperty -PSPath $server -Filter 'system.webServer/proxy' -Name 'enabled' -Value $true
$allowed = @((Get-WebConfiguration -PSPath $server -Filter 'system.webServer/rewrite/allowedServerVariables/add') | ForEach-Object { $_.name })
foreach ($name in 'HTTP_X_FORWARDED_HOST', 'HTTP_X_FORWARDED_PROTO') {
    if ($allowed -notcontains $name) { Add-WebConfigurationProperty -PSPath $server -Filter 'system.webServer/rewrite/allowedServerVariables' -Name '.' -Value @{ name = $name } }
}

New-Item -ItemType Directory -Force $SiteFolder | Out-Null
$xml = New-Object Xml.XmlDocument
$xml.PreserveWhitespace = $true
$xml.Load("$PSScriptRoot\web.config")
foreach ($action in $xml.SelectNodes('//action[@type="Rewrite"]')) { $action.SetAttribute('url', "http://127.0.0.1:$Port/{R:0}") }
if ($RequireHttps) { $xml.SelectSingleNode('//rule[@name="MobileShop HTTPS"]').SetAttribute('enabled', 'true') }
$xml.Save((Join-Path $SiteFolder 'web.config'))

if (-not (Test-Path "IIS:\AppPools\$SiteName")) { New-WebAppPool $SiteName | Out-Null }
Set-ItemProperty "IIS:\AppPools\$SiteName" managedRuntimeVersion ''
if (-not (Test-Path "IIS:\Sites\$SiteName")) { New-Website -Name $SiteName -PhysicalPath $SiteFolder -ApplicationPool $SiteName -HostHeader $Domain -Port 80 | Out-Null }
elseif (-not (Get-WebBinding -Name $SiteName -Protocol http -HostHeader $Domain)) { New-WebBinding -Name $SiteName -Protocol http -Port 80 -HostHeader $Domain }
Start-Website $SiteName
Write-Host "IIS now passes http://$Domain to port $Port."
if (-not (Get-WebBinding -Name $SiteName -Protocol https)) { Write-Host 'Next: install an HTTPS certificate, then run this script again with -RequireHttps.' }
