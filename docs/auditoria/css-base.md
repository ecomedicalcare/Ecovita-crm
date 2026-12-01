# Línea base del CSS · ronda tw-0 (1-dic-2026)

> Plan: `docs/plan-css-propio.md`. Esta ronda **solo mide**: no cambia ningún estilo.
> Se regenera con `node tools/auditoria/css-inventario.mjs --md`; la línea base para el candado R6 está en
> `docs/auditoria/css-base.json` (`--base` la reescribe, `--tope` falla si algo sube).

## 1. Cómo se midió
- **`tools/auditoria/css-inventario.mjs`** (+ `css-escaneo.mjs`) recorre las 244 hojas de `apps/web/src` y todos los
  `.ts`/`.tsx`. Cuenta líneas, colores hex, `!important`, `@media` y sus cortes, variables declaradas, clases definidas
  por capa y qué hojas importa cada módulo y qué piezas del kit usa.
- **Graphify** (`graphifyy`, modo `--code-only`: análisis local del árbol sintáctico, **sin enviar nada a ninguna API**)
  mapeó `apps/web/src` en la sesión (7 230 nodos, 21 326 aristas, 255 comunidades). No modela CSS, así que sirvió para
  las dependencias entre TS/TSX: `@/kit` es el segundo nodo más importado (691), después de `@ecovita/shared` (704).
  El grafo quedó en la sesión, no en el repo (traspaso §7).
- **Diferencias con la tabla §1 del plan (30-nov):** ahora hay 244 hojas y 24 580 líneas (eran 241 y ≈ 24 100). Cuento
  3 289 hex porque incluyo las 3 hojas sueltas (`index.css`, `marco/personalizar/*`) y los hex dentro de `color-mix`,
  degradados y sombras. `!important` coincide (496).
- «Sin uso aparente» = la clase no aparece como palabra en ningún texto de TS/TSX. Puede fallar con clases armadas por
  partes (`` `ck-${x}` ``) o con reglas que apuntan a etiquetas: **se confirma con capturas antes de borrar** (R9).

## 2. Resultados
#### Por capa
| Capa | Hojas | Líneas | Hex | !important | @media |
|---|--:|--:|--:|--:|--:|
| php-variables | 1 | 215 | 55 | 0 | 0 |
| php-global | 23 | 4560 | 171 | 157 | 25 |
| php-marco | 24 | 3995 | 500 | 83 | 61 |
| kit | 20 | 1526 | 201 | 27 | 65 |
| ecovita | 48 | 4257 | 716 | 74 | 186 |
| kit-modulos | 15 | 551 | 50 | 2 | 19 |
| modulo | 110 | 9275 | 1569 | 150 | 424 |
| otra | 3 | 201 | 27 | 3 | 6 |
| **Total** | 244 | 24580 | 3289 | 496 | 786 |

#### Cortes de @media más usados
640 px (49) · 1100 px (26) · 760 px (25) · 560 px (24) · 900 px (24) · 700 px (20) · 480 px (18) · 768 px (18) · 420 px (16) · 520 px (15) · 600 px (12) · 860 px (12) · 720 px (11) · 980 px (8) · 767 px (7) · 1024 px (6) · 1200 px (5) · 300 px (4) · 479 px (4) · 991 px (4)

#### Variables
Nombres únicos: 588 (--ck-* 27, --eco-* 15, otras 546). Declaraciones: --ck-* 75, --eco-* 145, otras 1297.

#### Selectores del PHP
Clases definidas en global/ y marco-*: 588; nombradas en el código TS/TSX: 208; sin uso aparente: 380.

#### Clases definidas en más de una capa: 232
`.crm-ico` (ecovita, kit, kit-modulos, modulo, otra, php-global, php-marco) · `.ck-btn` (ecovita, kit, kit-modulos, modulo, php-global) · `.ck-chip` (ecovita, kit, kit-modulos, modulo, php-global) · `.ck-fila` (ecovita, kit, kit-modulos, modulo, otra) · `.ck-iconbtn` (ecovita, kit, kit-modulos, modulo, php-global) · `.crm-sidebar` (ecovita, kit, modulo, php-global, php-marco) · `.ck-actions` (ecovita, kit, kit-modulos, modulo) · `.ck-chips` (ecovita, kit, kit-modulos, modulo) · `.ck-code` (ecovita, kit, kit-modulos, modulo) · `.ck-field` (ecovita, kit, kit-modulos, modulo) · `.ck-filas` (kit, kit-modulos, modulo, otra) · `.ck-goo` (ecovita, kit, kit-modulos, php-marco) · `.ck-input` (ecovita, kit, kit-modulos, modulo) · `.ck-page` (ecovita, kit, modulo, php-marco) · `.ck-tag` (ecovita, kit, kit-modulos, modulo) · `.crm-content-header` (ecovita, kit, php-global, php-marco) · `.crm-main-content` (kit, modulo, php-global, php-marco) · `.c-num` (ecovita, kit, modulo) · `.ck-acts` (ecovita, kit, modulo) · `.ck-alt` (ecovita, kit, modulo) · …

#### Por módulo
| Módulo | TS/TSX | Líneas TSX | Piezas del kit | Hojas | Líneas CSS | Hex | !important |
|---|--:|--:|--:|--:|--:|--:|--:|
| medicolegal | 37 | 2446 | 19 | 13 | 2385 | 336 | 45 |
| agenda | 59 | 4702 | 22 | 20 | 1335 | 158 | 30 |
| pacs | 94 | 5471 | 31 | 20 | 1145 | 159 | 23 |
| pacientes | 47 | 4171 | 23 | 13 | 1088 | 250 | 11 |
| configuracion | 73 | 4945 | 20 | 17 | 997 | 264 | 16 |
| evaluaciones | 57 | 3846 | 28 | 10 | 910 | 179 | 7 |
| certificados | 41 | 2957 | 22 | 5 | 715 | 207 | 9 |
| tareas | 15 | 1499 | 11 | 10 | 668 | 84 | 1 |
| historia | 31 | 2804 | 29 | 4 | 514 | 89 | 21 |
| login | 19 | 1918 | 3 | 4 | 505 | 80 | 3 |
| usuarios | 15 | 1301 | 15 | 4 | 349 | 23 | 1 |
| docmed | 23 | 1536 | 16 | 5 | 296 | 78 | 2 |
| reporte-salud | 23 | 1230 | 19 | 2 | 294 | 40 | 6 |
| inicio | 15 | 1204 | 23 | 3 | 289 | 2 | 1 |
| inventario | 33 | 2015 | 33 | 3 | 262 | 34 | 3 |
| contabilidad | 19 | 1138 | 13 | 5 | 247 | 52 | 17 |
| items | 27 | 1536 | 18 | 4 | 245 | 31 | 15 |
| ventas | 27 | 1604 | 15 | 5 | 223 | 48 | 7 |
| empresas | 11 | 680 | 14 | 2 | 213 | 17 | 2 |
| medicos | 23 | 1440 | 23 | 3 | 205 | 29 | 0 |
| perfil | 30 | 1856 | 12 | 4 | 205 | 24 | 0 |
| plantillas | 14 | 882 | 12 | 3 | 197 | 30 | 3 |
| notas | 24 | 1490 | 21 | 3 | 195 | 50 | 0 |
| pos | 23 | 1274 | 13 | 2 | 171 | 3 | 0 |
| vademecum | 10 | 629 | 16 | 2 | 168 | 17 | 3 |
| reportes | 13 | 901 | 16 | 1 | 153 | 30 | 1 |
| gastoexpress | 7 | 433 | 9 | 1 | 92 | 12 | 3 |
| tesoreria | 13 | 780 | 12 | 2 | 92 | 18 | 2 |
| compras | 6 | 337 | 11 | 2 | 91 | 11 | 2 |
| certificacion | 4 | 128 | 5 | 1 | 43 | 10 | 0 |
| seguros | 8 | 401 | 11 | 1 | 43 | 0 | 0 |
| contactos | 6 | 314 | 10 | 1 | 40 | 13 | 7 |
| migracion | 4 | 257 | 6 | 2 | 23 | 9 | 0 |
| ayuda | 2 | 188 | 5 | 1 | 3 | 0 | 0 |
| legal | 1 | 62 | 2 | 1 | 3 | 0 | 0 |
| kit | 9 | 696 | 53 | 0 | 0 | 0 | 0 |

#### En el código de modulos/
style={{…}}: 577 · hex en .tsx: 444 · clases arbitrarias de Tailwind (x-[…]): 0

## 3. Lo que dicen los números
1. **Un tercio del CSS es herencia directa del PHP** (8 770 líneas en `global/`, `marco-*` y `01-variables`). De sus 588
   clases, **solo 208 se nombran en el código**. Hay 7 hojas con **0 clases en uso** (`11-animations`, `13-buttons`,
   `14-forms-parte1`, `15-modals-parte1`, `17-dropdowns`, `18-sweetalert-*`): unas 1 600 líneas candidatas a borrarse
   pronto, previa comparación de capturas. Las que sí viven son el marco: menú lateral, cabecera, pie y vidrio.
2. **Las mismas clases se definen en varias capas** (232, sin contar modificadores `is-*`/`active`/`open`). Las piezas
   centrales del kit son las más pisadas: `.ck-btn`, `.ck-chip`, `.ck-iconbtn` y `.crm-ico` se redefinen en 5 a 7 capas.
   Es la causa directa de «contenedores y alturas que no cuadran» y de los `!important`.
3. **588 variables con nombre distinto**, de las que solo 27 son `--ck-*` y 15 `--eco-*`: el resto (546) son del PHP o
   locales de un módulo. R1 las reduce a un solo bloque `@theme`.
4. **Ninguna escala de cortes**: 20 valores distintos con 4 usos o más (640, 1100, 760, 560, 900, 700, 480, 768…).
   Pasan a `xxs` (< 300), `xs` (360), `sm` 640, `md` 768, `lg` 1024, `xl` 1280 y `2xl` 1536. Los 1100, 900 y 760 se
   acercan a `lg`/`md` y hay que revisarlos pantalla por pantalla.
5. **En los módulos, el CSS está tanto en hojas (110, 9 275 líneas) como en el TSX**: 577 `style={{…}}` y 444 hex en
   `.tsx`. Clases arbitrarias de Tailwind (`x-[…]`): 0, así que R3 empieza limpio.
6. **Las piezas del kit ya concentran el uso**: `Icono` 541, `Boton` 350, `toast` 254, `BotonIcono` 131, `Modal` 127,
   `confirmar` 106, `Interruptor` 93, `Alternar` 78, `Vacio` 64, `PestanasGoo` 44, `Paginacion` 29, `Panel` 22,
   `Autocompletar` 21. **Si estas 13 piezas se rehacen por dentro con Tailwind + Radix sin cambiar su API, casi todo el
   CRM cambia de sistema sin tocar los módulos.** Es la palanca más grande del plan.

## 4. Orden de migración propuesto
| Paso | Qué | Peso hoy | Por qué en este orden |
|---|---|---|---|
| tw-1 | Tokens shadcn ↔ `--ck-*`, acento con `color-mix`, `--primary-foreground`, variantes `dark`/`xs`/`xxs` | `01-variables` + `02-variables-tema` + `index.css` | Todo lo demás depende de los tokens |
| tw-2 | `components/ui` (Radix) y **las 13 piezas de arriba reescritas por dentro con la misma API** | 1 526 líneas de `kit/` + parte de `global/` | Mayor efecto con menor riesgo: los módulos no se tocan |
| tw-2b | Borrar las hojas del PHP con 0 clases en uso (§3.1), con capturas antes y después | ≈ 1 600 líneas | Limpieza sin riesgo de diseño |
| tw-3 | Piezas propias (`PestanasGoo` goo, `Alternar`, gráficas, `PadFirma`) e `Icono` → lucide | `06-ck-animaciones-goo`, `20-graficas` | Dependen de tw-2 |
| tw-3b | Marco: menú lateral, cabecera, pie y vidrio | `marco-*` (3 995 líneas, 500 hex) | Es lo que más clases vivas del PHP tiene |
| tw-4 | **Agenda** (piloto) | 1 335 líneas · 20 hojas · 30 `!important` | Pedido de Carlos; el segundo módulo más pesado |
| tw-5 | **Dashboard** (`inicio`) | 289 líneas · casi sin hex | Liviano; estrena los patrones de 21st |
| tw-6… | El resto en el orden de `docs/modulos/README.md`; dentro de cada fase, primero los livianos | ver tabla «Por módulo» | Medicolegal (2 385), PACS (1 145), Pacientes (1 088) y Configuración (997) son los grandes: cada uno en 2 o más rondas |
| tw-fin | Borrar `global/`, `marco-*`, `01-variables`, `copiar-css.mjs` y el diccionario de íconos | — | Cuando el inventario de esas capas llegue a 0 |

## 5. Candado (R6)
- `node tools/auditoria/css-inventario.mjs --tope` compara con `css-base.json` y falla si suben las líneas de CSS viejo,
  los hex, los `!important`, las líneas del PHP, los `style={{…}}`, los hex en `.tsx`, las clases arbitrarias o si
  aparece una hoja nueva en `modulos/`. Las hojas de `components/` y `estilos/` (el sistema nuevo) no cuentan como CSS
  viejo; sus `!important` sí.
- **Todavía no está en el CI**: la otra cuenta sigue migrando módulos con el sistema actual y el candado le pondría los
  PR en rojo. Ver la decisión 5 en §6.

## 6. Decisiones para Carlos (respondidas el 1-dic-2026: sí a las 5; ver `docs/plan-css-propio.md` §8)
1. ¿Se confirma **shadcn/ui (Radix)** como base de las primitivas, en lugar de seguir con el kit propio?
2. ¿Se aprueba la regla **«el acento solo en acciones e indicadores, nunca en texto de lectura»** (R7)?
3. **Fuente:** ¿la actual del CRM o Plus Jakarta Sans (la del componente de 21st)?
4. **Orden:** ¿tw-1 → tw-2 (13 piezas con la misma API) → tw-2b (borrar el PHP sin uso) → tw-3 → marco → Agenda →
   Dashboard → resto, como en §4?
5. **Candado en el CI:** ¿se activa `--tope` ya (la otra cuenta tendría que dejar de sumar CSS desde hoy) o al empezar
   tw-4, cuando haya piezas nuevas para usar?
