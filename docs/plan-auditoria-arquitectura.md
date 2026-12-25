# Plan: auditoría de arquitectura y rendimiento (Carlos, 9-dic-2026)

> «Actúa como Arquitecto Principal Full-Stack (React 19, Next.js, Radix, Tailwind, Chart.js, PostgreSQL, TypeScript
> estricto). Auditoría técnica en 4 fases secuenciales; no modifiques archivos críticos sin mostrarme primero el plan de
> cambios por fase.»

Este plan **es parte de `docs/plan-ui-por-modulo.md`**: sus rondas `arq-*` van en la Parte A y en las fases M2 y M4 de
cada módulo. Mandan `CLAUDE.md` y la skill `ecognia-arquitectura`. Ningún cambio se aplica sin que Carlos apruebe la fase.

## 0. Skills que usa (cargan solas desde `main`, `.claude/skills/`)

| Skill | Para |
|---|---|
| `ecognia-arquitectura` | Siempre: capas, módulos, API, datos, kit |
| `react-best-practices`, `next-best-practices`, `cache-components`, `shadcn` | Fases 1 y 2 (paquete `laguagu/claude-code-nextjs-skills`, `skills-lock.json`) |
| `dashboard-design` (plugin `dashboard-design:*`) | Fase 2: tableros, tarjetas KPI y tablas |
| `postgres-ts-audit` (propia) + `supabase-postgres-best-practices` | Fase 3 |
| `nextjs-ts-strict` (propia) | Fase 4 |

El resto del paquete (`ai-sdk*`, `hetzner-cloud`, `openai-agents-sdk`…) queda instalado pero no aplica a esta auditoría.
Actualizar: `npx skills update`. Restaurar en una sesión nueva: `npx skills install` (lee `skills-lock.json`).

**Ajuste al prompt:** la web de Ecognia es una SPA de **Vite** (no Next.js) y la API de Next.js solo tiene rutas
(`route.ts`), sin Server Components. Por eso `'use client'`, `next/dynamic({ ssr:false })` y el límite Server/Client no
aplican: su equivalente es `cargar(() => import(…))` / `React.lazy` + `Suspense` con esqueleto. Tampoco hay
`tenant_id`: es **una instalación por clínica** (`docs/traspaso.md`, 29-nov); el aislamiento se revisa por los alcances
que sí existen (médico, empresa ocupacional, `clinica_id`).

## 1. Diagnóstico (solo lectura, 9-dic-2026, `main` = PR #361)

Medido: `npm run typecheck` **0 errores**; JS inicial **246 KB gzip** (tope 300), CSS inicial **78 KB** (tope 90);
54 pantallas perezosas en `registro.ts`; 404 índices para 187 tablas (63 parciales con `deleted_at IS NULL`).

### Los 10 cuellos de botella, por impacto en velocidad y estabilidad

| # | Fase | Hallazgo | Dónde | Impacto |
|---|---|---|---|---|
| 1 | 3 | **Timeout solo en el cliente:** `query_timeout` 120 s, sin `statement_timeout` ni `idle_in_transaction_session_timeout`. Si vence, Node suelta la promesa pero la consulta sigue en el servidor | `apps/api/src/lib/pg.ts`, `lib/env.ts` | Una consulta lenta retiene una de las **4** conexiones del pool (`PG_POOL_MAX`=4) dos minutos; con 4 así, toda la API se cuelga |
| 2 | 3 | ~~`SET TIME ZONE` de sesión detrás de PgBouncer~~ **Descartado al revisarlo (9-dic):** PgBouncer guarda `TimeZone` por cliente (es uno de los parámetros que sigue) y lo repone en cada transacción. Lo que sí se encontró: las migraciones corren dentro de `tx()`, así que `CREATE INDEX CONCURRENTLY` no puede ir por `/migracion` | `pg.ts`, `migracion/esquema.ts` | Los índices de arq-3 se aplican con un paso aparte fuera de transacción, no con una migración normal |
| 3 | 3 | **N+1 en escrituras:** 74 `await sel/uno/ej` dentro de bucles | `empresas/nomina.ts` (importar nómina), `agenda/serie.ts`, `agenda/contab.ts` (detalle de asientos), `agenda/guardar.ts`, `configuracion/horarios.ts`, `nomina/estructura.ts` | Un viaje de ida y vuelta por fila a través de PgBouncer; la transacción queda abierta más tiempo y bloquea |
| 4 | 3 | **Búsqueda y paginación que no escalan:** 41 `ILIKE '%…%'` y solo 2 índices trigram (padrón RNC, médicos); 35 `OFFSET` | Listas de pacientes, citas, ventas | Recorrido completo de la tabla; cada página más lenta que la anterior |
| 5 | 1 | **17 gráficas fuera del kit:** importan `chart.js` directo, registran controladores, ponen su propio `MutationObserver` del tema y hacen `destroy()` + `new Chart()` en cada cambio en vez de `chart.update()` | `certificados/ModalDashboard`, `pacs/lista/{Estadisticas,Pulso}`, `reporte-salud/Graficas`, `inventario/Kardex`, `medicolegal/Analisis`, `notas/Analisis`, `historia/*`, `pacientes/*`, `medicos/ficha/Hoy`, `evaluaciones/Pulso` | Parpadeo y trabajo de más al filtrar o cambiar de tema; 17 copias del mismo arreglo |
| 6 | 1 | **35 pantallas con `useEffect` + `api()`** en vez de `useConsulta` | `pacs` (6), `agenda` (4), `inicio` (3), `docmed` (3), `ventas`, `pos`, `pacientes`, `empresas`, `certificados`… | Sin caché ni «lo visto al instante»; cascadas de peticiones; carreras al cambiar filtros rápido |
| 7 | 1 | **Tres motores de PDF:** `pdfmake` (663 KB gzip + fuentes 445 KB), `jspdf` (121 KB) y `pdfjs-dist` | `agenda/reporte/pdfCitas.ts`, `historia/api.ts`, `pacientes/hc-zip/*`… | ~1,1 MB al primer impreso con pdfmake; tres formas de imprimir que mantener |
| 8 | 1 | **Margen chico en la carga inicial:** el trozo `index` ya pesa 245 KB gzip (82 % del tope) | `apps/web/dist/assets/index-*.js` | Cualquier pieza pesada que se cuele al índice rompe el presupuesto |
| 9 | 1 | **Un solo límite de error para toda la pantalla** (`marco/Fallo.tsx`) | Tableros con varias tarjetas o gráficas | Si falla una gráfica, se cae la pantalla entera en vez de solo esa tarjeta |
| 10 | 2/4 | **Restos y aserciones:** Recharts todavía en `components/ui/chart-*` (3 archivos), `'use client'` en 7 archivos shadcn (sin efecto en Vite), 34 `as unknown as` y `as never` en configuraciones de Chart.js | `components/ui`, `kit/graficas` | Peso y tipos que mienten en el borde; Recharts ya está decidido quitarlo (ui-5) |

Lo que está bien y no se toca: Radix se importa del paquete unificado `radix-ui` (25 sitios, con *tree-shaking*);
`tx()` libera siempre la conexión en `finally`; consultas con parámetros `$n` sin nombre (compatibles con PgBouncer);
`noUncheckedIndexedAccess` activo; pantallas perezosas y presupuesto de peso en el CI.

## 2. Rondas

| Ronda | Fase | Qué | Entra en |
|---|---|---|---|
| **arq-1** | 1 · Frontend | **Hecha (9-dic):** pieza `kit/graficas/Lienzo.tsx` (registra Chart.js una vez, actualiza en su lugar, error por gráfica); las 17 gráficas pasan por ella; 5 módulos ya no cargan Chart.js. Pendientes de §3: `useConsulta` (punto 6, en M4 de cada módulo) y PDF (punto 7) | Parte A, junto con ui-5 |
| arq-2 | 2 · UI | 🟡 Recharts y `'use client'` quitados en ui-5 (11-dic). Pendiente: tableros, KPI y tablas con `dashboard-design`; clases duplicadas a `clases.ts` | ui-3, ui-5 y M1/M2 de cada módulo |
| arq-3a | 3 · Datos | **Hecha:** migración 096 con `statement_timeout` 120 s, `idle_in_transaction_session_timeout` 60 s y `lock_timeout` 15 s en el rol de la API; migraciones sin topes y padrón con 10 min (`SET LOCAL`) | Parte A |
| arq-3 | 3 · Datos | **✅ Hecha (10-dic): §4, aprobado por Carlos; migración 098.** (Resto) `statement_timeout` e `idle_in_transaction_session_timeout` por rol; zona horaria con `SET LOCAL` o `timezone` del rol; N+1 a `unnest`/`ANY`; trigram y keyset en las listas grandes; `sql/pg/NNN-indices-optimizacion.sql` con `CREATE INDEX CONCURRENTLY` (en su propio archivo: no puede ir dentro de una transacción) y el `EXPLAIN` de cada uno | Parte A (antes de lim-2) y M4 |
| arq-4 | 4 · Tipos | Sin `any` ni `as unknown as` sin motivo; respuestas de la API con los tipos de `@ecovita/shared`; comparar la estructura con `twentyhq/twenty` (agente `auditor-consistencia-twenty`) | M7 de cada módulo |

## 3. arq-1 · Plan de la Fase 1 (espera la aprobación de Carlos)

1. **Línea base (M0):** `npm run presupuesto-peso`, `tools/rendimiento/medir.cjs` de las 17 pantallas con gráficas y
   capturas 1440/390 en claro y oscuro.
2. **Una sola pieza de gráfica:** ampliar `kit/graficas/Grafica.tsx` (ya registra Chart.js una vez y sigue la paleta
   con `usePaleta`) para que actualice con `chart.update()` cuando cambian datos o tema y solo recree si cambia el tipo.
   `data` y `options` con `useMemo` en quien la usa.
3. **Pasar las 17 gráficas a la pieza**, un módulo por commit; sin cambio visual (2D·3D y burbuja se respetan).
4. **Carga perezosa con esqueleto:** la pieza se importa de `@/kit/graficas/Grafica` (nunca del índice) y dentro de
   `Suspense` con un esqueleto Tailwind del mismo alto; comprobar que Chart.js no entra al trozo `index`.
5. **Límite de error por tarjeta:** `Fallo` reutilizable alrededor de cada gráfica y tarjeta de tablero.
6. **`useConsulta` en las 35 pantallas con `useEffect` + `api()`:** se hace módulo por módulo en su fase M4 (no de golpe).
7. **PDF:** solo medir y proponer a Carlos un único motor; no se cambia en arq-1.
8. **Cierre:** `npm run verificar`, peso inicial igual o menor, capturas antes y después en el PR.

Archivos que toca: `kit/graficas/Grafica.tsx` y los 17 componentes de la tabla (#5). No toca API, SQL ni impresos.

### Resultado de arq-1 (9-dic-2026)
- Pacientes › Resumen, al cambiar tres veces de periodo: **5 lienzos nuevos antes, 0 después**; capturas 1440 claro y
  oscuro y 390 sin diferencia visible. Chart.js queda en un solo trozo compartido (`Lienzo`), fuera de la carga inicial
  (246 KB, igual). `reporte-salud/pdf/descargar.ts` toma `Chart` del Lienzo (ya registrado).
- Lo que no se tocó a propósito: colores fijos (fase M2) y `useEffect` + `api()` (fase M4).

### Notas que guiaron arq-1
- `kit/graficas/Grafica.tsx`: registrar también `Legend`; si el tipo no cambia, `previa.data = …; previa.options = …;
  previa.update()` y destruir solo al desmontar (un segundo `useEffect` con limpieza vacía).
- El problema mayor no es solo recrear: varios tableros arman `configs(s)` en cada render sin `useMemo` (ej.
  `medicolegal/Analisis.tsx`) y ponen `key={periodo + total}` en el contenedor, así que **todas** las gráficas se
  destruyen y crean en cada render y en cada cambio de período. Arreglo: `useMemo(() => configs(s), [s])` y quitar el `key`.
- `usePaleta()` ya observa `data-theme` y `data-pal`: los `MutationObserver` propios de cada módulo sobran.
- Los colores fijos (`PAL`, `#6366f1`…) se quedan en arq-1 (sin cambio visual); pasan a `usePaleta` en la fase M2.
- Capturas de antes y después con la base ficticia (`e2e/semilla.sql`) y `tools/qa-responsive.cjs`.

## 4. arq-3 · Plan de datos (10-dic-2026, aprobado por Carlos y hecho)

Medido con una copia de la base ficticia **con volumen**: 60 000 pacientes, 250 000 citas y 300 000 registros de
bitácora (datos inventados con `generate_series`, nunca reales). Antes → después con el cambio probado a mano:

| # | Qué | Hoy | Con el cambio | Cambio |
|---|---|---|---|---|
| D1 | Buscar un paciente que no existe (peor caso, lista de Pacientes) | **302 ms** (recorre los 60 000) | **< 1 ms** | Índices trigram en cédula, pasaporte, teléfonos, correo y código; el número de expediente se busca aparte (`p.id = ANY(ARRAY(…))`) para que el `OR` use los índices |
| D2 | Bitácora: buscar texto | **179 ms** | **0,3 ms** | Índice trigram en `descripcion` |
| D3 | Bitácora: primera página y páginas lejanas | 56 ms (página 2000) | **0,1 ms** | Índice `(creado_en DESC, id DESC)` y paginación por cursor (keyset) solo en la Bitácora, que es la que más crece |
| D4 | Agenda de la semana | 20 ms (recorre todas las citas) | **3,5 ms** | `c.fecha::date BETWEEN` → `c.fecha >= :d AND c.fecha < :h + 1`, que sí usa el índice; son 6 consultas en 4 archivos de Agenda |
| D5 | Las demás búsquedas de pacientes (Ventas, Certificados, Recetas, Evaluaciones, Historia) | cada una escribe el nombre a su manera y no usa el índice | una sola pieza `buscarPaciente()` con la expresión del índice | Misma búsqueda en todo Ecognia, sin tildes |

**N+1 (una consulta por fila) que sí importan** (los demás bucles son de pocas filas o ya usan `ANY`):

| # | Dónde | Filas | Cambio |
|---|---|---|---|
| N1 | Importar vademécum | miles: 1 consulta por fila para ver si existe + 1 escritura por fila | 1 consulta con `unnest` para todas y escritura por lotes |
| N2 | Tarifario de una ARS | hasta 2000 × 2 | 1 `UPDATE … = ANY` + 1 `INSERT … SELECT FROM unnest` |
| N3 | Extracto bancario (conciliación) | cientos | 1 `INSERT … SELECT FROM unnest` |
| N4 | Nómina de empresa: bajas y deshacer lote | cientos × 2 | `UPDATE … WHERE paciente_id = ANY(:ids)` |

**Cómo se aplica sin riesgo:**
- Los índices van en `sql/pg/098-arq3-indices-busqueda.sql` con `CREATE INDEX CONCURRENTLY IF NOT EXISTS`. No bloquean
  la tabla mientras se crean, pero no pueden ir dentro de una transacción, así que el módulo de migraciones
  (`basedatos/esquema.ts`) corre ese archivo en un paso aparte, fuera de la transacción.
- Las consultas cambian por dentro, pero devuelven lo mismo: las pruebas comparan las respuestas de antes y después con la
  base ficticia.
- **No se toca:** la paginación por número de página de las demás listas (se mira en la fase M4 de cada módulo), los
  tiempos límite (hechos en arq-3a) y la zona horaria (descartado: PgBouncer la conserva).

**Hecho (10-dic-2026).** Lo medido después, en la misma base ficticia con volumen:
- **Migración `098-arq3-indices-busqueda.sql`.** Empieza con `-- sin-transaccion`, y
  `basedatos/esquema.ts` la corre sentencia por sentencia, fuera de BEGIN. Si un intento anterior dejó un índice
  inválido, lo borra antes de crearlo otra vez. En la base ficticia se aplicó sola al arrancar la API.
- **D1 / D5.** `pacientes/buscar.ts` (`buscarPaciente`) tiene una condición por palabra. Busca la cédula sin guiones
  (índice sobre `replace(cedula, '-', '')`) y el expediente aparte. La usan:
  - Pacientes (lista, rápido e impresión)
  - Ventas
  - Certificados
  - Recetas (2)
  - Evaluaciones
  - Historia (2)

  Resultados:

  | Búsqueda | Antes (lista + conteo) | Ahora |
  |---|---|---|
  | Texto que no existe | ~370 ms | < 1 ms |
  | «maria», 6 000 resultados | ~330 ms | ~30 ms |
  | «809», que coincide con todos | 270 ms | 210 ms |

  Los resultados son los mismos que antes, comparados en 6 búsquedas. Ahora también se encuentra la cédula escrita con
  o sin guiones.
- **D2 / D3.** La bitácora busca en un índice sobre la descripción, la acción, el módulo y la IP juntos (180 ms →
  0,1 ms). Las personas se buscan antes, aparte. El rango de fechas se escribe sobre `creado_en`, así que usa el índice.
  - Página siguiente: va por cursor (`tras`). En la página 2000 baja de 10 ms a 0,07 ms y da las mismas filas que
    OFFSET.
  - Un salto a otra página: sigue con OFFSET.
- **D4.** Hay 15 comparaciones de fecha en Agenda que ahora son rangos sobre `fecha`, entre ellas `to_char(fecha) =`
  en la TV y en el resumen diario.
- **N1–N4.**
  - Vademécum: una consulta con `unnest` para todo el archivo, y escritura por lotes con
    `jsonb_populate_recordset` / `jsonb_populate_record`.
  - Tarifario: 2 consultas. Si un estudio se repite, vale el último.
  - Extracto: 1 `INSERT … unnest`.
  - Nómina: bajas y deshacer con `= ANY` y `unnest`.

  Probado por la API: nuevos, duplicados, actualización parcial y validación.
- **Prueba:** `apps/api/test/buscar-paciente.test.ts`.
- **Quedan para la fase M4 de su módulo:** otras búsquedas de pacientes en Tareas y Médico-legales.
