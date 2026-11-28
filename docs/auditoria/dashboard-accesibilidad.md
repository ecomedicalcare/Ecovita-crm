# Dashboard · accesibilidad WCAG 2.2 AA — dash-8

Agente `auditor-accesibilidad`, 28-nov-2026, sobre `main` (4762d13). Revisión de código y contraste calculado con los
tokens de `03-ck-base.css` (acento por defecto `#0d9488`). Falta la pasada con Playwright + axe-core y solo teclado.

Alcance: `modulos/inicio/` (con `tv/`), `kit/graficas/`, `kit/estilos/20-graficas.css`, `usuarios/ModalPanel.tsx`,
`inicio/MiPanel.tsx` y las piezas del kit que usan (Modal, capas, Menu, Alternar, PestanasGoo).

## Alta
| # | Pantalla | WCAG | Evidencia | Arreglo |
|---|---|---|---|---|
| A1 | Todos los modales | 2.4.3, 2.1.2, 4.1.2 | `kit/Modal.tsx:81` `role="dialog"` sin `aria-labelledby`; `kit/capas.ts:22-42` no lleva el foco al modal ni lo atrapa. | `aria-labelledby`, foco inicial, trampa de Tab, `inert` en `#root`. |
| A2 | Ampliar gráfica | 2.1.1, 3.2.2 | Esc en `BarrasEstado.tsx:82`, `BarrasSeries.tsx:51`, `MapaCalor.tsx:58` sin `stopPropagation`; `capas.ts:13-18` cierra el modal a la vez. | `stopPropagation` con burbuja abierta; `capas.ts` respeta `defaultPrevented`. |
| A3 | Pantalla TV | 2.1.1, 3.2.1 | `tv/PaginaPanelTv.tsx:37-41`: las flechas de la gráfica también cambian de tarjeta. | Ignorar si `defaultPrevented` o el destino está en una gráfica. |
| A4 | Burbuja y Alternar | 1.4.3 | Blanco sobre `--ck-acc` = 3,74:1 en texto chico (`20-graficas.css:58-59`, `05-ck-paneles-formularios.css:151`). | Token `--ck-on-acc` (blanco o negro según luminancia). |

## Media
| # | Pantalla | WCAG | Evidencia | Arreglo |
|---|---|---|---|---|
| M1 | Barras 2D | 1.4.11 | Barra al 72 % = 2,53:1; fantasma 1,32:1 (`20-graficas.css:21-22`). | ≥ 85 % o borde del acento; fantasma con contorno punteado. |
| M2 | Calor con cifras | 1.4.3 | `.is-fuerte` blanco en claro = 2,19–3,74:1. | Blanco solo en oscuro. |
| M3 | Calor 2D | 1.4.1, 1.4.11 | Celda cero 1,05:1 contra la tarjeta. | Borde `--ck-line` en celdas cero; cifras visibles. |
| M4 | Burbuja | 4.1.3 | `BurbujaEstado.tsx:42` `role="status"` envuelve todo. | Una región oculta corta por gráfica. |
| M5 | Burbuja | 2.4.3 | Al cerrar, el foco cae al `body`. | Devolver el foco a la gráfica. |
| M6 | Cabecera fija | 2.4.11 | `.dsh-cab` tapa el foco (sin `scroll-padding-top`). | `scroll-padding-top`. |
| M7 | Período | 3.2.1 | Las flechas activan cada pestaña y «Más» abre el menú. | Activación manual o «Más» fuera del tablist. |
| M8 | Menú ⋯ | 2.4.3, 4.1.2 | `kit/Menu.tsx:95` no devuelve el foco; botones ⋯ sin `aria-haspopup`/`aria-expanded`. | Devolver el foco antes de la acción y atributos ARIA. |
| M9 | Mi panel | 2.4.6, 1.3.1, 4.1.3 | Interruptores «Mostrar» y «Subir/Bajar» sin nombre; foco perdido al deshabilitar. | Etiquetas con el nombre; mover foco; anunciar posición. |
| M10 | Textos de estado | 1.4.3 | Verde 3,77:1, ámbar 3,19:1, pendiente/pausa ~2,6:1, escala con `opacity .85`. | Mezcla de `08-impecable.css` §1 en claro; quitar opacidad. |
| M11 | TV: pausa | 2.2.2, 4.1.3 | Pausa con clic en cualquier parte, sin control visible ni aviso. | Botón Pausar/Reanudar 44 px con `aria-pressed` y `role="status"`. |

## Baja
| # | Pantalla | WCAG | Evidencia | Arreglo |
|---|---|---|---|---|
| B1 | Burbuja | 2.5.8 / regla 44 px | Cerrar 28 px, acción y Repetir 32 px; Alternar `scale(.92)`. | Área de 44 px en `pointer: coarse`. |
| B2 | TV: puntos | 1.3.1 | `<nav>` con `<i>` vacíos. | `aria-hidden` o botones con `aria-current`. |
| B3 | Movimiento | 2.3.3 | `data-motion="off"` no para la rotación ni varias animaciones. | Mirar también `dataset.motion`. |
| B4 | Gráficas | 1.3.1 | Textos de ejes leídos sueltos; flechas solo sobre barras visibles. | `aria-hidden` en ejes; decirlo en el `aria-label`. |
| B5 | Lo urgente / diagnóstico | 1.3.1 | Detalle solo en `title`. | `<small>` visible o `aria-describedby`. |
| B6 | Tus módulos | 2.5.3 | `aria-label` tapa los KPIs. | Quitarlo. |
| B7 | Panel principal | 4.1.3 | «Cargando…» sin región viva. | `role="status"`. |
| B8 | Burbuja por hover | 1.4.13 | Esc solo con foco en la gráfica. | Escucha de Esc mientras esté abierta. |

## Bien hecho
Alternar como radiogroup con foco itinerante, tablas equivalentes con `caption`, BotonIcono con etiqueta obligatoria,
movimiento reducido en burbuja/crecer/TV, 3D del calor con el valor en la altura, menú ⋯ que devuelve el foco con Esc.
