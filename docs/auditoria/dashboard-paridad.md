# Dashboard · auditoría de paridad (PHP frente a Ecognia) — dash-8

Agente `auditor-paridad`, 28-nov-2026, sobre `main` (4762d13).

Fuentes:
- PHP: `dashboard.php`, `dashboard-data.php`, `assets/js/dashboard.js`, `includes/dash-perfil.php`.
- Ecognia: `apps/api/src/modulos/tablero/`, `apps/web/src/modulos/inicio/`, `packages/shared/src/dashboard.ts`.
- Ficha: `docs/modulos/dashboard.md`.

## Enlaces que siguen abriendo el CRM
Ninguno: no hay `urlCrm(` ni `.php` en `inicio/` ni en `tablero/`. ✓

## Hallazgos (✗ falta · ⚠ distinta)

| # | PHP | Ecognia | Estado | Corrección |
|---|---|---|---|---|
| 1 | Cada módulo trae tendencia (`dtrend`) y distribuciones (`ddist`): top médicos, evaluaciones por empresa y clasificación, estados, top ítems, tipos de certificado, modalidad/estado de PACS (`dashboard-data.php:396-598`, `dashboard.js:612-650`). | `tablero/modulos.ts:121` → `serie: null, dist: null`; el detalle solo lista KPIs. | ✗ | Serie y distribución por módulo (una consulta agregada cada una); pintarlas en la tarjeta y en el modal. |
| 2 | Explora: Ingresos por médico (top 6), Cuentas y saldos (cada caja/banco enmascarada), Origen de los ingresos (RD$), Movimientos por tipo, Citas por estado (apilada) y Estado de las citas (dona) (`dashboard.js:479-517`). | `inicio/Modulos.tsx:33-58`: métodos, servicios, gastos, estudios, canal y total disponible. | ✗ | Añadir esas 6 tarjetas; la API devuelve cuentas enmascaradas, movimientos por tipo, origen en RD$, top médicos, serie por estado. |
| 3 | Filtro de Explora por área (Todo/Finanzas/Agenda) y Servicios estrella RD$·Citas (`dashboard.js:503, 555-560`). | No existe. | ✗ | `PestanasGoo` de área y `Alternar` RD$·Citas. |
| 4 | Cada gráfica de Explora con ⋯ (Ampliar, Tabla, Descargar) (`dashboard.js:840-848`). | `Modulos.tsx:15-31` sin menú. | ✗ | Usar `GraficaPanel` también en Explora. |
| 5 | «Reintentar» por bloque. | `FalloBloque` sin `onReintentar` en `Cuerpo.tsx` y `Modulos.tsx`. | ✗ | Pasar `recargar`. |
| 6 | Asistencia = completadas / (completadas + no-show); variación en puntos (`dashboard-data.php:352-353`). | `kpis.asistencia` de Reportes (completada / total); delta relativo mostrado con «pts». | ⚠ | Fórmula del PHP y delta en puntos; subtexto con la inasistencia. |
| 7 | Pulso: relleno Disponible → Ticket → KPI de módulo; subtextos; cada KPI abre su módulo (`dashboard.js:284-306`). | `Cuerpo.tsx:17-21`: relleno distinto, sin subtextos ni enlace. | ⚠ | Mismo relleno, subtextos y enlace. |
| 8 | Flujo de efectivo: leyenda con totales e interruptor «Neto acumulado» (`dashboard.js:327-333, 594-606`). | `Graficas.tsx:147-151` sin leyenda ni neto acumulado. | ✗ | Leyenda y línea de neto acumulado. |
| 9 | Sin Finanzas, la principal es «Citas por estado» apilada (`dashboard.js:335-337`). | Total por día desglosado por estudio. | ⚠ | Ofrecer la serie por estado (aquí o en Explora). |
| 10 | Hoy: cobrado hoy con variación y «Agenda →» (`dashboard.js:351, 389`). | `Cuerpo.tsx:64` sin variación ni enlace. | ⚠ | Mostrar `fi.hoy.delta` y botón «Agenda». |
| 11 | Menú ⋯ «Auto-actualizar» recordado; no refresca con un modal abierto (`dashboard.js:824-831, 953-956`). | Refresca siempre cada 2 min; falta «Hay datos nuevos · Congelar» de la ficha. | ✗ | Hacer lo de la ficha. |
| 12 | «Actualizado hace N s/min», cada 15 s (`dashboard.js:947-951`). | Hora fija. | ⚠ | Texto relativo. |
| 13 | CSV: Finanzas (ingresos, hoy, ticket, egresos, neto, disponible, serie) y Agenda (período, hoy, completadas, canceladas, no-show, inasistencia) con nombres legibles (`dashboard.js:960-976`). | `inicio/csv.ts`: claves internas, sin serie ni varias cifras. | ✗ | Mismas filas y etiquetas (se conservan bitácora y modo privado). |
| 14 | Documentos «Firmados» = `estado='firmado' AND revocado_at IS NULL` (R40b, `dashboard-data.php:488-501`). | `tablero/modulos.ts:63-64` cuenta `estado <> 'anulado'`. | ⚠ error | Corregir. |
| 15 | Médicos: citas completadas y top solo con `puede_ver_citas` (`dashboard-data.php:402-404`). | `modulos.ts:30-31` no revisa el permiso. | ⚠ permiso | Esconder sin Agenda. |
| 16 | PACS: pendientes `solicitado, en_proceso, completado`; urgentes `NOT IN (entregado, cancelado)`. | `modulos.ts:88,90` con otros estados. | ⚠ | Verificar estados de `pacs.estudios` y anotar. |
| 17 | Notas por `fecha_nota`; stock bajo solo de ítems activos (`:470, :521`). | `creado_en`; sin filtro de activos. | ⚠ | Corregir. |
| 18 | KPIs citas cobradas, descuentos y proyectado 30 días (`dashboard-data.php:292-302`). | Se calculan pero no se muestran. | ✗ | Mostrarlos. |
| 19 | Personalizado máx. 800 días; período anterior = mismos días justo antes. | `reportes/rango.ts`: 1100 días y mes anterior. | ⚠ | Anotar como regla común con Reportes. |
| 20 | Calor: promedio por día de la semana y columna «Total» por día (`dashboard.js:394-447`). | Compara con el promedio general; sin totales. | ⚠ | Promedio por día y totales por fila. |
| 21 | Botón «Abrir módulo» ↗ en la tarjeta (`dashboard.js:621`). | Solo desde el modal. | ⚠ menor | Enlace aparte en la tarjeta. |
| 22 | Nueva cita y próxima cita abren modal en el panel (`dashboard.php:234-258`). | Llevan a la Agenda. | ⚠ | Anotar en «Diferencias aceptadas» o montar el modal. |
| 23 | Sin `puede_ver_dashboard` manda a Agenda; bitácora `ver_dashboard`. | Bienvenida con accesos; no se anota la visita. | ⚠ | Anotar en «Diferencias aceptadas». |
| 24 | No hay permiso de gráficos. | Se esconden sin `puede_ver_graficos`. | ⚠ | Anotar (plan §3) o quitar. |

## Sin diferencias (✓)
Rangos y agrupación; mapa rol → perfil y Ver como; accesos por permiso; permisos por bloque; las 14 alertas del PHP;
KPIs de Pacientes, Médicos, Empresas, Evaluación, Notas, Certificados y Recetas; Hoy; Lectura del calor; estados de
pantalla; diagnóstico solo superadmin; CSV con BOM; imprimir; PNG; `conAuth('puede_ver_dashboard')`; ingresos = cobrado.

## Orden sugerido
1, 2, 5, 13, 14, 15 → 6, 7, 8, 18 → 3, 4, 11, 20 → anotar 19, 22, 23, 24 → 9, 10, 12, 16, 17, 21.
