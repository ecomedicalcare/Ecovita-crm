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
  # pacs-d4: se vuelve a pedir si se pega otra cosa (un comando, espacios): solo una dirección http(s) sin espacios
  do { $url = (Read-Host 'Dirección de Ecognia, tal como sale en el navegador (por ejemplo https://ecognia.tuclinica.do)').Trim() }
  until ($url -match '^https?://[^\s/]+(/\S*)?$')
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
# pacs-d4 (piloto): con Docker Desktop + WSL la regla del puerto no basta; el firewall también pide permiso por programa
foreach ($r in @(@('Puente PACS Docker', "$env:ProgramFiles\Docker\Docker\resources\com.docker.backend.exe"), @('Puente PACS WSL', "$env:ProgramFiles\WSL\wslrelay.exe"))) {
  try { if ((Test-Path $r[1]) -and -not (Get-NetFirewallRule -DisplayName $r[0] -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -DisplayName $r[0] -Direction Inbound -Program $r[1] -Action Allow -Profile Private,Domain | Out-Null } } catch { } }
# La red Wi-Fi o cable de la clínica tiene que estar como «Privada» para que el ecógrafo llegue
Get-NetConnectionProfile | Where-Object NetworkCategory -eq 'Public' | ForEach-Object {
  Write-Host "La red «$($_.Name)» está como Pública: el ecógrafo no podrá entrar. Ponla como Privada:" -ForegroundColor Yellow
  Write-Host "  Set-NetConnectionProfile -InterfaceAlias '$($_.InterfaceAlias)' -NetworkCategory Private" }

docker compose pull orthanc
docker compose up -d --build
Start-Sleep -Seconds 10
docker compose ps
docker compose logs --tail 20 puente

# La IP de la red de la clínica es la de la tarjeta con puerta de enlace (no la virtual de WSL/Docker, 172.x)
$ip = (Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1).IPv4Address.IPAddress
Write-Host ''
Write-Host 'Puente instalado. En el ecógrafo (Configuración › Red › DICOM) agrega dos servidores:' -ForegroundColor Green
Write-Host "  Almacenamiento (Storage):     IP $ip · puerto $puerto · AE Title ECOGNIA"
Write-Host "  Lista de trabajo (Worklist):  IP $ip · puerto $puerto · AE Title ECOGNIA"
Write-Host 'Y da de alta el AE Title del ecógrafo en Ecognia › Configuración › PACS.'
