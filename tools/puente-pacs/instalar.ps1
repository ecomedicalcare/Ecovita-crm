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
  # pacs-d4: si otro PACS de la clínica ya escucha en 4242 en esta PC (por ejemplo Kontab), el puente usa 4243
  $p = 4242; while (Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue) { $p++ }
  @("ECOGNIA_URL=$($url.TrimEnd('/'))", "PUENTE_CODIGO=$codigo", "PUERTO_DICOM=$p", 'ORTHANC_USUARIO=ecognia', "ORTHANC_CLAVE=$orthanc") | Set-Content -Encoding ascii .env
  Write-Host "Clave de la web de Orthanc (guárdala): $orthanc" -ForegroundColor Yellow
}

$puerto = ((Get-Content .env | Where-Object { $_ -like 'PUERTO_DICOM=*' }) -replace 'PUERTO_DICOM=', ''); if (-not $puerto) { $puerto = '4242' }
# Los equipos de la red local llegan al puerto DICOM (pide permisos de administrador una sola vez)
try { if (-not (Get-NetFirewallRule -DisplayName "Puente PACS DICOM $puerto" -ErrorAction SilentlyContinue)) {
  New-NetFirewallRule -DisplayName "Puente PACS DICOM $puerto" -Direction Inbound -Protocol TCP -LocalPort $puerto -Profile Private,Domain -Action Allow | Out-Null } }
catch { Write-Host "No se pudo abrir el puerto $puerto en el firewall: ejecuta PowerShell como administrador." -ForegroundColor Yellow }

docker compose pull orthanc
docker compose up -d --build
Start-Sleep -Seconds 10
docker compose ps
docker compose logs --tail 20 puente

$ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.PrefixOrigin -ne 'WellKnown' } | Select-Object -First 1).IPAddress
Write-Host ''
Write-Host 'Puente instalado. En el ecógrafo (Configuración › Red › DICOM) agrega dos servidores:' -ForegroundColor Green
Write-Host "  Almacenamiento (Storage):     IP $ip · puerto $puerto · AE Title ECOGNIA"
Write-Host "  Lista de trabajo (Worklist):  IP $ip · puerto $puerto · AE Title ECOGNIA"
Write-Host 'Y da de alta el AE Title del ecógrafo en Ecognia › Configuración › PACS.'
