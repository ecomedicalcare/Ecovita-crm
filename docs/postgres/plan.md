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
| **pg-1b…** | Resto de áreas: historia clínica, agenda, documentos, PACS, finanzas, contabilidad, inventario |
| **pg-1** (detalle) | Migraciones `sql/pg/NNN-*.sql` por esquema + **ETL** idempotente (por `legacy_id`) con validación de conteos y huérfanos; se ejecuta **en el servidor** desde una pantalla «Migración» (solo superadmin) que lee el MySQL en solo lectura y escribe en `ecotest`; probado aquí con MariaDB + PostgreSQL locales y datos ficticios |
| **pg-2** | API de Ecognia sobre PostgreSQL (marco, usuarios, perfil, pacientes, médicos), compatible con PgBouncer; el sitio de prueba apunta a `ecotest` y producción sigue en MySQL |
| **pg-3…** | Cada módulo nuevo se migra ya sobre PostgreSQL (Documentos médicos según `docs/plan-documentos-medicos.md`, Agenda, Historia clínica, PACS, Facturación…) |
| **Corte** | Última copia, CRM PHP en solo lectura, Ecognia pasa a `db_ab9605_ecognia` |

## Decisiones tomadas en el mapa (para revisar)
- `permisos` (140 columnas, una por permiso) → filas `usuario_permisos` + `rol_permisos`.
- Dos catálogos de medicamentos (`vademecum` y `medicamentos`) → uno; dos de feriados → uno; `activity_logs` +
  `logs_eliminados` + historiales → auditoría.
- `indicaciones_medicas` + `recetas_medicas` → `documentos.documentos_medicos` (números y QR históricos intactos).
- Se descartan `usuarios` (anterior a `admin_users`), `doctors` y `reviews` (web antigua; `reviews` está dañada) y
  `estadisticas_logs` (se calcula). Sesiones y tokens no se migran: en el corte todos vuelven a iniciar sesión.
- `evaluaciones_medicas` (173 columnas): columnas para los datos fijos y `jsonb` para las secciones del formulario.

## Cómo se usa (servidor)
1. En el `.env.production` del servidor agregar (la contraseña solo ahí, nunca en el repo ni en el chat):
   `PGHOST=pg1001.site4now.net` · `PGPORT=6432` · `PGDATABASE=db_ab9605_ecotest` · `PGUSER=ab9605_ecotest` · `PGPASSWORD=…`
   y reiniciar la aplicación.
2. Entrar como superadmin a **/migracion**: muestra la conexión, la versión y la zona del servidor.
3. **Esquema → Aplicar**: crea los esquemas y las tablas (cada migración una sola vez; quedan en `sistema.migraciones`).
4. **Copiar todo** (o un área): lee el MySQL en solo lectura y llena PostgreSQL. Por tabla muestra lo que hay en MySQL,
   lo copiado y si **cuadra**; los **huérfanos** (llaves que apuntan a registros que no existen) se listan con ejemplos.
   Se puede repetir: actualiza, no duplica. Cada corrida queda en `sistema.migracion_corridas` y en la bitácora.

## Cómo funciona la copia
- `sql/pg/NNN-*.sql` → `node tools/sql-pg.mjs` las empaqueta en la API (`modulos/migracion/sql.generado.ts`).
- `modulos/migracion/mapas/*.ts`: cada tabla del CRM con su destino y columnas (tipo, llave foránea por `legacy_id`,
  valor calculado). `motor.ts` lee en lotes de 400 por llave y hace `INSERT … ON CONFLICT (legacy_id) DO UPDATE`.
- Fechas de MySQL (hora de Santo Domingo, sin horario de verano) → `timestamptz` con `-04:00`; `0000-00-00` → vacío.
- Probado con MariaDB y PostgreSQL 16 locales detrás de PgBouncer en modo transacción (como el servidor).
