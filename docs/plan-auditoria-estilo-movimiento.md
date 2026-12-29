# Plan de auditoría de estilo y movimiento (Carlos, 29-dic-2026)

Carlos pidió (29-dic): «un plan de auditoría de estilo de la interfaz, de transición, de efecto al aparecer, entre otras
cosas que se usan». Este plan dice **qué se revisa, contra qué regla, cómo se mide, con qué agente y en qué orden**. No
cambia código: cada ronda `mov-N` sale en su propio PR.

Parte de lo ya hecho, para no repetirlo:

- **Auditoría del 27-dic** (`docs/auditoria/informes/2026-12-27-interfaz.md` y su anexo, PR #619 y #620): 63/100. Sus
  tandas S y M quedaron aplicadas (tema automático, sin fundido entre módulos, aparición de 0,28 s, error con Reintentar,
  `sinMovimiento()`, tokens `--ck-dur-*`, foco al h1, una sola pieza `Cargando`, goo táctil mejorado).
- **Lentitud del Dashboard** (PR #633 y #636): filtro goo solo en movimiento, margen animado con `transform`, telón más
  corto (`lib/telon.ts`), Explorar en cuadrícula y menú que arranca en ~270 ms.

Lo que esta auditoría agrega: **el inventario completo de cada efecto que usa el CRM**, un **catálogo oficial de
movimiento** en el kit, la **medición pantalla por pantalla** y una **regla en el CI** para que no vuelva a crecer.

**Estado (29-dic):** mov-0, mov-1 y mov-5 hechos y la 1.ª tanda S de mov-4 en el kit; informe en
`docs/auditoria/informes/2026-12-29-movimiento.md`. Hechos también: Eco en reposo (#644), `transition-all` 49→3 y
tiempos a tokens (#645), barras de avance con la pieza `Relleno` del kit y 0 animaciones de JS sin guarda. Quedan a
propósito: el submenú del marco (max-height) y los tramos del pie de Agenda (flex). 16 `@keyframes` de módulo
que copiaban una del kit ya usan la del kit, más 12 iguales entre sí (169→143). Luego (6.ª ronda): utilidades `dur-control`/`dur-panel`/`dur-entrada` en lugar de
`duration-100…300` (98 usos) y 4 adornos infinitos (ilustración, carnet, ficha, latido) con vueltas contadas. Cierre
(mov-6) con el antes/después en el informe. mov-2 hecho (MOT y VIS, sus S arreglados); quedan sus M y el resto de
`@keyframes` de módulo.

## 1. Línea base (medida en `main`, 29-dic)

| Dato | Hoy | Meta |
|---|---|---|
| `@keyframes` en el CRM | 169 en 43 hojas (Médico-legales 21, kit-piezas 15, animaciones globales 15, Agenda cierre 9, Pacientes 8, Agenda TV 8) | solo las del catálogo (≈ 15–20) |
| Animaciones `infinite` en CSS | 25 | solo cargas y lo que Carlos apruebe como identidad |
| Duraciones distintas escritas a mano en CSS | 62 | 0 fuera de `--ck-dur-*` |
| Usos de los tokens `--ck-dur-control/panel/entrada` | 3 | todos |
| `transition-all` / `transition: all` | 37 | 0 |
| Transiciones de `width`, `height`, `top`, `left`, `margin` o `padding` | 8 | 0 (solo `transform` y `opacity`) |
| Duraciones de Tailwind en `.tsx` | 200 (28), 150 (20), 300 (18), 500 (7), 400 (4), 1000 (3) | las 3 del token |
| `animate-pulse` / `animate-spin` sueltos | 37 / 9 | solo dentro de `Cargando` y `EsqueletoModulo` |
| Archivos con `backdrop-blur` / `backdrop-filter` | 23 | los del vidrio del kit |

Las cifras se repiten con el script de la fase mov-0, que también cuenta lo que este grep no ve.

## 2. Qué se audita: los efectos que usa el CRM

**A. Movimiento**

1. **Entrada al CRM:** telón (`lib/telon.ts`), pulso de entrada, red neuronal que aparece.
2. **Aparición de pantalla:** fundido de 0,28 s (`kit/estilos/ecovita/aparicion.css`), escalonado de tarjetas
   (`plantilla-pagina.css`) y aparición al hacer scroll (`useAlVer`, `IntersectionObserver` en Explorar, Notas, Evaluación).
3. **Cambio de módulo:** precarga, barra de progreso, esqueleto y foco al título (sin View Transition desde el 27-dic).
4. **Cambio de tema:** la gota con View Transition (`kit/temaGota.ts`, 640 ms) y el cambio automático.
5. **Navegación dentro del módulo:** `PestanasGoo` (efecto líquido, `kit/goo/movimiento.ts`), `Alternar`, riel del menú
   lateral (filtro `url(#crmRail)`), menú colapsado y flotante, menú del celular.
6. **Capas:** modales, hojas (Sheet), menús ⋯, popovers, Ctrl+K, toasts (`animate-in/out` de Radix y del kit).
7. **Datos:** cifras que cuentan, gráficas Chart.js (entrada, 2D ↔ 3D, burbuja de estado), barras, mapas de calor.
8. **Estados:** esqueleto, `Cargando`, giros, avisos de error y de sin conexión.
9. **Microinteracciones:** hover, presión y foco de `ck-btn`, interruptores, casillas, chips, filas, arrastre de la
   Agenda, firma, scroll hint.
10. **Movimiento continuo:** red neuronal, orbe de Eco, `PuntoLuz`, halo e ícono del título, relojes de Médico-legales,
    Agenda TV, kiosco de ponche.
11. **Animaciones propias de módulo:** `animate-pac-*`, `tiembla`, `sellar`, `zafa-pop`, `tarea-aviso`, `crecer`…

**B. Estilo**

1. Tokens de color, paleta de Personalizar y acento (`var(--ck-acc)`, `usePaleta()`), claro y oscuro.
2. Vidrio, sombras (`--elev-1/2/3`), radios (exterior = interior + relleno) y bordes.
3. Letra y jerarquía (un h1, escala, cifras tabulares).
4. Espaciado 8/16/24 y densidad de Personalizar.
5. Homogeneidad: cada pieza igual en cada módulo, solo cambia el acento.
6. Carga visual: cuántas cosas se mueven o brillan a la vez.

## 3. Reglas contra las que se mide

Mandan `CLAUDE.md`, `docs/sistema-ecognia.md`, `docs/marca-ecognia.md` §10, `docs/plan-css-propio.md` §6 (R1–R14) y
`docs/reglas-espaciado.md`. Para el movimiento, estas son las reglas de la auditoría (código `MOV`):

| Código | Regla |
|---|---|
| MOV-1 | Duraciones solo con `--ck-dur-control` (150), `--ck-dur-panel` (250) y `--ck-dur-entrada` (280). Nada pasa de 400 ms salvo el telón y la gota. |
| MOV-2 | Una sola curva: `--ck-ease`; la salida usa la curva de salida del kit y dura menos que la entrada. |
| MOV-3 | Solo se animan `transform` y `opacity` (y `filter` solo mientras se mueve). Nunca tamaño, posición ni márgenes. |
| MOV-4 | Una sola entrada por pantalla: el contenido que ya llegó no espera a un escalonado. El escalonado tiene tope de 4 piezas y 40 ms entre ellas. |
| MOV-5 | Respuesta visible en menos de 100 ms a cada toque, clic o tecla. |
| MOV-6 | «Reducir movimiento» del sistema y Movimiento apagado de Personalizar llegan a todo, incluido lo que anima JS (`sinMovimiento()`), con fundido corto o nada. |
| MOV-7 | Nada infinito, salvo una carga en curso y la identidad aprobada (red, orbe). Lo continuo se pausa fuera de la vista, con la pestaña oculta y con una ventana emergente abierta. |
| MOV-8 | En reposo la CPU no pasa del 10 % en celular lento y la pantalla sostiene 60 cuadros por segundo al moverse. |
| MOV-9 | Nada depende del hover en táctil; el foco del teclado se ve igual que el hover. |
| MOV-10 | Sin saltos: CLS < 0,05 por pantalla; el esqueleto tiene la forma del contenido; sin destello de tema. |
| MOV-11 | Las animaciones viven en el kit. Ningún módulo define `@keyframes` ni duraciones propias. |
| MOV-12 | El mismo gesto se siente igual en todos los módulos (abrir un modal, cambiar de pestaña, guardar). |

## 4. Rondas

Cada ronda: rama `modulo/mov-N`, PR con fusión automática, `npm run verificar`, `guardian-espaciado` si toca pantallas
y `perfeccionador-ecognia` en modo construir al empezar y revisar al cerrar.

### mov-0 · Inventario automático (S)

- Script `tools/auditoria/inventario-movimiento.mjs`: recorre CSS y `.tsx` y lista cada efecto con archivo, línea,
  propiedad animada, duración, curva, si es infinito, si respeta `sinMovimiento()` / `data-motion` y en qué módulo vive.
- En el navegador, con Playwright, `document.getAnimations()` en cada ruta para ver lo que de verdad corre (CSS, Web
  Animations y lo de JS) y cuántas animaciones siguen vivas en reposo.
- Salida: `docs/auditoria/movimiento-inventario.md` y `movimiento-base.json` (la tabla del §1 con cifras exactas).

### mov-1 · Catálogo oficial de movimiento (S, se le muestra a Carlos)

- Lista cerrada de efectos del kit, cada uno con nombre, duración, curva, propiedad y versión reducida: aparición de
  pantalla, escalonado, modal, hoja lateral, menú / popover, toast, pestaña goo, `Alternar`, cifra que cuenta, entrada de
  gráfica, esqueleto, gota del tema, telón, presión de botón, foco.
- Sección «Movimiento» en `/kit` que reproduce cada uno, con el interruptor de Movimiento y de reducir movimiento, para que
  Carlos los vea en su Mac y en su teléfono.
- Cada efecto propio de módulo del inventario se marca: **pasa a uno del catálogo**, **se borra** o **se propone como
  nuevo** del kit. Entra en la aprobación permanente (25-dic): se aplica y se le informa con antes y después.

### mov-2 · Medición pantalla por pantalla (M, solo lee y mide)

Con datos ficticios (usuario e2e), las rutas del menú, a 320, 390, 768, 1024, 1366 y 1920 px, claro y oscuro, 5 paletas,
densidad, CPU normal y 4×, red lenta, Movimiento apagado y `prefers-reduced-motion`:

| Medida | Cómo |
|---|---|
| Tiempo hasta el contenido y hasta la última animación | `PerformanceObserver` + `getAnimations()` |
| Saltos (CLS) | `layout-shift` |
| Cuadros por segundo al abrir el menú, un modal, cambiar de pestaña y hacer scroll | `requestAnimationFrame` |
| CPU en reposo 10 s | traza de Chrome (`tools/rendimiento/medir.cjs`) |
| Tareas largas y recálculos de estilo | `longtask` y traza |
| Respuesta al toque | evento → primer cuadro distinto |
| Lo que sigue animando con Movimiento apagado | `getAnimations()` + capturas |

Agentes, en paralelo y con las capturas tomadas una sola vez (`/auditar`):

- `auditor-microinteracciones-motion` (MOT): duraciones, curvas, propiedades, reducir movimiento, < 100 ms.
- `auditor-precarga` (PRE): cambio de módulo y precarga.
- `auditor-estados` (EST): esqueletos, cargas y avisos.
- `auditor-marco` (MAR): telón, menú, encabezado, tema y Personalizar.
- `auditor-modo-oscuro` (OSC) y `auditor-tokens-paleta` (TOK): estilo en claro, oscuro y cada paleta.
- `auditor-carga-visual` (VIS): cuánto se mueve y brilla a la vez.
- `auditor-homogeneidad` (HOM): el mismo gesto igual en cada módulo.
- `auditor-tipografia-jerarquia` (TIP) y `auditor-layout-espaciado` (LAY): estilo de cada pantalla.
- `auditor-accesibilidad`: foco, anuncios y movimiento reducido.
- `auditor-graficas` (GRA): entrada de gráficas, 2D ↔ 3D y burbuja.
- `auditor-rendimiento`: CPU en reposo y cuadros por segundo.

Cada hallazgo lleva la regla `MOV-n` (o la de estilo) que rompe, la pantalla, la medida y el arreglo con su tamaño S, M o L.

### mov-3 · Informe y puntaje (S)

`auditor-orquestador` une duplicados, puntúa de 0 a 100 por área (Crítico −10, Importante −3, Mejora −1) y por módulo,
compara con el 27-dic (63/100) y propone tandas. Salida en `docs/auditoria/informes/AAAA-MM-DD-movimiento.md` y un resumen
para Carlos en la carpeta del proyecto con capturas y videos cortos de antes.

### mov-4 · Correcciones por tandas (S → M → L)

Orden fijo, una tanda por PR, cada una con su medida antes y después:

1. **S, lo que se nota:** `transition-all` y transiciones de tamaño o posición a `transform`/`opacity`; duraciones sueltas a
   los tokens; salidas más cortas que las entradas; lo que no respeta Movimiento apagado.
2. **M, la base:** catálogo del kit aplicado en modales, hojas, menús y toasts; escalonado único; esqueleto con la forma de
   cada módulo (SKE-003, pendiente del 27-dic); tema con una sola fuente de verdad (MAR-003); color por tipo en oscuro
   (OSC-008); objetivos táctiles de 48 px (MAR-005).
3. **L, la limpieza:** borrar los `@keyframes` de módulo y dejar los del catálogo (HOM-006); un solo movimiento continuo
   por pantalla (HOM-010); riel del menú y `PuntoLuz` sin forzar estilos al abrir el menú (pista del PR #636); colores
   fijos a tokens (OSC-015) junto con las rondas `twm-*`.

Cada tanda que toque pantallas pasa su CSS viejo a Tailwind y `npm run css-tope` tiene que bajar.

### mov-5 · Regla en el CI (S)

- `npm run lint-movimiento` (dentro de `lint-css`): falla con una duración escrita a mano fuera de los tokens,
  `transition-all`, transición de propiedades de tamaño o posición, `@keyframes` en `modulos/` o en hojas de módulo, y
  `infinite` fuera de la lista permitida.
- Contador que solo baja, como `css-tope`, para lo que quede viejo hasta que se limpie.

### mov-6 · Cierre (S)

- Repetir mov-2 y dejar la tabla antes/después en el informe.
- `probador-botones` en las pantallas tocadas y `npm run auditar-kit` sin ✗.
- Video corto para Carlos de lo que cambió y prueba en su Mac y en su teléfono.

## 5. Lo que ya decidió Carlos (no se reabre)

- Sin fundido (View Transition) entre módulos (27-dic). La gota del tema sí lo usa.
- El efecto líquido de `PestanasGoo` se conserva y se mejora, no se quita (27-dic).
- La densidad no cambia las tarjetas; las áreas de Configuración van con el acento (27-dic).
- La identidad se conserva: red, vidrio, islas, sombras, degradado e íconos (`docs/plan-rendimiento.md`); la red solo se
  pausa con una ventana emergente abierta.
- Gráficas de barras y mapas de calor con `Alternar` 2D · 3D y burbuja de estado.
- La cabecera de ficha en Médicos y Perfil y el ancho de Apps son diseño aprobado.

## 6. Trampas al medir

- El equipo de prueba no tiene GPU: los milisegundos salen inflados; valen las comparaciones en la misma máquina.
- Aceptar el aviso de Términos del usuario e2e: su ventana pausa la red y falsea el reposo.
- Esperar 10 s tras cargar (pulso de entrada) antes de medir reposo.
- Postgres local: `pg_ctlcluster 16 main start` y rol `eco/eco` antes de `tools/auditoria/levantar.sh`.
- Los auditores que prueban Personalizar simulan `/api/preferencias` (el usuario e2e es compartido).
