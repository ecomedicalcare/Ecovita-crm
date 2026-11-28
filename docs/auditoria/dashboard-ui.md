# Auditoría de UI · Dashboard (dash-0 … dash-7)

Agente `auditor-ui`, 28-nov-2026, solo lectura. Rama `main` (4762d13). **Lo migrado se le muestra a Carlos antes de
cambiarlo: nada de esto está aplicado.**

**Método:** `npm run auditar-kit` (inicio 100 %, 4 gráficas con 2D · 3D); `npm run build -w @ecovita/web`; Playwright sobre
`apps/web/dist` con la API simulada (datos ficticios, superadmin) en 240, 320, 375, 768, 1024 y 1440 px, claro y oscuro,
`deviceScaleFactor: 1`. También se capturaron el 3D, el modo TV y el modal «Personalizar mi panel». Las capturas están en
el scratchpad de la sesión (`…/scratchpad/dash/caps/`). La auditoría del kit no detecta los fallos 1 a 4: todos se
ven en las capturas.

## Alta: texto cortado o página que se ensancha

| # | Dónde | Hoy | Propuesta y motivo |
|---|---|---|---|
| 1 | `kit/estilos/14-piezas-galeria.css:13,17,21` + `dashboard.css:58-59` (Pulso, `KpiChispa`) | La chispa mide 120 px fijos y el valor queda en lo que sobra. En **todas las medidas** los montos se parten dígito a dígito («RD$ / 1,84 / 5,32 / 0», «87.3 / %»), en claro y oscuro. El `@container (max-width:15rem) { .ck-kpic … }` nunca se cumple: una consulta de contenedor no puede dar estilo al propio contenedor (`.ck-kpic` lleva `container-type`). | Poner el `container-type` en un envoltorio (o en `.dsh-pulso > *`) y que la regla cambie un hijo interno. Con menos de 18 rem, la chispa pasa debajo del valor. `.ck-kpic__v` con `white-space: nowrap` y `font-size: clamp(1.1rem, 6cqi, 1.4rem)` en vez de `overflow-wrap: anywhere`. Es una pieza del kit: arreglarla sirve a todos los módulos que usan `KpiChispa`. |
| 2 | `dashboard-2.css:8` (`.dsh-hbar li` 6.5rem / 1fr / **2.6rem**), `Modulos.tsx:24-25` | En Explorar, los montos («RD$ 1,250,430», 65 px) no caben en 42 px. A 1440 px salen en 2 líneas; a 240 px, en 3 («RD$ / 1,250, / 430»). Pasa en las 6 medidas. | Lo resuelve el punto 6. Si no, usar la columna `auto` (o `minmax(4.5rem, max-content)`) con `white-space: nowrap`, y la etiqueta en una fila propia por debajo de 320 px. |
| 3 | `Ahora.tsx:43` + `dashboard.css:36-38` (frase de estado) | El botón «Ver: estudios sin informe de más de 48 horas» es un `ck-btn` sin salto de línea. A 320 px **ensancha la página 51 px** (hay scroll horizontal, también con el modal abierto). | `.dsh-frase .ck-btn { white-space: normal; max-width: 100%; text-align: left; }`. Mejor aún, una regla general en `10-responsive.css` para todo `ck-btn` con texto largo. También se puede acortar la acción a «Ver estudios sin informe». |
| 4 | `kit/graficas/Calor3D.tsx:327-334` | En 3D, los nombres de los días («Mar», «Mié», «Sáb», «Dom») y algunas horas quedan dentro de la cuadrícula y las columnas los tapan (1440 px, claro). | Separar más las etiquetas del borde (`pos(f, -1.6)` y `pos(nf + 0.6, c)`) y darles el mismo halo que `.ck-graf__rot` (`paint-order: stroke`, borde `--ck-card`). |

## Media: kit, regla §1i y mouse

| # | Dónde | Hoy | Propuesta y motivo |
|---|---|---|---|
| 5 | `Ahora.tsx:76` (Dock de accesos) + `kit/estilos/14-piezas-galeria.css:54-57` | Los accesos son solo íconos. El nombre (`.ck-dock__t`) aparece solo con `hover` y `pointer: fine`, así que en el celular hay que adivinar qué abre cada ícono. Es lo que depende del mouse. | Con `pointer: coarse`, o siempre en el panel, mostrar el nombre debajo del ícono (texto de 0.65 rem, dos líneas como máximo), o usar chips con ícono y texto en una fila deslizable. Es una pieza del kit: primero se decide en `/kit`. |
| 6 | `Modulos.tsx:15-31, 41-45` | Las 5 gráficas de Explorar (métodos de pago, servicios, gastos, estudios, cómo agendan) son barras horizontales hechas a mano (`.dsh-hbar`): **no tienen 2D · 3D ni burbuja**, así que no cumplen §1i. El comentario dice «llega con dash-7», pero dash-7 ya está fusionado (`BarrasSeries horizontal` existe y lo usan Reportes, PACS e Inventario). | Cada una con `TarjetaGrafica` + `BarrasSeries horizontal`. Así se arregla también el punto 2 y se borran `.dsh-hbar`/`.dsh-mini` de dashboard-2.css. «Disponible en cuentas» no es una gráfica y se queda como está. |
| 7 | `Ahora.tsx:58`, `Cabecera.tsx:54`, `Modulos.tsx:24`, `PaginaInicio.tsx:62` | Hay información que solo se ve con `title=`, es decir, pasando el mouse: el detalle de cada alerta, el lema del perfil, el nombre completo de las barras cortadas («Resonancia ma…», «Tarjeta de créd…») y la lista del diagnóstico. En táctil no se puede leer. | El detalle de la alerta como segunda línea pequeña del chip. Los nombres completos van en la burbuja (punto 6). El lema, en el subtítulo. El diagnóstico, en una línea que se despliega (`Acordeon` del kit). |
| 8 | `dashboard.css:13-14` (cabecera fija `.dsh-cab`) | El fondo `var(--ck-bg, var(--ck-card))` pinta una franja opaca que no coincide con el fondo de Personalizar (aurora o vidrio). En oscuro se ve como una caja negra detrás del saludo y las pestañas; en claro, como un rectángulo más pálido. | Usar `.ck-vidrio` (o `background: color-mix(in srgb, var(--ck-bg) 70%, transparent)` con `backdrop-filter`) y que la transparencia empiece desde arriba. Que se vea pegada solo al hacer scroll, como la barra superior. |
| 9 | `Cabecera.tsx:84-89` + `dashboard.css:31-32` | «Ver como» son 5 `ck-btn` con su propio `.is-on`, que es una variante fuera del kit. A 320 px se cortan en el borde (fila deslizable sin el borde que se desvanece). | Es elegir 1 de 5: usar `PestanasGoo` pequeño, deslizable, con el borde que se desvanece del kit, y quitar el `.is-on` propio. |
| 10 | `Cuerpo.tsx:75` + `dashboard-2.css:54` | El estado de la cita sale con el texto crudo y `capitalize`: «En-Sala», «Confirmada». Los estados que no conoce se pintan todos como `info`. | Un mapa de estado → etiqueta y tono (el mismo de la Agenda): «En sala», «Confirmada», «No asistió»… |
| 11 | `kit/estilos/14-piezas-galeria.css:19` | `.ck-kpic__c.is-up/.is-down` usan `#059669` y `#dc2626` fijos: no se adaptan al oscuro. | `var(--ck-ok)` / `var(--ck-danger)`. |
| 12 | `kit/estilos/20-graficas.css:132` | `.ck-grafbarras .ck-alt { transform: scale(.92) }` achica el 2D · 3D por debajo de lo que se puede tocar con el dedo. | Quitarlo; si hace falta, usar la variante pequeña de `Alternar`. |

## Baja: cajas dentro de cajas y detalles

| # | Dónde | Hoy | Propuesta y motivo |
|---|---|---|---|
| 13 | `dashboard.css:82-83` (`.dsh-hoy__cifras div`), `dashboard-2.css:13` (`.dsh-cascada li`), `dashboard-tv.css:19` (`.dtv-cifras div`) | Hay cajas de fondo `--ck-soft` dentro de una `ck-card`: cajas dentro de cajas. | Cifras sin fondo, separadas por una línea (`border-inline-start`) o en una sola fila con tipografía grande. En la cascada, solo una línea arriba del total. |
| 14 | `MiPanel.tsx:38` | El ícono `grip-vertical` invita a arrastrar, pero no se puede (se ordena con ↑ ↓). | Quitar el asa o poner el número de orden. |
| 15 | `kit/graficas/BarrasSeries.tsx` (`PAL`) | De la segunda serie en adelante los colores son hex fijos (`#0ea5e9`, `#f59e0b`…). | Aceptable como paleta de datos. Si Carlos lo quiere, se derivan con `color-mix` del acento. |
| 16 | `configuracion/secciones/Metas.tsx:5, 24, 29` | Importa `pacs.css` de otra sección, usa `tinte="indigo"` fijo y `ck-lbl` (en otras partes, `ck-label`). | Las clases `cfg-inv-grid`/`cfg-sufijo` a un CSS común de Configuraciones; el tinte sigue la convención de las otras 83 tarjetas de Configuraciones (no se toca si Carlos lo aprueba así). Inasistencia con `step` 0.5 y sin `Math.round`. |
| 17 | `usuarios/ModalPanel.tsx` | Sin hallazgos de UI: usa `Modal`, `ck-select`, `Interruptor` y `ck-apilado`, y la lista se apila por debajo de 420 px. | — |

## Modo TV (`tv/PaginaPanelTv.tsx`, `dashboard-tv.css`)

| # | Dónde | Hoy | Propuesta |
|---|---|---|---|
| 18 | `PaginaPanelTv.tsx:46` | En oscuro, el logo `MARCA.logo` (letras oscuras) casi no se ve sobre el fondo. | `MARCA.logoBlanco` con `[data-theme=dark]`, o un `<picture>` con `prefers-color-scheme`. |
| 19 | `PaginaPanelTv.tsx:57` | Los puntos son `<i>`: en una pantalla táctil no se puede ir a una tarjeta; solo se cambia con las flechas del teclado. | Botones (≥ 44 px de área) con `aria-label` «Tarjeta n», o deslizar con el dedo. |
| 20 | `PaginaPanelTv.tsx:70` | «meta 5 %» se parte y el «%» queda solo en la última línea (1440 px). | Espacio que no se parte (` `) antes del % y `nf()` para la meta. |
| 21 | `PaginaPanelTv.tsx:73, 77` | Las gráficas solo están en 2D, sin `Alternar`. Tiene sentido porque la pantalla es de solo mirar y rota sola, pero es una excepción a §1i que Carlos tiene que confirmar. El alto se calcula una sola vez con `window.innerHeight`. | Que Carlos confirme la excepción (o que se muestre 3D girando lento). El alto con CSS (`50dvh`). |
| 22 | `dashboard-tv.css:11-12` | En la tarjeta «Hoy» queda el 60 % vacío (1440 px). | `align-content: center` y cifras más grandes cuando solo hay cifras. |

## Lo que cumple

- `PestanasGoo` en el período (deslizable en celular).
- `Alternar` para Citas · Dinero y Mías · Todas.
- `TarjetaGrafica` con 2D · 3D, «Girar» y la burbuja fijada en el pico en las gráficas de barras y de calor.
- `Modal` del kit en todos los modales.
- Estados de carga, de fallo por bloque y de «sin información».
- `@media (hover:hover)` en los efectos al pasar el mouse.
- Teclado en las gráficas.
- `prefers-reduced-motion`.
- Acento con `var(--ck-acc)` en todo `dashboard*.css` (los únicos colores fijos son los semánticos y la burbuja, que es oscura a propósito).
- Tus módulos: fila deslizable en el celular y cuadrícula desde 700 px.
- El modal Mi panel se ordena con botones, sin depender del mouse.
