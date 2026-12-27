# Restaurar un respaldo de Ecognia (res-1)

Un respaldo es un archivo `ecognia-AAAAMMDD-HHMMSS-N.eco` que se baja de **Base de datos › Respaldos** (solo superadmin).
Va cifrado: sin la **clave de recuperación** no se abre, ni desde el servidor. **Restaurar no tiene botón a propósito**: la
herramienta solo escribe en una base **vacía** y se niega si ya tiene tablas, así que nunca pisa la base real.

## Qué hace falta
- El archivo `.eco` y la clave de recuperación con la que se hizo (la pantalla muestra las 8 letras de cada clave).
- El código de Ecognia de esa fecha o posterior (`npm ci`).
- Una base PostgreSQL 16 o más, vacía, con permiso para crear las extensiones `unaccent` y `pg_trgm`.

## Pasos
1. **Comprobar el archivo**, sin tocar ninguna base. Pide la clave y dice de cuándo es y cuántas filas trae:
   `node tools/restaurar-respaldo.mjs ecognia-….eco`
2. **Restaurar en la base vacía:**
   `PGHOST=… PGPORT=… PGUSER=… PGPASSWORD=… PGDATABASE=base_vacia node tools/restaurar-respaldo.mjs ecognia-….eco --restaurar`
   (con `PGSSL=1` si el servidor pide SSL). Va en una sola transacción: compara la cantidad de filas de cada tabla y
   revisa todas las relaciones; si algo no cuadra, la base queda vacía como estaba.
3. **Apuntar Ecognia a esa base** (`PGDATABASE` en `.env.production`) solo con la confirmación escrita de Carlos.
4. Volver a importar el **padrón de RNC** de la DGII (Finanzas): es público y pesa mucho, por eso va sin filas.

## Lo que el respaldo NO trae
- **Las imágenes, los PDF, las fotos y las firmas subidas** (carpeta privada de archivos). Se copian aparte hasta que
  exista la copia a OneDrive (res-2).
- **El `.env.production`.** El certificado del e-CF y las claves guardadas en la base van cifrados con `ECF_CLAVE_CIFRADO`
  (o `JWT_REFRESH_SECRET`): sin ese mismo valor, hay que volver a cargarlos. Desde `seg-claves` también van así las claves de Configuraciones (IA,
  correo, SMS, WhatsApp y JCE). Guardar una copia junto a la clave.
