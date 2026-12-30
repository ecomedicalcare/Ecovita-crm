# Guía del corte del 30-dic-2026 (base nueva `ecognia`)

Carlos decidió (28-dic, tarjeta «Base nueva 'ecognia'») que el corte se hace sobre una **copia**: la base de prueba
`db_ab9605_ecotest` se copia a la base nueva `db_ab9605_ecognia`, el vaciado de lim-2 se corre **solo en la copia** y al
final el `.env.production` pasa a la copia. `ecotest` queda intacta como respaldo para volver atrás.

**Nada de esto se corre sin la confirmación escrita de Carlos en el chat ese día** (CLAUDE.md, plan-ecognia-limpio §lim-2).

Ensayado el 28-dic con datos ficticios (`bash tools/limpiar/ensayo-corte.sh`): copia idéntica tabla por tabla, el vaciado
se negó a correr sobre `…_ecotest`, la copia quedó con sus 25 pacientes y seguros, 147 tablas en 0 y la original intacta.

En Windows, la misma guía con PowerShell está en `docs/guia-corte-30dic-windows.md`.

## Antes del día (29-dic)

1. **Cliente de PostgreSQL 18 en la Mac** (la base es PostgreSQL 18 y `pg_dump` no puede ser más viejo que el servidor):
   ```
   brew install postgresql@18
   echo 'export PATH="/opt/homebrew/opt/postgresql@18/bin:$PATH"' >> ~/.zshrc && source ~/.zshrc
   pg_dump --version        # tiene que decir 18.x
   ```
2. **El repositorio al día** en la Mac, con sus dependencias: `git pull` en la carpeta de Ecovita-crm y luego `npm ci`.
3. **Una carpeta para el respaldo fuera del repositorio**: `mkdir -p ~/Respaldos`. El respaldo tiene datos de pacientes:
   nunca va al repositorio, ni al chat, ni a un correo.
4. Tener a mano las claves de los dos usuarios de la base (`ab9605_ecotest` y `ab9605_ecognia`). No se pegan en el chat.
5. Avisar al personal la hora del corte (30 a 60 minutos sin usar Ecognia).

## El día del corte, en este orden

Todos los comandos van en la Terminal de la Mac, dentro de la carpeta de Ecovita-crm. Las claves se escriben con
`read -s` para que no queden en el historial.

### 1. Poner el sitio en pausa

Por FTP, sube a la carpeta `Eco-crm` un archivo llamado `app_offline.htm` con una línea como
`Ecognia está en mantenimiento. Vuelve en unos minutos.` Mientras ese archivo exista, el servidor muestra ese aviso y
nadie escribe en la base. Así la copia no pierde nada de lo que se haga a última hora.

### 2. Respaldo completo de `ecotest`

```
export PGHOST=pg1001.site4now.net PGPORT=6432
export PGUSER=ab9605_ecotest PGDATABASE=db_ab9605_ecotest
read -s -p "Clave de ecotest: " PGPASSWORD; export PGPASSWORD; echo
pg_dump -Fc -f ~/Respaldos/ecotest-30dic.dump
ls -lh ~/Respaldos/ecotest-30dic.dump          # no puede pesar 0
```

Si `pg_dump` falla por el puerto 6432 (el intermediario PgBouncer), se le pide a SmarterASP el puerto directo o un
respaldo desde su panel, y se sigue con ese archivo.

### 3. Copiar el respaldo a la base nueva

```
export PGUSER=ab9605_ecognia PGDATABASE=db_ab9605_ecognia
read -s -p "Clave de ecognia: " PGPASSWORD; export PGPASSWORD; echo
psql -tAc "SELECT current_database(), count(*) FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog','information_schema')"
#   → tiene que decir: db_ab9605_ecognia|0   (base nueva y vacía)
pg_restore --no-owner --no-acl --no-comments --exit-on-error -d db_ab9605_ecognia ~/Respaldos/ecotest-30dic.dump
```

`--no-owner --no-acl` hace que todo quede a nombre de `ab9605_ecognia`. Si falla al crear las extensiones `pg_trgm` o
`unaccent`, se le pide a SmarterASP que las active en `db_ab9605_ecognia` y que la vuelva a dejar vacía; luego se repite
este paso.

### 4. Comprobar que la copia es igual

```
psql -tAc "SELECT count(*) FROM clinico.pacientes"                  # pacientes en la copia
PGUSER=ab9605_ecotest PGDATABASE=db_ab9605_ecotest psql -W -tAc "SELECT count(*) FROM clinico.pacientes"   # en ecotest
```

Los dos números tienen que ser iguales (el segundo pide la clave de ecotest).

### 5. Ver el plan del vaciado (no cambia nada)

```
node tools/limpiar-datos.mjs
```

**La primera línea tiene que decir `Base: db_ab9605_ecognia`.** Si dice `…_ecotest`, para: las variables apuntan a la
base equivocada (y el vaciado se va a negar a correr ahí). Revisa la lista de lo que se borra y lo que se queda.

### 6. Vaciar la copia

```
ARCHIVOS_DIR=/tmp/sin-archivos node tools/limpiar-datos.mjs --ejecutar --respaldo ~/Respaldos/ecotest-30dic.dump --confirmo "VACIAR db_ab9605_ecognia"
```

El script exige el respaldo de menos de 24 horas y la frase exacta con el nombre de la base, y se niega a correr sobre
cualquier base que termine en `_ecotest`. Todo va en una sola transacción: si algo falla, no cambia nada.
`ARCHIVOS_DIR=/tmp/sin-archivos` evita que toque archivos de la Mac. Los del servidor van en el paso 8.

### 7. Comprobar el vaciado (solo lee)

```
node tools/limpiar/comprobar-corte.mjs
```

Tiene que terminar con `✓ La copia está lista`. Si muestra `✗`, **no** cambies el `.env`: Ecognia sigue en `ecotest` y
no se perdió nada.

### 8. Apartar los archivos clínicos del servidor (sin borrarlos)

Por FTP, en la carpeta privada de archivos de Ecognia (la de `ARCHIVOS_DIR` del `.env.production`, o
`archivos-privados` dentro de `Eco-crm` si está vacía), crea la carpeta `_respaldo-corte-30dic` **al lado**, fuera de
`archivos-privados`, y **mueve** ahí estas subcarpetas si existen:
`pacientes, agenda, pacs, clinico, evaluaciones, documentos, finanzas, ventas, compras, contabilidad, gastos, inventario,
ocupacional, empresas, nomina-importaciones`. Las de usuarios, médicos, la clínica y los ítems se quedan donde están.

Se mueven en vez de borrarse para poder volver atrás. Se borran a la semana, si todo va bien y con el sí de Carlos.

### 9. Pasar Ecognia a la base nueva

En el `.env.production`, bloque de la base:
```
PGDATABASE=db_ab9605_ecognia
PGUSER=ab9605_ecognia
PGPASSWORD=…la clave de ecognia…
```
Sube el archivo, **recicla Ecognia** en el panel de SmarterASP (Recycle del application pool: subir el `.env` solo no la
reinicia), **borra `app_offline.htm`** y comprueba:
- `https://ecognia.ecomedicc.do/api/health` → `{"ok":true,"db":"ok"}`;
- entrar con tu usuario: los pacientes están; la agenda, la historia, PACS y las facturas, vacíos;
- crear una cita de prueba y borrarla.

### 10. Si algo sale mal: volver a `ecotest`

1. En el `.env.production`, vuelve a poner `PGDATABASE=db_ab9605_ecotest`, `PGUSER=ab9605_ecotest` y su clave; súbelo
   y recicla Ecognia.
2. Por FTP, devuelve las subcarpetas de `_respaldo-corte-30dic` a su lugar.
3. Ecognia queda como estaba antes del corte. Lo que se haya escrito en `ecognia` después del corte no pasa a `ecotest`.

`ecotest` no se toca durante al menos una semana después del corte.

## Después del corte

- Guardar `~/Respaldos/ecotest-30dic.dump` en un lugar seguro y cifrado (no en el repositorio).
- Actualizar «Dónde quedamos» en `docs/traspaso.md`.
- A la semana: borrar `_respaldo-corte-30dic` y decidir con Carlos qué se hace con `ecotest` (por ejemplo, dejarla como
  base de pruebas con datos ficticios).
