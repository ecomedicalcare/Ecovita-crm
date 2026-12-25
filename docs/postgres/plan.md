# Plan · Base de datos PostgreSQL de Ecognia

> Decisión de Carlos (13-11-2026): **migrar toda la base a PostgreSQL, ordenada**, y desvincular Ecognia del CRM PHP.
> **Camino A:** el CRM PHP sigue siendo el sistema de trabajo diario; Ecognia se construye y se prueba sobre
> `db_ab9605_ecotest` con copias repetibles del MySQL; el **corte** se hace al final (última copia, PHP en solo lectura,
> Ecognia pasa a `db_ab9605_ecognia`).

## Servidor
- PostgreSQL 18 en `pg1001.site4now.net:6432` (**PgBouncer**): nada de sentencias preparadas con nombre ni estado de
  sesión (`LISTEN/NOTIFY`, `SET` de sesión, advisory locks); cada consulta con el esquema escrito (`clinico.pacientes`).
- UTF8, colación en-US. Extensiones `unaccent` y `pg_trgm` ✅ instaladas en `ecotest`.
- Zona del servidor `America/Los_Angeles` y **no somos dueños de la base** (`ALTER DATABASE` falla). Por eso: todas las
  fechas en `timestamptz` (guardan el instante exacto) y la zona de negocio `America/Santo_Domingo` se aplica en el
  código (`AT TIME ZONE` en reportes y agrupaciones por día). Se intentará `ALTER ROLE CURRENT_USER SET timezone`.
- Credenciales solo en `.env.production` del servidor (`PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`).

## Reglas del esquema
1. **Esquemas por área**: `seguridad`, `sistema`, `clinico`, `ocupacional`, `agenda`, `documentos`, `pacs`, `finanzas`,
   `contabilidad`, `inventario`. Nombres en español, `snake_case`, plurales para tablas.
2. Cada tabla: `id bigint generated always as identity`, **`legacy_id`** (id en MySQL, único por tabla) para que la
   copia sea repetible, `creado_en`/`actualizado_en` `timestamptz`, `creado_por`/`actualizado_por`.
3. **Borrado lógico**: `deleted_at`, `deleted_by`, `motivo_borrado`. Las 11 tablas `papelera_*` se funden en su tabla.
4. **Auditoría única**: `sistema.auditoria` (quién, módulo, acción, referencia, `antes`/`despues` en `jsonb`, ip).
5. Llaves foráneas reales (en MySQL hay 98; faltan muchas). Los huérfanos se reportan, no se inventan.
6. Catálogos fijos como tablas o `check`; montos en `numeric(14,2)`; booleanos reales; `0000-00-00` → `null`.
7. Búsquedas con `unaccent` + índices `gin_trgm_ops` (nombre, cédula, expediente).

## Fases
| Fase | Entrega |
|---|---|
| **pg-0** ✅ | Inventario y mapa ([inventario.md](inventario.md)), este plan |
| **pg-1a** ✅ | Migraciones 001–005 (esquemas, auditoría, seguridad, configuración, empresas, especialidades, médicos y horarios, pacientes) + motor de copia + pantalla **/migracion** (superadmin) |
| **pg-1b** ✅ | Migraciones 006–012 **generadas** (`tools/pg/generar.py` + `tools/pg/reglas.py`): contabilidad, finanzas, inventario, agenda, historia clínica, documentos médicos y PACS (93 tablas, 229 llaves foráneas en total), papeleras fusionadas, «Copiar todo» en dos pasadas |
| **pg-1** (detalle) | Migraciones `sql/pg/NNN-*.sql` por esquema + **ETL** idempotente (por `legacy_id`) con validación de conteos y huérfanos; se ejecuta **en el servidor** desde una pantalla «Migración» (solo superadmin) que lee el MySQL en solo lectura y escribe en `ecotest`; probado aquí con MariaDB + PostgreSQL locales y datos ficticios |
| **pg-2** ✅ | La API de Ecognia lee y escribe **solo** en PostgreSQL (acceso y sesiones, marco, preferencias, usuarios, perfil, pacientes con impresión, médicos); Sequelize fuera. Migración 013 (sesiones, nombres de sesión, enlaces de un solo uso). La copia conserva los **id del CRM**. El CRM PHP sigue en MySQL |
| **pg-3…** | Cada módulo nuevo se migra ya sobre PostgreSQL (Documentos médicos según `docs/plan-documentos-medicos.md`, Agenda, Historia clínica, PACS, Facturación…) |
| **Corte** | Última copia, CRM PHP en solo lectura, Ecognia pasa a `db_ab9605_ecognia` |

## Decisiones tomadas en el mapa (para revisar)
- `permisos` (140 columnas, una por permiso) → filas `usuario_permisos` + `rol_permisos`.
- Dos catálogos de medicamentos (`vademecum` y `medicamentos`) → uno; dos de feriados → uno; `activity_logs` +
  `logs_eliminados` + historiales → auditoría.
- `indicaciones_medicas` + `recetas_medicas` → `documentos.documentos_medicos` (números y QR históricos intactos).
- Se descartan `usuarios` (anterior a `admin_users`), `doctors` y `reviews` (web antigua; `reviews` está dañada) y
  `estadisticas_logs` (se calcula). Sesiones y tokens no se migran: en el corte todos vuelven a iniciar sesión.
- `evaluaciones_medicas` (173 columnas): por ahora se copia columna por columna; se reorganiza (datos fijos + `jsonb` por
  sección) al migrar el módulo de Evaluación, cuando se conozca cada sección del formulario.
- **pg-1b copia tal cual** (con su nombre ordenado y en su esquema) lo que el mapa fusiona: indicaciones y recetas,
  los dos catálogos de medicamentos, las plantillas y los feriados. La fusión se hace en la ronda de cada módulo
  (Documentos médicos, Configuración), cuando se reescriben sus pantallas; así nada se pierde antes de tiempo.

## Reglas de pg-1b (tools/pg/reglas.py)
> **lim-1a (10-dic-2026):** el generador `tools/pg/` y los mapas `mapas/gen/` se borraron: de la copia solo queda la
> ficha de pacientes (`migracion/mapas/pacientes.ts`). Las migraciones 006–012 ya están selladas. Lo que sigue es historia.

- **Generado:** `python3 tools/pg/generar.py && node tools/sql-pg.mjs` escribe `sql/pg/006…012` y
  `apps/api/src/modulos/migracion/mapas/gen/*.ts` (una línea por tabla, ver `dsl.ts`). No se editan a mano.
- **Llaves comprobadas contra los JOIN del CRM.** `medico_id` apunta a `admin_users` en certificados, indicaciones,
  recetas, evaluaciones y notas → se llama **`medico_usuario_id`**; en citas, historia clínica y PACS apunta a `medicos`.
  `patient_id` → `paciente_id`, `doctor_id` → `medico_id`, `created_at/updated_at` → `creado_en/actualizado_en`.
- **`cuenta_destino_id`** de citas apunta a un banco o a una caja chica según `cuenta_destino_tipo`: se separa en
  `banco_destino_id` y `caja_destino_id`, cada una con su llave.
- **Referencias variables** (`referencia_id`, `origen_id`, `entidad_id`, `periodo_id`, `medicamento_id`,
  `pago_origen_id`, `registro_id`): se copian sin traducir (comentario en la columna) y se resuelven al migrar su módulo.
- **`legacy_refs` (jsonb):** cada fila guarda los id originales de sus llaves; si una traducción resultara mal, se corrige
  sin volver al MySQL.
- **Papeleras** (citas y sus estudios, indicaciones, recetas, certificados, PACS, sus archivos y plantillas) → filas de
  su tabla con `deleted_at`/`deleted_by`/`motivo_borrado`; lo que la tabla no tiene va a `papelera_datos` (jsonb). La
  papelera de recetas guarda la receta en JSON: se lee campo por campo.
- Donde los id de la tabla y su papelera pueden repetirse (estudios de cita, archivos PACS, certificados) la llave es
  `(legacy_tabla, legacy_id)`. Tablas sin `id` en el CRM: `eco_saludos` (por usuario) y `pacs_tipo_categoria`
  (modalidad + tipo de estudio).
- **Circulares:** una factura apunta a su cita y la cita a su asiento: «Copiar todo» corre todas las áreas dos veces; las
  tablas que se apuntan a sí mismas (cuenta padre, certificado renovado) repiten su copia si quedaron huérfanos.
- **Fechas:** durante la copia el disparador `sistema.tocar` respeta `actualizado_en` del CRM (`SET LOCAL
  sistema.copiando`); en el uso normal la marca con la hora actual.

## Cómo se usa (servidor)
1. En el `.env.production` del servidor agregar (la contraseña solo ahí, nunca en el repo ni en el chat):
   `PGHOST=pg1001.site4now.net` · `PGPORT=6432` · `PGDATABASE=db_ab9605_ecotest` · `PGUSER=ab9605_ecotest` · `PGPASSWORD=…`
   y reiniciar la aplicación.
2. Entrar como superadmin a **/migracion**: muestra la conexión, la versión y la zona del servidor.
3. **Esquema → Aplicar**: crea los esquemas y las tablas (cada migración una sola vez; quedan en `sistema.migraciones`).
4. **Vaciar y copiar** (la primera vez después de pg-2, para que los id sean los del CRM; al terminar hay que volver a
   iniciar sesión) o **Copiar todo** (o un área): lee el MySQL en solo lectura y llena PostgreSQL. Por tabla muestra lo que hay en MySQL,
   lo copiado y si **cuadra**; los **huérfanos** (llaves que apuntan a registros que no existen) se listan con ejemplos.
   Se puede repetir: actualiza, no duplica. Cada corrida queda en `sistema.migracion_corridas` y en la bitácora.

## pg-2: Ecognia sobre PostgreSQL
- `lib/pg.ts`: `sel`, `uno`, `ej`, `num` con parámetros con nombre (`:uid`; un arreglo en `IN (:lista)` pasa a `= ANY`),
  `tx` para transacciones, `bigint` como número, `date` como texto y la zona de Santo Domingo en cada conexión.
- **Mismos id que el CRM:** la copia inserta con el id original (`OVERRIDING SYSTEM VALUE`) y después sube el contador
  de cada tabla; así los enlaces que todavía abren el CRM, las fotos y las URL apuntan al mismo registro. Las tablas que
  reúnen dos orígenes con id repetidos (estudios de cita, archivos PACS, certificados) generan id nuevos.
- **Papeleras = borrado lógico:** usuarios, pacientes (con su historia clínica) y médicos quedan en su tabla con
  `deleted_at`, quién y por qué; restaurar es quitar la marca (los permisos del usuario se conservan).
- **Al arrancar** la API aplica las migraciones pendientes (`instrumentation.ts`): sin eso nadie podría entrar a
  /migracion después de un despliegue que agrega tablas de acceso.
- Las sesiones del CRM PHP ya no se ven en Ecognia (cada sistema con las suyas). «Mi perfil › Seguridad» muestra las
  de Ecognia.
- Corregido al pasar: el contador del vademécum contaba una tabla inexistente; las notas de evolución de «Mi perfil» se
  cuentan por el usuario que las hizo o el médico que las firmó; ninguna lista muestra lo que está en una papelera.
- **Pendiente para el corte:** cada «Copiar todo» actualiza las filas copiadas con lo que diga el CRM; lo creado solo en
  Ecognia se conserva, pero lo editado en Ecognia sobre una fila del CRM se pisa en la siguiente copia.

## Cómo funciona la copia
- `sql/pg/NNN-*.sql` → `node tools/sql-pg.mjs` las empaqueta en la API (`modulos/migracion/sql.generado.ts`).
- `modulos/migracion/mapas/*.ts`: cada tabla del CRM con su destino y columnas (tipo, llave foránea por `legacy_id`,
  valor calculado). `motor.ts` lee en lotes de 400 por llave y hace `INSERT … ON CONFLICT (legacy_id) DO UPDATE`.
- Fechas de MySQL (hora de Santo Domingo, sin horario de verano) → `timestamptz` con `-04:00`; `0000-00-00` → vacío.
- Probado con MariaDB y PostgreSQL 16 locales detrás de PgBouncer en modo transacción (como el servidor).
