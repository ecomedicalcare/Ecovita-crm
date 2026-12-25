# Base de datos · Qué datos hay

> La IA no crea tablas ni columnas que no estén en una migración nueva propuesta a Carlos. Plan y reglas completas:
> `docs/postgres/plan.md`; mapa de tablas: `docs/postgres/inventario.md`; esquema vivo en la pantalla `/base-datos`.

## Motor
- **PostgreSQL 16** en el servidor de la clínica (detrás de PgBouncer). El MySQL del CRM viejo solo se **lee** en
  `/migracion` para copiar la ficha de pacientes.

## Cómo se llaman las cosas
- Esquemas por área y tablas en español, `snake_case` y plural: `agenda.citas`, `clinico.pacientes`.
- Clave: `id` (bigint identity); lo copiado del CRM viejo guarda `legacy_id`.
- Relaciones: `<tabla en singular>_id` (`paciente_id`, `medico_id`).
- Fechas: `timestamptz` (`creado_en`, `actualizado_en`); borrado lógico con `deleted_at`.
- Dinero con `numeric`, nunca `float`.

## Tablas (221 en 13 esquemas, 132 migraciones `sql/pg/001…132`)
| Esquema | Tablas | Qué guarda |
|---|---|---|
| `nomina` | 42 | Empleados, conceptos, quincenas, préstamos, ponche, honorarios |
| `finanzas` | 28 | Facturas, NCF/e-CF, cobros, caja, tesorería |
| `clinico` | 24 | Pacientes, historia, notas, recetas, vacunas |
| `contabilidad` | 20 | Catálogo de cuentas, asientos, periodos |
| `documentos` | 19 | Plantillas, diseños de hoja, certificados, médico-legales, correos |
| `seguridad` | 17 | Usuarios, permisos `puede_*`, sesiones JWT, bitácora, límites |
| `agenda` | 14 | Citas, tareas, horarios, reserva en línea |
| `sistema` | 13 | Configuración, empresa, archivos |
| `pacs` | 12 | Estudios, imágenes, collages, informes y versiones firmadas |
| `ocupacional` | 11 | Empresas, evaluaciones, reportes de salud |
| `ventas` | 9 | POS, cotizaciones, ventas |
| `inventario` | 8 | Artículos, movimientos, almacenes |
| `compras` | 4 | Proveedores, órdenes, recepciones |

El detalle columna por columna se genera de las migraciones (`/base-datos`); no se copia aquí para que no envejezca.

## Relaciones principales
- Un paciente tiene muchas citas, estudios PACS, documentos y facturas.
- Una cita genera como máximo una venta; una venta una factura con un NCF; un cobro una entrada de caja y un asiento
  (invariantes en `docs/plan-auditoria-flujos.md`).
- Un informe PACS firmado tiene versiones inmutables con sus archivos y su QR por versión.

## Datos delicados
- Clínicos (historia, informes, imágenes, firmas): nunca públicos; archivos por `lib/archivos.ts` con permiso.
- Personales (cédula, teléfono, nacimiento): Ley 172-13; consentimiento en la reserva (migración 103).
- Contraseñas: hash bcrypt; secretos de 2FA cifrados (`lib/cifrado.ts`); tokens de refresh solo como hash.
- Bitácora: nunca contraseñas, tokens ni datos de tarjeta.

## Borrar
Se marca con `deleted_at` y las listas lo excluyen. Lo clínico y lo fiscal no se borran solos (`plan-papelera.md`).

## Cambios
1. Se propone a Carlos.
2. Cada cambio lleva su migración nueva `sql/pg/NNN-tema.sql`, idempotente (`node tools/sql-pg.mjs`). Siguiente: **133**.
3. Nunca SQL con datos reales en el repo; nunca se pierden datos de producción (respaldo antes de lim-2).

## Qué falta por reforzar
1. **`docs/postgres/inventario.md` no está al día** con las tablas nuevas (nómina, PACS, documentos); conviene generarlo
   de las migraciones con un script en vez de a mano.
2. **Índices:** no hay una lista de índices y su porqué; revisar con `auditor-datos` las consultas lentas.
3. **Retención** de datos personales (cuánto se guarda la bitácora, las sesiones y los límites) sin escribir.
4. El conteo de tablas de este archivo es a mano (20-dic): automatizarlo.
