# pacs-d2 · instala el puente PACS en el mini PC de Windows (docs/plan-pacs-equipos.md, tools/puente-pacs/LEEME.md).
# Necesita Docker Desktop instalado y encendido. Ejecutar en PowerShell dentro de esta carpeta:
#   powershell -ExecutionPolicy Bypass -File .\instalar.ps1
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Write-Host 'Falta Docker Desktop: instálalo desde docker.com, ábrelo y vuelve a ejecutar este archivo.' -ForegroundColor Red; exit 1
}
docker info *> $null
if ($LASTEXITCODE -ne 0) { Write-Host 'Docker Desktop no está encendido: ábrelo y espera a que diga «Running».' -ForegroundColor Red; exit 1 }

if (-not (Test-Path .env)) {
  $url = Read-Host 'Dirección de Ecognia (por ejemplo https://ecognia.tuclinica.do)'
  $codigo = Read-Host 'Código de vinculación (Ecognia › Configuración › PACS › Vincular con código)'
  $bytes = New-Object byte[] 24; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $orthanc = [Convert]::ToBase64String($bytes) -replace '[^A-Za-z0-9]', ''
  @("ECOGNIA_URL=$($url.TrimEnd('/'))", "PUENTE_CODIGO=$codigo", 'ORTHANC_USUARIO=ecognia', "ORTHANC_CLAVE=$orthanc") | Set-Content -Encoding ascii .env
  Write-Host "Clave de la web de Orthanc (guárdala): $orthanc" -ForegroundColor Yellow
}

# Los equipos de la red local llegan al puerto DICOM 4242 (pide permisos de administrador una sola vez)
try { if (-not (Get-NetFirewallRule -DisplayName 'Puente PACS DICOM' -ErrorAction SilentlyContinue)) {
  New-NetFirewallRule -DisplayName 'Puente PACS DICOM' -Direction Inbound -Protocol TCP -LocalPort 4242 -Profile Private,Domain -Action Allow | Out-Null } }
catch { Write-Host 'No se pudo abrir el puerto 4242 en el firewall: ejecuta PowerShell como administrador.' -ForegroundColor Yellow }

docker compose pull orthanc
docker compose up -d --build
Start-Sleep -Seconds 10
docker compose ps
docker compose logs --tail 20 puente

$ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.PrefixOrigin -ne 'WellKnown' } | Select-Object -First 1).IPAddress
Write-Host ''
Write-Host 'Puente instalado. En el ecógrafo (Configuración › Red › DICOM) agrega dos servidores:' -ForegroundColor Green
Write-Host "  Almacenamiento (Storage):     IP $ip · puerto 4242 · AE Title ECOGNIA"
Write-Host "  Lista de trabajo (Worklist):  IP $ip · puerto 4242 · AE Title ECOGNIA"
Write-Host 'Y da de alta el AE Title del ecógrafo en Ecognia › Configuración › PACS.'
