# Corte del 30-dic en Windows (PowerShell)

Esta es la versión para Windows de la guía del corte (`docs/guia-corte-30dic.md`). Los pasos y el orden son los mismos.
Cambian solo la instalación y la forma de escribir los comandos.

**Nada se corre sin que Carlos lo confirme por escrito en el chat ese día.** Hora sugerida: 7:00 p. m., con la clínica
ya cerrada. Son 30 a 60 minutos sin usar Ecognia.

## Antes de empezar (se puede hacer desde temprano)

### A. Herramientas de PostgreSQL 18
1. Descarga el instalador de PostgreSQL 18 para Windows desde postgresql.org › Download › Windows (el de EDB).
2. En el paso **Select Components**, deja marcado solo **Command Line Tools**. Desmarca el servidor, pgAdmin y Stack
   Builder: no hacen falta.
3. Abre **PowerShell** y comprueba:
   ```powershell
   $env:Path += ";C:\Program Files\PostgreSQL\18\bin"
   pg_dump --version      # tiene que decir 18.x
   ```
   La línea de `$env:Path` se repite cada vez que abras una PowerShell nueva.

### B. Node y el repositorio
```powershell
node --version           # 20 o más nuevo. Si no está: winget install OpenJS.NodeJS.LTS
git --version            # si no está: winget install Git.Git
cd $HOME\Documents
git clone https://github.com/ecomedicalcare/Ecovita-crm.git    # solo la primera vez
cd Ecovita-crm
git pull
npm ci
```

### C. Carpeta de respaldos, fuera del repositorio
```powershell
New-Item -ItemType Directory -Force "$HOME\Respaldos" | Out-Null
```
El respaldo tiene datos de pacientes: nunca va al repositorio, ni al chat, ni a un correo.

### D. Para escribir las claves sin que se vean
Pega esto una vez en la PowerShell del corte. Crea el comando `Clave`, que pide la clave sin mostrarla:
```powershell
function Clave($quien) {
  $s = Read-Host "Clave de $quien" -AsSecureString
  $env:PGPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
}
```
Ten a mano las claves de `ab9605_ecotest` y `ab9605_ecognia`. No se pegan en el chat.

## El día del corte, en este orden

Todo va en la **misma** ventana de PowerShell, dentro de la carpeta `Ecovita-crm`, con el PATH del paso A y la
función del paso D ya pegados.

### 1. Poner el sitio en pausa
Por FTP, sube a la carpeta `Eco-crm` un archivo `app_offline.htm` con una línea como
`Ecognia está en mantenimiento. Vuelve en unos minutos.` Mientras exista, nadie escribe en la base.

### 2. Respaldo completo de ecotest
```powershell
$env:PGHOST = "pg1001.site4now.net"; $env:PGPORT = "6432"
$env:PGUSER = "ab9605_ecotest"; $env:PGDATABASE = "db_ab9605_ecotest"
Clave ecotest
pg_dump -Fc -f "$HOME\Respaldos\ecotest-30dic.dump"
Get-Item "$HOME\Respaldos\ecotest-30dic.dump" | Select-Object Length   # no puede ser 0
```
Si `pg_dump` falla por el puerto 6432, se le pide a SmarterASP el puerto directo o un respaldo desde su panel.

### 3. Copiar el respaldo a la base nueva
```powershell
$env:PGUSER = "ab9605_ecognia"; $env:PGDATABASE = "db_ab9605_ecognia"
Clave ecognia
psql -tAc "SELECT current_database(), count(*) FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog','information_schema')"
#   → tiene que decir: db_ab9605_ecognia|0   (base nueva y vacía)
pg_restore --no-owner --no-acl --no-comments --exit-on-error -d db_ab9605_ecognia "$HOME\Respaldos\ecotest-30dic.dump"
```
Si falla al crear las extensiones `pg_trgm` o `unaccent`, se le pide a SmarterASP que las active en
`db_ab9605_ecognia` y la vuelva a dejar vacía, y se repite este paso.

### 4. Comprobar que la copia es igual
```powershell
psql -tAc "SELECT count(*) FROM clinico.pacientes"                                   # en la copia
psql -W -U ab9605_ecotest -d db_ab9605_ecotest -tAc "SELECT count(*) FROM clinico.pacientes"   # en ecotest (pide su clave)
```
Los dos números tienen que ser iguales.

### 5. Ver el plan del vaciado (no cambia nada)
```powershell
node tools/limpiar-datos.mjs
```
**La primera línea tiene que decir `Base: db_ab9605_ecognia`.** Si dice `…_ecotest`, para: apunta a la base equivocada.

### 6. Vaciar la copia
```powershell
$env:ARCHIVOS_DIR = "$env:TEMP\sin-archivos"
node tools/limpiar-datos.mjs --ejecutar --respaldo "$HOME\Respaldos\ecotest-30dic.dump" --confirmo "VACIAR db_ab9605_ecognia"
```
Exige el respaldo de menos de 24 horas y la frase exacta, y no corre sobre una base `_ecotest`. Todo va en una sola
transacción: si algo falla, no cambia nada. `ARCHIVOS_DIR` evita que toque archivos de esta computadora.

### 7. Comprobar el vaciado (solo lee)
```powershell
node tools/limpiar/comprobar-corte.mjs
```
Tiene que terminar con `✓ La copia está lista`. Si sale `✗`, **no** cambies el `.env`: Ecognia sigue en ecotest.

### 8. Apartar los archivos clínicos del servidor (sin borrarlos)
Con FileZilla, en la carpeta de archivos privados de Ecognia (`archivos-privados` dentro de `Eco-crm`, si
`ARCHIVOS_DIR` del `.env.production` está vacío), crea `_respaldo-corte-30dic` **al lado**, fuera de
`archivos-privados`, y **mueve** ahí estas subcarpetas si existen:
`pacientes, agenda, pacs, clinico, evaluaciones, documentos, finanzas, ventas, compras, contabilidad, gastos,
inventario, ocupacional, empresas, nomina-importaciones`. Las de usuarios, médicos, la clínica y los ítems se quedan.

### 9. Pasar Ecognia a la base nueva
En el `.env.production`, bloque de la base:
```
PGDATABASE=db_ab9605_ecognia
PGUSER=ab9605_ecognia
PGPASSWORD=…la clave de ecognia…
```
1. Súbelo por FTP.
2. **Recicla Ecognia** en el panel de SmarterASP (Recycle del application pool). Subir el `.env` solo no lo reinicia.
3. Borra `app_offline.htm`.
4. Comprueba:
   - `https://ecognia.ecomedicc.do/api/health` → `{"ok":true,"db":"ok"}`;
   - entra con tu usuario: los pacientes están; la agenda, la historia, PACS y las facturas, vacíos;
   - crea una cita de prueba y bórrala.

### 10. Si algo sale mal: volver a ecotest
1. En el `.env.production` vuelve a poner `PGDATABASE=db_ab9605_ecotest`, `PGUSER=ab9605_ecotest` y su clave. Súbelo
   y recicla Ecognia.
2. Por FTP, devuelve las subcarpetas de `_respaldo-corte-30dic` a su lugar.
3. Ecognia queda como antes del corte. Lo escrito en ecognia después del corte no pasa a ecotest.

ecotest no se toca durante al menos una semana.

## Al terminar
- Cierra la PowerShell: así se borra la clave de la memoria.
- Guarda `ecotest-30dic.dump` en un lugar seguro y cifrado (por ejemplo, un disco externo con BitLocker).
