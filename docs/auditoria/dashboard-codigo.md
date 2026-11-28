# Auditoría de código · Dashboard (dash-0 … dash-7) — dash-8

Agente `auditor-codigo`, 28-nov-2026, sobre `main` (4762d13). `npm run limite-lineas` correcto; `tsc --noEmit` de web y
api sin errores. Sin hallazgos de gravedad alta.

## Gravedad media

| # | Archivo:línea | Qué falla | Escenario | Arreglo |
|---|---|---|---|---|
| M1 | api/tablero/datos.ts:71-73 | `hoyDeMedico` corre fuera de `bloque()`, sin catch ni tope. | Si falla, la API da 500 y cae el panel entero. | try/catch: dejar la agenda de la clínica y anotar en `fallas`. |
| M2 | datos.ts:56-58 · modulos.ts:111-114 · conectados.ts:94 | Un módulo que falla sale con `kpis: []` y se guarda en la caché (60 s / 10 min). | El módulo y sus alertas desaparecen sin aviso y sin diagnóstico. | No cachear resultados con fallas. |
| M3 | web/inicio/MiPanel.tsx:17 | El efecto depende de `d.mi_panel`, que cambia con cada refresco de 2 min. | Lo que se está ordenando sin guardar se pierde. | Depender solo de `abierto`. |
| M4 | inicio/Cuerpo.tsx:69,73,89 | `new Date()` sobre `timestamptz::text` (no ISO). | «Invalid Date» en Safari/iOS. | ISO desde la API o el ayudante de `kit/formato.ts`. |
| M5 | inicio/tv/PaginaPanelTv.tsx:26,51 · ModalTv.tsx:32 | El error solo se ve si no hay datos. | La TV sigue mostrando datos tras quitar o vencer el enlace. | Ante 403, vaciar y avisar. |
| M6 | kit/graficas/BarrasEstado.tsx:53-57 · BarrasSeries.tsx:34-38 | ResizeObserver con `[]` y `ref` que cambia de elemento. | Tras «Ver como tabla» → gráfica, deja de ajustarse. | Callback ref. |
| M7 | api/tablero/tv.ts:48-57 | `datosTv` no quita `metas.ingreso_mes`. | Un monto viaja por el enlace público. | Anularlo. |
| M8 | inicio/csv.ts:17 | Con modo privado, los KPIs en dinero de los módulos se exportan. | CSV de recepción con montos. | Misma regla que la l.11. |

## Gravedad baja

| # | Archivo:línea | Qué falla | Arreglo |
|---|---|---|---|
| B1 | tablero/extras.ts:17,26 | `to_char(...,'HH12:MI a. m.')` siempre dice «a. m.» (comprobado en PG 16). | `'HH12:MI AM'` + replace. |
| B2 | tablero/cache.ts:13-25 · datos.ts:43 | 10 min de caché también para KPIs en vivo de un período cerrado; sin compartir la petición en vuelo. | 60 s para módulos y promesa en vuelo. |
| B3 | datos.ts:28,79-92 | `filaPanel` leído dos veces; metas y extras en serie. | Una lectura y `Promise.all`. |
| B4 | PaginaInicio.tsx:34-35 · instantanea.ts:14-16 | Promesa sin manejo si falla html2canvas. | try/catch con toast. |
| B5 | instantanea.ts:35 | Cancelar «Compartir» descarga igual. | Salir en `AbortError`. |
| B6 | Ahora.tsx:27-31 | Acción de la frase de estado incoherente con el «por qué». | Reemplazar solo si el por qué vino de la alerta. |
| B7 | Cuerpo.tsx:44,103 · Modulos.tsx:40,66 | `FalloBloque` sin `onReintentar`. | Pasar `recargar`. |
| B8 | BarrasEstado.tsx:66 · MapaCalor.tsx:37 · BarrasSeries.tsx:43 | Con todo en 0 marca «pico» en 0. | Pico null si máx = 0. |
| B9 | Calor3D.tsx:26,47 | Burbuja desplazada en pantallas anchas. | Posicionar respecto al envoltorio del SVG. |
| B10 | BurbujaEstado.tsx:40 · Modulos.tsx:21,28,77 | Código muerto y formato duplicado. | Quitar y usar `fmt`. |
| B11 | usuarios/ModalPanel.tsx:27-31 | Respuesta vieja de otro usuario no se descarta. | Bandera `vigente`. |
| B12 | tv/ModalTv.tsx:14,30 | Error mostrado como «sin enlace»; portapapeles sin catch. | Mensaje de error y toast. |
| B13 | tablero/panel.ts:24-45 · tv.ts:37,42 | Escrituras sin `tx`; sin 404; `personalizar` omitido se reactiva. | `tx`, `HttpError(404)`, solo campos enviados. |
| B14 | shared/dashboard.ts:121-124 | `sanearMiPanel` sin tope de largo ni validación de `fijados`. | Filtrar ids y recortar. |
| B15 | tv/PaginaPanelTv.tsx:25,38 | `r.json()` sobre HTML; flecha izquierda no da la vuelta. | try y módulo al retroceder. |
| B16 | tablero/agenda.ts:44-46,66-74 | El «normal» por día ignora los días en 0. | Completar con 0 o anotarlo. |
| B17 | Cabecera.tsx:24-25,55 · PaginaInicio.tsx:69 · PaginaPanelTv.tsx:48 | Saludo y fecha con la hora del equipo. | Hora de Santo Domingo / `rango.hoy`. |

## Sin hallazgos
SQL parametrizado; `deleted_at IS NULL`; zona `America/Santo_Domingo`; caché con permisos revisados antes y `POR_USUARIO`
fuera de la compartida; caché del navegador vaciada al cerrar sesión; divisiones protegidas; 300 líneas; tipos.
