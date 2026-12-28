# Plan · CSS propio de Ecognia (pedido de Carlos, 30-nov-2026)

> **Orden y fases (9-dic-2026):** este plan se trabaja dentro de `docs/plan-ui-por-modulo.md`, que manda en el orden.
> Aquí queda el detalle de cómo migrar a Tailwind (reglas R1–R14, fases A–D y lo ya hecho); la fase C (módulos) es la fase M1 de cada módulo.

> **Estado:** aprobado por Carlos (1-dic-2026, las 5 decisiones de §8). Rondas `tw-N`, cada una en su PR.
> **Hecho:** tw-0 (PR #244: inventario y línea base) · tw-1 (PR #245: tokens, `cn()`, `components.json`, candados) ·
> tw-2a (PR #246: 19 primitivas, muestra en `/kit`, choques de nombres resueltos) · tw-2b-1 (botón con degradado 3D;
> `Boton` del kit por dentro con `Button`). **Desde el 1-dic: migración total desde cero (§11).**
> **Decisión de Carlos (1-dic-2026):** se hace «como se debió hacer desde un principio»:
> - **Tailwind CSS v4 + componentes React al estilo shadcn/ui** (`components/ui`), lo que asume el prompt de 21st (§5);
> - nada de la mezcla de hojas sueltas sin lógica.
>
> **Meta:** que Ecognia tenga un solo sistema de estilos, suyo y sin la herencia del CRM PHP:
> - utilidades de Tailwind ligadas a un solo juego de tokens;
> - primitivas accesibles en `components/ui`;
> - el oscuro y Personalizar como variables, no como parches;
> - cero reglas que se pisen.
>
> **Arranque:** en un chat nuevo, con **Graphify** instalado para mapear el código (§6).

## 1. Lo que hay hoy (medido el 30-nov)
| Capa | Archivos | Líneas | Origen |
|---|---|---|---|
| `kit/estilos/01…20` (tokens y piezas del kit) | 21 | 1 720 | `01-variables` es copia del PHP; el resto es propio |
| `kit/estilos/global/` (reset, botones, modales…) | 23 | 4 537 | **Copia del PHP tal cual** (`tools/copiar-css.mjs`) |
| `kit/estilos/marco-base`, `marco-header`, `marco-footer`, `marco-vidrio` | 24 | 3 971 | Copia del PHP más ajustes |
| `kit/estilos/ecovita/` (una hoja por módulo, paletas, Personalizar) | 48 | 4 209 | Propio |
| `kit/estilos/modulos/` | 15 | 536 | Propio |
| CSS dentro de `apps/web/src/modulos/` | 110 | 9 165 | Propio, por módulo |
| **Total** | **241** | **≈ 24 100** | |

Además:
- **2 760 colores fijos** (hex) y **496 `!important`**;
- **3 juegos de variables** que conviven: las unas 168 del PHP (`--sidebar-*`, `--shadow-*`, `--font-*`), `--eco-*` de
  la paleta y `--ck-*` del kit;
- **unas 791 reglas `@media`** sin una escala única: los cortes más usados son 640, 1100, 760, 560, 900 y 700;
- Tailwind v4 cargado pero casi sin uso.

**Consecuencias que ya se ven** (las mismas que marcó Carlos en la Agenda, el 30-nov):
- textos pintados con el acento donde no van;
- contraste bajo en oscuro con ciertas paletas;
- contenedores y alturas que no cuadran porque dos capas les dan medidas distintas;
- arreglos con `!important`.

## 2. Hacia dónde (con Tailwind y shadcn)
1. **Tokens con nombres de shadcn, alimentados por los nuestros.**
   - En `index.css`, `@theme inline` declara `--background`, `--foreground`, `--card`, `--muted`, `--muted-foreground`,
     `--border`, `--input`, `--ring`, `--primary`, `--primary-foreground`, `--destructive` y `--accent`.
   - Cada uno apunta a un `--ck-*`. Personalizar (`data-pal`, `data-density`, `data-glass`) y el oscuro
     (`[data-theme=dark]`, con `@custom-variant dark`) solo cambian variables, así que todo `bg-card` o `text-foreground`
     se adapta solo.
   - **Escala del acento derivada de uno solo**, como hace el componente de 21st con `color-mix`: `--acc-950`, `800`, `700`,
     `600`, `400` y `100`. Más **`--primary-foreground`** calculado para que el texto sobre el acento siempre se lea. Esto
     corrige de raíz lo que Carlos vio en la Agenda (texto celeste sin contraste).
   - **Regla de oro:** el acento va en acciones e indicadores (botón principal, pestaña activa, foco, enlaces). El texto de
     lectura es `text-foreground` o `text-muted-foreground`.
2. **`apps/web/src/components/ui/`** para las primitivas, con el CLI de shadcn: `components.json` (alias `@/components`,
   `@/lib/utils`) y `cn()` = `clsx` + `tailwind-merge`.
   - Se instalan solo las que hacen falta: Button, Card, Dialog, Sheet (panel lateral), Tabs, Input, Textarea, Select,
     Checkbox, Switch, RadioGroup, Badge, Tooltip, Popover, DropdownMenu, Table, Skeleton, Sonner (toasts) y Command
     (Ctrl+K).
   - Se estilan con nuestros tokens. Son Radix: foco, teclado y ARIA ya resueltos.
   - Las piezas propias que no existen en shadcn se reescriben como componentes Tailwind en `components/ecognia/`:
     `PestanasGoo` (liquid), `Alternar`, `PulsoDinero`, gráficas 2D·3D con su burbuja, `PadFirma` y `LineaTiempo`.
3. **Íconos:** `lucide-react`. El diccionario propio (434 íconos) ya usa nombres de Lucide, así que `<Icono n="…"/>` pasa
   a envolver Lucide y se borra el JSON.
4. **Movimiento:** `motion` (antes framer-motion) para las pastillas que se deslizan (`layoutId`), la entrada de tarjetas,
   los contadores y el arrastre del kanban.
   - Siempre con `MotionConfig reducedMotion="user"` y `data-motion` de Personalizar.
   - Se carga con su pantalla, no en la carga inicial: hay que respetar el presupuesto de peso de 300 KB de JS.
5. **Un módulo = TSX con clases de Tailwind y primitivas de `components/ui`.** Ninguna hoja `.css` nueva por módulo.
   Solo quedan en CSS los tokens, la base, las animaciones con `@keyframes` y lo que Tailwind no expresa (container
   queries complejas, el goo SVG).
6. **Escalas:** las de Tailwind (espaciado de 4 px, `rounded-*`, `text-*`) y los cortes `sm`, `md`, `lg`, `xl` y `2xl`, más
   unas variantes propias `xs:` (≥ 360) y `xxs:` (< 300) para los equipos de 240 a 300 px que exige `CLAUDE.md`.
7. **Candados:**
   - `prettier-plugin-tailwindcss` para ordenar las clases;
   - una regla de ESLint que prohíbe colores fijos (`bg-[#…]`) y `style={{color…}}` en `modulos/`;
   - `tools/auditoria/css-inventario.mjs --tope` en el CI, sin `.css` nuevos en `modulos/` ni `!important` nuevos.

## 3. Rondas propuestas (cada una pasa `/auditar` antes y después y se muestra a Carlos)
| Ronda | Qué | Cómo se comprueba |
|---|---|---|
| **tw-0** | Chat nuevo con Graphify. Mapa del código: qué módulo usa qué hoja y qué pieza del kit, y qué selectores se pisan. `tools/auditoria/css-inventario.mjs` deja la línea base: colores fijos, `!important`, cortes y hojas por módulo | Informe `docs/auditoria/css-base.md` |
| **tw-1** | Base shadcn: `components.json`, `lib/utils.ts` (`cn`), tokens shadcn ligados a `--ck-*`, la escala del acento con `color-mix`, `--primary-foreground` calculado y las variantes `dark`, `xs` y `xxs`. Se instalan `clsx`, `tailwind-merge`, `class-variance-authority`, `lucide-react` y `motion` | `/kit` se ve igual en claro y oscuro; `auditor-tokens-paleta` sin Críticos con 2 paletas |
| **tw-2** | Primitivas en `components/ui`, con la CLI de shadcn y estiladas con el kit. `/kit` las muestra al lado de las viejas | `auditor-componentes`: matriz de variantes × estados completa |
| **tw-3** | Piezas propias en `components/ecognia` (PestanasGoo, Alternar, gráficas, PadFirma…), en Tailwind + `motion`. `Icono` pasa a lucide-react | Capturas iguales o mejores; `auditor-microinteracciones-motion` |
| **tw-4** | **Piloto Agenda**, rehecha con Tailwind y las primitivas: encabezado, barra, pestañas, calendario y popover. Corrige el contraste y la alineación que marcó Carlos | `/auditar agenda` con un puntaje ≥ 90 |
| **tw-5** | **Dashboard** con los patrones del componente de 21st (§5): tarjetas KPI con contador, barras con burbuja, medidor, kanban de tareas y calendario. Con nuestros datos, en español y con nuestros tokens | `/auditar inicio` ≥ 90 |
| **tw-6…** | Módulo por módulo, en el orden de `docs/modulos/README.md`. Al vaciarse cada hoja vieja, se borra | El inventario baja en cada PR |
| **Login y validaciones públicas** (Carlos, 7-dic-2026) | También entran en la migración, para que todo quede con el mismo estilo: el login (15 pantallas y piezas, 4 hojas) y las 7 páginas públicas de validación (una sola pieza `TarjetaValidacion`). Rondas id-4 … id-6 de `docs/plan-identidad-ecognia.md` | Prueba de funciones del login en verde; capturas de las 7 validaciones en claro y oscuro; `css-tope` baja |
| **tw-fin** | Se borran `kit/estilos/global`, `marco-*`, `01-variables`, `tools/copiar-css.mjs` y el diccionario de íconos. Se actualizan `CLAUDE.md`, `docs/flujo-migracion.md` y `/kit` con las reglas nuevas | Ninguna hoja del PHP; los candados en verde |

## 4. Lo que cambia en las reglas (al aprobar)
- «Todo el CRM usa el mismo kit (`apps/web/src/kit/`)» pasa a decir que todo usa `components/ui` y `components/ecognia`
  con Tailwind.
- Se mantienen:
  - la línea gráfica (pestañas liquid, `ck-btn` como variante de `Button`);
  - Personalizar;
  - responsive de 240 a 1920 px;
  - claro y oscuro;
  - 300 líneas por archivo;
  - sin JS en línea (la CSP ya permite estilos en línea, pero no se usarán).
- `PestanasGoo` sigue siendo la pestaña de 3 o más secciones; internamente la construyen Tabs de Radix + goo.

## 5. El prompt de 21st (`fernly-project-dashboard`) analizado
**Qué es:** un tablero de proyectos completo (menú lateral, barra inferior en el celular, tablero, kanban, calendario,
ajustes y diálogos). Es React + TypeScript + Tailwind, con `motion` y `lucide-react`. Unas 1 700 líneas en un solo archivo,
con datos de ejemplo en inglés y su propio CSS en un `<style>`.

**Lo que pide el prompt, contra Ecognia:**
| Pide | Ecognia hoy | Qué se hace |
|---|---|---|
| Estructura shadcn | No hay `components.json` ni `components/ui`; el alias `@` → `apps/web/src` ya existe | tw-1 con `npx shadcn@latest init` en `apps/web` |
| Tailwind | v4 instalado (`@tailwindcss/vite`, `@theme inline` con `--ck-*`), usado de verdad en un solo archivo | Se adopta en serio |
| TypeScript | Sí (estricto) | — |
| Carpeta `components/ui` | No existe | Se crea: es donde la CLI de shadcn y 21st instalan las primitivas, y separa lo reutilizable de los módulos. Sin ella, cada componente copiado trae su propio estilo y se repite la mezcla de hoy |
| `motion`, `lucide-react` | No están; los íconos son un diccionario propio con nombres de Lucide | tw-1 los instala; tw-3 migra los íconos |
| Imágenes de Unsplash | No aplica: el componente no usa imágenes, y Ecognia usa fotos propias o iniciales | Avatares con iniciales y fotos reales del paciente o el médico |

**Las preguntas del prompt, respondidas para Ecognia:**
- **¿Qué datos o props recibe?** Ninguno de ejemplo. Sale de la API real con `useConsulta`: citas, tareas, cobros. El
  acento sale de Personalizar (`usePaleta`), no de una prop.
- **¿Qué estado necesita?** El de cada pantalla (`useState`) y la caché de `useConsulta`. Sin Redux ni contexto nuevo. El
  tema y el acento ya los manejan `kit/tema.ts` y Personalizar, así que el componente no los guarda.
- **¿Qué recursos necesita?** Íconos de Lucide y el logo de Ecognia (no el de Fernly). La fuente sigue siendo la del CRM, no
  Plus Jakarta Sans, salvo que Carlos la elija.
- **¿Cómo responde al tamaño?** Ya trae grid por áreas (2 → 12 columnas), barra inferior en el celular y kanban deslizable.
  Se ajusta a nuestros cortes y se comprueba de 240 a 1920 px.
- **¿Dónde se usa?** No se pega entero.
  - Se toman sus **patrones**: la escala del acento con `color-mix` y el texto legible sobre el acento; las tarjetas KPI
    con contador; las barras con burbuja; el medidor; el kanban con arrastre y menú «Mover a», accesible con teclado; el
    calendario mensual con navegación por teclado; el diálogo con foco atrapado; los `Radios` y `Switch`; la pastilla que
    se desliza (`layoutId`); los avisos y la barra inferior del celular.
  - Destinos: Dashboard (tw-5), Tareas (kanban), Agenda (calendario mensual y lista), Personalizar (radios de acento y
    tema) y el menú del celular.
- **Lo que no se copia:**
  - textos en inglés y datos de ejemplo;
  - colores fijos (`#f2f8f4`, `#d63a3a`…), que pasan a tokens semánticos;
  - el `<style>` dentro del componente, que pasa a `index.css`;
  - el archivo de 1 700 líneas, que se parte en componentes de 300 líneas o menos;
  - el «Magnetic» que sigue al puntero (solo con mouse; en táctil no se nota y no debe depender de él).

## 6. Reglas de mantenibilidad (Carlos, 1-dic-2026): **obligatorias desde tw-1**
Así se evita volver a las 24 000 líneas sueltas. Cada regla tiene su candado automático: si un PR la rompe, queda en rojo.

| # | Regla | Candado |
|---|---|---|
| R1 | **Un solo origen de valores.** Colores, espacios, radios, sombras, tamaños de letra, duraciones y cortes se declaran una sola vez en el bloque `@theme` (tokens). Modo oscuro y Personalizar solo cambian esos valores. Los juegos viejos (las variables del PHP, `--eco-*` y `--ck-*`) se fusionan en uno y se borran | `css-inventario` cuenta las variables fuera de `@theme`: solo puede bajar |
| R2 | **Tailwind recortado.** Se quitan su paleta y escalas por defecto: solo existen nuestros tokens. `text-blue-500` no compila | Configuración de `@theme` con `--color-*: initial` y las demás escalas reiniciadas |
| R3 | **Sin valores inventados.** Prohibido `bg-[#…]`, `p-[13px]` y `style={{ color… }}` en `modulos/`. Si falta un valor, se agrega a los tokens con una razón | ESLint con `eslint-plugin-better-tailwindcss` (clases desconocidas y clases restringidas con patrón `\[.*\]`; el nombre exacto de cada regla se confirma en su README en tw-1) en el check «revisar» |
| R4 | **Las pantallas no dan estilo: usan piezas.** Botón, Tarjeta, Pestañas, Tabla, Ventana… viven en `components/ui` y `components/ecognia`, con sus variantes en un solo archivo (CVA: `variante`, `tamano`). Un módulo solo decide el acomodo (grid, orden y espacios de la escala) | Revisión de código y `auditor-componentes`; un `<button className=…>` suelto en `modulos/` es hallazgo |
| R5 | **Cero CSS nuevo en módulos** y cero `!important`. Solo hay CSS en tokens, base, `@keyframes` y lo que Tailwind no expresa (el goo SVG), dentro de `components/` | `css-inventario --tope`: sin `.css` nuevos en `modulos/`, y el número de `!important` solo baja |
| R6 | **El contador solo baja (ratchet).** `docs/auditoria/css-base.json` guarda líneas de CSS viejo, colores fijos, `!important` y hojas por módulo. Ningún PR puede subirlos; cada módulo migrado borra sus hojas en el mismo PR | Paso del CI que compara con la línea base |
| R7 | **El acento no es texto.** Va solo en acciones e indicadores. El texto sobre el acento usa `--primary-foreground`, calculado para que se lea siempre. El texto de lectura es `foreground` o `muted-foreground` | `auditor-tokens-paleta` (contraste ≥ 4.5:1 en claro y oscuro con todas las paletas) en `/auditar` |
| R8 | **Clases en un mismo orden** y `cn()` (`clsx` + `tailwind-merge`) para combinarlas | `prettier-plugin-tailwindcss` |
| R9 | **Nada visual cambia sin capturas.** Cada PR de tw-N compara capturas antes y después (360–1920 px, claro y oscuro) y se muestra a Carlos | `tools/auditoria/capturas.cjs` y pruebas visuales de Playwright (`toHaveScreenshot`) de `/kit` |
| R10 | **`/kit` es el catálogo vivo:** cada pieza con todas sus variantes y estados. Una pieza que no está en `/kit` no se usa | `auditar-kit` en modo estricto |

### 6b. Criterio anti-slop (Carlos, 5-dic-2026): **obligatorio en cada pieza y pantalla migrada**
Que Ecognia no se vea hecho por IA. Skills del plugin `ecovita-antislop@ecovita-skills` (`antislop`, `unslop-ui` y
`stop-slop`, MIT); detalle en `ecovita-skills/plugins/antislop/NOTICE.md`. Son **filtro, no dirección**: la dirección es
el kit y R1–R10. Las excepciones de Carlos están en `.unslop-ui/taste.md` y en el bloque Ecovita de cada skill.

| # | Regla | Candado |
|---|---|---|
| R11 | **Cada técnica con propósito.** Sombra solo para elevar lo que flota (menú, ventana, aviso); radio de los tokens, sin todo en pastilla; acento solo en acciones e indicadores (R7); sin degradados de color, brillos (*glow*), rejillas de fondo ni tarjetas idénticas con ícono en cuadro teñido. Si una técnica se queda, su razón se escribe en la variante CVA o en `/kit` (antislop R-01, R-10…R-14, R-29, R-31) | `antislop-ui` en modo «durante» al construir la pieza; `auditor-carga-visual` |
| R12 | **Pase final `unslop-ui --surface`** en cada pieza y pantalla antes de cerrar: sin antetítulos (U1), numeración decorativa (U2), subtítulos de relleno (U3), textos que narran lo visible (U4), insignias o puntos sin estado real (U9, U10), íconos decorativos (U11), franja de color en un borde (U24), flechas en botones (U21), pesos 800–900 (U19), `transition-all` ni entradas animadas al hacer scroll (U20). Los bordes de cada fila coinciden (U25), arreglados en el contenedor, nunca con un margen suelto | Informe de `unslop-ui` (tabla regla × encontrados × arreglados) en el PR de cada tw-N |
| R13 | **Textos sin relleno.** Botones con verbo y destino (U22), sin «Haz clic aquí» ni «Más información» sueltos, sin raya «—» en la interfaz, sin palabras de IA (fluido, potenciar, sin fricciones…), un solo término por cosa (glosario de `auditor-textos`). Textos largos (ayuda, correos, documentos) con `stop-slop` (≥ 35/50) | `auditor-textos` + `antislop-copywriting` |
| R14 | **Lo ya migrado no se toca sin Carlos.** En modo «después», la skill solo hace el informe; se le muestra a Carlos (hoy · cambio · por qué) y se aplica lo que apruebe (`docs/revision-impecable.md`) | Revisión del PR |

Excepciones (mandan sobre las skills): la vista 3D alternable de barras y mapas de calor con su burbuja; el vidrio y la
paleta que elige el usuario en Personalizar; `PestanasGoo` y las microinteracciones del kit que responden a una acción;
claro y oscuro funcionando los dos.

Estas reglas reemplazan, al cerrar tw-fin, las de «Diseño unificado» de `CLAUDE.md`. Mientras tanto conviven: lo nuevo
cumple estas, lo viejo sigue las de antes hasta migrarse.

## 7. Cómo empezar el chat nuevo (solo para esta migración)
### 7.1 Mensaje para pegar
> Lee `docs/traspaso.md` (§4.2 y §4.3) y `docs/plan-css-propio.md` completo de `ecomedicalcare/Ecovita-crm` (rama
> `main`). Este chat es **solo** para la migración del CSS a Tailwind + shadcn. Haz el arranque de §7 del plan: conecta
> los 3 repos, carga las skills y agentes, instala las herramientas de §7.3 y empieza **tw-0**. No toques otros módulos.

### 7.2 Lo que ya viene con el repo (no se instala)
- **Agentes** (`.claude/agents/`): `auditor-tokens-paleta`, `auditor-componentes`, `auditor-layout-espaciado`,
  `auditor-modo-oscuro`, `auditor-tipografia-jerarquia`, `auditor-responsive`, `auditor-accesibilidad`,
  `auditor-microinteracciones-motion`, `auditor-ui`, `auditor-estados`, `auditor-rendimiento` y `auditor-orquestador`.
- **Comandos:** `/auditar`, `/auditar-area` y `/corregir`.
- **Entorno:** `npm run auditoria:levantar` y `npm run auditoria:capturas` (`docs/auditoria/README.md`).
- **Skills del proyecto** (repo `ecomedicalcare/ecovita-skills`, se enlazan como dice el traspaso §4.2): `ecovita-diseno`
  (Impecable: `critique`, `audit`, `polish`), `ecovita-frontend` y `ecovita-uiux`.

### 7.3 Herramientas a instalar
| Qué | Para qué | Dónde |
|---|---|---|
| **Graphify** (github.com/safishamsi/graphify) | Grafo del código: qué módulo usa qué hoja, pieza y clase; el orden de migración por dependencias | En la **sesión**, no en el repo (traspaso §7). Manda los documentos a la API de Anthropic: nunca apuntarlo a carpetas con datos de pacientes |
| **shadcn CLI** (`npx shadcn@latest init` en `apps/web`) | `components.json`, `components/ui`, `lib/utils.ts` (`cn`) y las primitivas una por una (`npx shadcn add button dialog tabs…`) | Dependencia de desarrollo del repo, tw-1 |
| **MCP de shadcn** (si está disponible: `npx shadcn@latest mcp`) | Que la IA busque e instale primitivas del registro de shadcn sin adivinar | Configuración de la sesión; se verifica que exista antes de usarlo |
| `clsx`, `tailwind-merge`, `class-variance-authority` | `cn()` y variantes de cada pieza (R4, R8) | Dependencias de `apps/web`, tw-1 |
| `lucide-react` | Íconos; reemplaza el diccionario propio (los nombres ya son de Lucide) | tw-1 / tw-3 |
| `motion` | Pastillas que se deslizan, contadores, entrada de tarjetas y kanban; con `reducedMotion="user"` | tw-1, cargado por pantalla |
| `eslint-plugin-better-tailwindcss` | Candado R3 (compatible con Tailwind v4) | Desarrollo + CI |
| `prettier-plugin-tailwindcss` | Candado R8 | Desarrollo |
| Ya instalados | `@axe-core/playwright`, `lighthouse`, `rollup-plugin-visualizer`, Playwright | — |

### 7.4 Skills y fuentes de apoyo que ya están en la cuenta
- **21st (MCP `21st`):** busca componentes de React + Tailwind y logotipos (`search`, `get_component`, `get_inspiration`).
  Sirve para traer referencias como la del prompt; **se adaptan a los tokens y a las piezas, nunca se pegan tal cual**.
- **Diseño:** `frontend-design`, `ui-design-review` (`review`, `polish`, `compare`), `ui-ux-behaves` (tablas, formularios,
  diálogos, pestañas), `vectorlab-ux-skills` (espaciado, tipografía, superficies, movimiento), `dashboard-design` (para
  tw-5) y `design-taste-frontend` (solo movimiento y microinteracciones).
- **Proceso:** `superpowers:writing-plans` y `executing-plans`, `test-driven-development`,
  `verification-before-completion` y `code-review` en cada PR de pieza del kit.
- **Referencias para leer, no instalar:** la documentación de shadcn/ui y de Radix, y `twentyhq/twenty` (patrones de CRM,
  con `auditor-consistencia-twenty`).

### 7.5 Orden del primer chat (tw-0)
1. Arranque de §7.1–7.3. Graphify mapea `apps/web/src`.
2. `tools/auditoria/css-inventario.mjs` y la línea base `docs/auditoria/css-base.json` (R6).
3. Informe `docs/auditoria/css-base.md`: qué hojas usa cada módulo, qué selectores del PHP siguen vivos, el orden de
   migración y el peso de cada módulo.
4. Le pregunta a Carlos, todo junto, las decisiones de §8.
5. PR de tw-0. tw-1 empieza en otro chat (regla de ahorro, traspaso §4.3).

## 8. Decisiones de Carlos (1-dic-2026: «sí a las 5»)
1. **shadcn/ui (Radix)** es la base de las primitivas, en lugar de seguir con el kit propio.
2. **El acento solo en acciones e indicadores**, nunca en texto de lectura (R7).
3. **Fuente:** la actual del CRM (`--font-family-base`). Cambiarla después es un solo token (`--font-sans`).
4. **Orden** (`docs/auditoria/css-base.md` §4): tw-1 → tw-2 (primitivas y las 13 piezas más usadas del kit por dentro,
   con la misma API) → tw-2b (borrar las hojas del PHP sin uso) → tw-3 (piezas propias e íconos) → marco → **Agenda
   (tw-4)** → **Dashboard (tw-5)** → el resto.
5. **Candado en el CI desde ya:** `npm run css-tope` y `npm run lint-css` corren en el check «revisar» y en
   `npm run verificar`. Desde el 1-dic ningún PR puede sumar CSS viejo, `!important`, colores fijos ni `style={{…}}`.

## 9. tw-1 hecho (1-dic-2026)
- **Tokens** en `apps/web/src/estilos/tokens.css` (`@theme inline`, ligados a `--ck-*`):
  - nombres de shadcn: `background`, `foreground`, `card`, `popover`, `muted`, `secondary`, `border`, `input`, `ring`,
    `primary`, `accent`, `destructive`, más `ok`, `aviso` e `info`;
  - escala del acento `acc-950`, `800`, `700`, `600`, `400`, `100` con `color-mix` (las claras se mezclan con la
    tarjeta, así que en oscuro quedan oscuras);
  - `primary-foreground` y `destructive-foreground` calculados con la luminancia WCAG (canal `y` de XYZ): blanco o negro,
    el que más contraste dé. Probado en Chromium con las 6 paletas en claro y oscuro: el botón primario queda entre
    5.4 y 11.7:1. Requiere sintaxis de color relativa (Chrome 119, Safari 16.4, Firefox 128);
  - radios de shadcn sobre `--radius`, sombras `card` y `card-hover` del kit, `ease-suave` y `ease-rebote`;
  - cortes `xs` (360), `sm`, `md`, `lg`, `xl`, `2xl` y la variante `xxs:` (< 300 px).
- **R2:** sin la paleta, la serif, las sombras, los radios ni los cortes por defecto de Tailwind (`text-blue-500` da
  error).
- `components.json` (estilo `new-york`, alias `@/components/ui`, `@/lib/utils`), `lib/utils.ts` (`cn`) y
  `components/ecognia/Movimiento.tsx` (`MotionConfig` con `reducedMotion` y `data-motion` de Personalizar).
- Dependencias: `clsx`, `tailwind-merge`, `class-variance-authority`, `lucide-react` y `motion` en `apps/web`. En
  desarrollo: `eslint`, `typescript-eslint`, `eslint-plugin-better-tailwindcss`, `eslint-plugin-react-hooks`,
  `eslint-plugin-jsx-a11y`, `prettier` y `prettier-plugin-tailwindcss`.
- **Candados (R3, R8):** `eslint.config.mjs` aplica `better-tailwindcss/no-restricted-classes` (patrón `\[.*\]`) en
  `modulos/` y `components/`, y además `no-unknown-classes`, `no-duplicate-classes` y `no-conflicting-classes` en
  `components/`. Prettier con el plugin de Tailwind revisa `components/`, `estilos/` y `lib/utils.ts`.
- **Sin cambios visibles:** el CSS compilado de la capa del CRM es idéntico byte a byte. Solo se agregan reglas que
  ningún elemento usa todavía.
- **Red:** el registro de shadcn (`ui.shadcn.com`) estaba bloqueado. Ahora hay un entorno personal «Ecognia» que lo
  permite, y el MCP de shadcn está registrado en la sesión (`claude mcp add -s user shadcn -- npx -y shadcn@latest mcp`).
- **A tener en cuenta en tw-2:** con el teal por defecto (`#0d9488`), el texto legible sobre el acento es **negro**
  (blanco da 3.7:1 y no pasa AA). El `Button` primario de shadcn se verá con texto oscuro en esa paleta, o se usa
  `bg-acc-700` para conservar el texto blanco. Se le muestra a Carlos con capturas antes de decidir.

## 10. tw-2a hecho (1-dic-2026)
- **19 primitivas de shadcn** en `apps/web/src/components/ui` (CLI `shadcn add`, estilo `new-york`): Button, Badge,
  Card, Dialog, Sheet, Tabs, Input, Textarea, Select, Checkbox, Switch, RadioGroup, Tooltip, Popover, DropdownMenu,
  Table, Skeleton, Sonner y Command. Dependencias: `radix-ui`, `cmdk`, `sonner` y `tw-animate-css`.
- **Ajustes a lo que trae la CLI:**
  - los valores arbitrarios pasan a la escala (`ring-[3px]` → `ring-3`, `left-[50%]` → `inset-x-4 mx-auto`…);
  - `sonner.tsx` usa el tema del CRM (`useTema`), no `next-themes`;
  - se quitaron las dependencias que la CLI agregó por error (`cn`, `next-themes`);
  - el borde y el anillo de las primitivas salen de los tokens, con una regla limitada a `[data-slot]` en la capa
    `components`, para no tocar las hojas viejas.
- **R3 afinada:** se prohíben los valores inventados (`bg-[#…]`, `p-[13px]`), las propiedades arbitrarias y las variables
  sueltas `p-(--x)`, salvo las de Radix. Las variantes `data-[state=open]:` y `[&_svg]:` sí se permiten.
- **Choque de nombres (hallazgo):** el CSS del PHP traía 45 clases con el mismo nombre que utilidades de Tailwind:
  - ayudas al estilo Bootstrap (`m-*`, `p-*`, `mt-*`, `gap-*`, `text-center`, `w-100`…), casi todas con `!important` y
    **otra escala**: `p-5` valía 30 px y `w-100` el 100 %;
  - por eso le ganaban a cualquier utilidad, incluso a `sm:text-left`.

  Ninguna se usaba en el código: se borraron (−96 líneas, −66 `!important`). `<main>` pasó de `p-4 md:p-6` a `p-5`
  (20 px, igual que antes, porque `md:p-6` nunca se aplicaba). Candado nuevo: `tools/auditoria/css-choques.mjs` en
  `npm run lint-css`.
- **`/kit` › «Primitivas nuevas»:** cada pieza con sus variantes y estados, al lado de la del kit actual. Se carga solo
  al abrir la pestaña (80 KB gzip aparte).
- **Peso:** las utilidades de las primitivas suben el CSS inicial de 78 a 84 KB gzip (el tope es 90). Lo compensan los
  borrados de tw-2b.
- **Para decidir con Carlos (capturas de `/kit`):** las primitivas de shadcn son planas; el kit actual tiene degradado
  y brillo en el botón primario. ¿Se lleva el degradado a la variante `default` de `Button` o se adopta el estilo plano?
  Con el teal por defecto, el texto sobre el acento sale negro (ver §9).
- **Sigue tw-2b:** las 13 piezas más usadas del kit (`Boton`, `Modal`, `Interruptor`…) por dentro con estas primitivas,
  sin cambiar su API, y el borrado de las hojas del PHP que quedan sin uso.

## 11. Migración total desde cero (Carlos, 1-dic-2026)
> «Acopla Tailwind y shadcn en todo lo que se usa y se requiere; si amerita reestructurar todas las clases, hazlo de cero
> como se debe para que todo se alinee correctamente.»

**Decisión:** no se adapta el CSS viejo; cada pieza y cada pantalla se rehace con Tailwind + shadcn sobre los tokens, y su
hoja vieja se borra en el mismo PR. Se conservan las funciones, los textos, los permisos y la API de las piezas del kit
(`@/kit` sigue exportando `Boton`, `Modal`…), para no romper los módulos mientras se migran.

**Botón principal (Carlos):** degradado y relieve 3D al pasar. Va del acento hacia su tono de contraste (`bg-degradado`),
con sombra del color del acento que crece (`shadow-boton` → `shadow-boton-hover`), se levanta 1 px y se hunde al
pulsar (`animable:`, que respeta «reducir movimiento» del sistema y de Personalizar). Contraste medido en Chromium: en
todas las paletas, el texto se lee en los dos extremos del degradado (mínimo 5.6:1 con el teal).

### Fases
| Fase | Qué | Se borra al cerrar |
|---|---|---|
| **A · Kit** | Cada pieza de `kit/*.tsx` por dentro con Tailwind + primitivas: botones (hecho), íconos de botón, interruptor, campos, `Modal`, `Panel`, menú, avisos, `Alternar`, `PestanasGoo` (Tabs + goo), paginación, lista `.ck-lista`, tarjetas, vacío, carga, gráficas | `kit/estilos/03…20` según se vacíen |
| **B · Marco** | Menú lateral, cabecera, pie, vidrio, Personalizar y la barra del celular | `kit/estilos/global/`, `marco-*`, `01-variables` |
| **C · Módulos** | Cada pantalla se rearma en su TSX con utilidades y piezas; ninguna hoja propia. Orden: Agenda, Dashboard y luego `docs/modulos/README.md` | `modulos/<clave>/*.css`, `kit/estilos/modulos/<clave>.css`, `ecovita/<clave>*.css` |
| **D · Cierre** | `tw-fin` (§3) | Lo que quede del CSS viejo |

En cada PR:
- capturas de antes y después (360 y 1280 px, claro y oscuro) para Carlos;
- `npm run verificar` con el contador de CSS viejo bajando;
- la pieza nueva se agrega a `/kit`.

### A1 hecho (1-dic): campos, interruptor y botón de ícono
- **Hallazgo:** los módulos escriben las clases del kit a mano (`ck-field` 644 veces, `ck-input` 562, `ck-label` 382,
  `ck-select` 226, `ck-textarea` 65, `ck-iconbtn` 36, `ck-switch` 6). Rehacer solo los componentes no alcanza.
- **Puente** `components/ecognia/puente-kit.css` (capa crm, después del kit): esas clases redefinidas con `@apply` sobre
  los tokens, con el aspecto de las primitivas de shadcn. Sus reglas base viejas se borraron de `03`, `04` y `05`. Los
  ajustes de cada módulo (`.ck-search .ck-input`, `.emp-sw .ck-switch__track`…) siguen ganando por especificidad.
- **Cuidado aprendido:** la perilla del interruptor y el levantarse de `.ck-btn` usan `transform`; las utilidades de
  Tailwind usan las propiedades `translate` y `scale`, y las dos se suman. En el puente se usa `transform`; en
  `clasesBoton` se anula el movimiento de Tailwind.
- Capturas de antes y después: equivalentes. El interruptor queda algo más compacto y el texto pasa a dos líneas a 360 px.
- **Sigue A2:** `Modal` y `Panel` sobre Dialog y Sheet de Radix (foco atrapado y Escape), con la misma API.

### A2 hecho (1-dic): ventana (`Modal`) y panel lateral (`Panel`)
- Su lógica se conserva: foco atrapado, fondo inerte, Escape y capas anidadas (`useCapa`), `antesDeCerrar`, hoja deslizable
  en el celular. Ya era accesible; cambiarla por Radix arriesgaba eso sin ganar nada.
- Su CSS (`.ck-modal*`, `.ck-drawer*`, `.ck-box`) pasa al puente con utilidades. Se borraron sus reglas de `05`, `06`
  (celular), `12` (atenuación en oscuro) y `15` (hoja con asa).
- Cambios visibles:
  - radios iguales (`rounded-2xl`) en vez de 30/24 px alternados;
  - fondo de atrás algo más oscuro y difuminado;
  - el antetítulo del panel pasa del acento al gris de lectura (R7).
- La hoja del celular pasa de 700 px a `md` (768 px), el corte de la escala; `Modal.tsx` usa el mismo corte para el arrastre.
- **Fallo que ya existía (no se arregla aquí):** al cerrar la ventana con Escape, el foco vuelve a la página y no al
  botón que la abrió. Va en A3.
- Peso: CSS inicial 86 KB gzip (tope 90). El puente suma mientras las hojas de los módulos siguen; baja en la fase C.
- **Sigue A3:** avisos (`toast`, `confirmar`), menú (`abrirMenu`), `Alternar`, `PestanasGoo` y paginación, y el arreglo
  del foco al cerrar.

### A3 hecho (1-dic): avisos, menú, `Alternar`, paginación y foco al cerrar
- `components/ecognia/puente-kit-2.css`:
  - `.ck-toast*` (pila de avisos), `.ck-menu`, `.ck-alt` y `.ck-pager`/`.ck-pg`, con utilidades sobre los tokens;
  - se borraron sus reglas de `05`, `06`, `08` y `12`;
  - la pila de avisos y el indicador de `Alternar` siguen con `transform`, que mueve JS;
  - el fondo y el borde de `Alternar` y de la barra de páginas los sigue dando el estilo «hondo» de Personalizar.
- Cambios visibles:
  - el botón de acción del aviso («Ver») tiene texto de lectura sobre el tinte del tipo (antes, azul sobre azul claro);
  - la página activa y la opción elegida de `Alternar` usan el degradado del botón principal;
  - el aviso «en vivo» usa el acento.
- **Arreglado:** `Modal` y `Panel` devuelven el foco al botón que los abrió (WCAG 2.4.3). En `Modal`, el foco vuelve
  después de quitar el `inert` de la página; si hay una ventana encima de otra, vuelve a la de abajo. Probado con
  Playwright en claro, oscuro y celular.
- **Pendiente:**
  - **A4** `PestanasGoo` (efecto liquid con filtro SVG, 68 reglas).
  - **A5** `confirmar` sin SweetAlert. Sus 190 llamadas usan títulos, HTML, campos con validación y botón de rechazo. El
    CSS de SweetAlert se carga sin capa y por eso le gana a todo. Se rehace con Dialog de Radix y la misma firma.

### A4 hecho (1-dic): `PestanasGoo`
- `components/ecognia/puente-kit-3.css`:
  - el aspecto de `.ck-goo*` con utilidades;
  - la lógica del efecto liquid (`movimiento.ts`, filtro SVG, gotas) no cambia;
  - se borraron sus reglas de `06` y `09`;
  - el vidrio y el «hondo» de Personalizar siguen dando el fondo de la barra.
- **Contraste arreglado (R7):** en oscuro, el texto blanco de la pestaña activa sobre la pastilla lila claro daba 2.72:1.
  Ahora:
  - la pastilla usa el degradado del botón principal;
  - el texto es `primary-foreground` (7.72:1 en oscuro, 7.10:1 en claro);
  - los contadores son texto de lectura sobre el tinte del acento.
- La pastilla ya no mezcla el acento con turquesa e índigo: es el mismo degradado del botón, para que todo el CRM sea
  coherente.
- El filtro SVG solo se pone si el efecto está activo (antes se quitaba con `!important` en el modo sin efecto).
- Radio nuevo en los tokens: `rounded-3xl` (26 px) para barras grandes.
- **Sigue A5:** `confirmar` sin SweetAlert.

### Corrección (Carlos, 1-dic): letra clara sobre el acento, también en oscuro
- Carlos vio letra negra en los botones en modo oscuro. Pasaba porque el texto se calculaba según el acento, y en oscuro
  el acento es claro. Él pidió letra blanca, como hacen la mayoría de los CRM y el componente Fernly de 21st (rellenos
  `--fy-700 → --fy-950` con letra `#f2f8f4` en los dos temas).
- **Regla nueva (reemplaza el cálculo de §9):**
  - todo relleno de acento usa un tono profundo del acento: `--color-primary` = el acento con luminosidad OKLCH limitada a
    0.5;
  - el degradado va de ese tono a otro más profundo (`--color-primary-hondo`, 0.36);
  - la letra encima es siempre clara (`primary-foreground`).

  Medido con 7 paletas en claro y oscuro: entre 5.05 y 11.2:1.
- El verde de «Aprobar» sigue la misma regla (`ok-relleno`, letra clara).
- El acento como texto (enlaces, punto del radio, ícono al pasar) usa en oscuro `primary-claro` (luminosidad 0.8 o más):
  5.5 a 8.3:1.
- Se borró `--color-primary-contra` (ya no hace falta).

### A5 hecho (1-dic): `confirmar` sin SweetAlert
- `kit/confirmar/` (`tipos.ts`, `Confirmacion.tsx`, `abrir.tsx`): la misma firma y el mismo resultado que SweetAlert2
  (`isConfirmed`, `isDenied`, `isDismissed`, `value`), así que ninguna de las 190 llamadas cambió. Está armada sobre el
  `Modal` del kit: foco atrapado, Escape, capas, hoja en el celular y foco devuelto al botón que la abrió.
- Cubre lo que usan los módulos:
  - ícono, texto y HTML;
  - campo de texto, área, número, correo, teléfono, fecha, fecha y hora, lista y casilla, con `inputValidator` (el error
    queda bajo el campo y bloquea);
  - botón de rechazo (`showDenyButton`), `preConfirm`, `didOpen` (recibe la ventana) y cierre por tiempo (`timer`);
  - el color del botón (`confirmButtonColor`) pasa a la variante del kit: rojo → Eliminar, verde → Aprobar.
- Se borraron:
  - las hojas `global/18-sweetalert-*` (452 líneas);
  - las reglas `.ck-swal` y `.swal2-container`;
  - la dependencia `sweetalert2`;
  - la precarga del POS;
  - el «si hay un SweetAlert abierto» de `capas.ts`.

  Los módulos que detectaban la ventana por `.swal2-container` ahora miran `.ck-modal-ov`.
- Probado con Playwright (claro, oscuro, celular): foco inicial en Cancelar, Escape cierra, la validación bloquea con su
  mensaje, se devuelve el valor y el foco vuelve al botón.
- **Fase A completa.** Sigue la fase B (marco: menú lateral, cabecera, pie, vidrio y Personalizar).

## 12. Fase B · marco (desde el 1-dic-2026)
Rondas: **B1** pie · **B2** cabecera · **B3** menú lateral · **B4** vidrio y Personalizar · **B5** lo que quede en
`global/`. El marco son componentes propios (`apps/web/src/marco/`), así que se rehace con utilidades de Tailwind en el
TSX (R4), sin puente; la hoja vieja se borra entera. Mientras no llegue B4, el contenedor de cada pieza conserva su clase
(`eco-footer`, `crm-content-header`, `crm-sidebar`) solo como gancho del vidrio, las paletas y el tono claro de
Personalizar, que le dan fondo, borde y sombra.

### B1 hecho (1-dic): pie
- `marco/Pie.tsx` con utilidades: marca, chips (versión, Roadmap, «En línea» con pulso `motion-safe:animate-ping`),
  enlaces de Sistema, Soporte y Legal, barra inferior y «volver arriba».
- Se borró `marco-footer/34-footer.css` (190 líneas, con `.eco-toast`, que no se usaba). También la regla de `marca.css`
  del logo viejo.
- R7: el subtítulo «CRM clínico» usa el acento profundo (en oscuro, el claro); el chip «En línea» lleva texto de lectura.
- Capturas de antes y después a 1280 px (claro y oscuro) y 390 px: mismo contenido, con la escala de Tailwind
  (textos de 14 px en vez de 13.3 px); en el celular, una columna como antes.

### B2 hecho (1-dic): cabecera
- `marco/encabezado/` con utilidades:
  - fijar menú, título del área con su punto que late, buscador y sus resultados (`Resultados.tsx`, aparte para no
    pasar de 300 líneas);
  - clima y reloj, campana con su panel, Personalizar, interruptor de tema (`InterruptorTema.tsx`) y aviso corto;
  - las clases que comparten sus botones y ventanas están en `encabezado/clases.ts`.
- La cabecera es un `@container`: se adapta a su propio ancho, como antes (con el menú fijado es más angosta que la
  ventana). La densidad de Personalizar va con `in-data-[density=…]:`.
- Se borró `marco-header/` (6 hojas, 1 178 líneas). También sus reglas en `10`, `12`, `global/19`, `global/20`, `32` y
  en el vidrio (el botón de fijar menú, la densidad y el botón de Personalizar). El contador bajó de 23 635 a 22 308
  líneas.
- Ganchos que quedan hasta B4: `crm-content-header` (vidrio, paletas y el vidrio al bajar), y `crm-header-notif-btn`,
  `header-search-box`, `hdr-ambient`, `theme-toggle`… (los colores de cabecera de Personalizar, `personalizar/estilos.ts`).
- **Arreglado:** el marco no seguía la paleta de Personalizar. La cabecera, el pie, el panel de avisos y el aviso corto
  usaban el acento por defecto (teal) en vez del de la paleta (por ejemplo, el violeta de Aurora), porque la paleta solo
  llegaba a `.ck-page`. Ahora llega también al marco (`ecovita/personalizar.css`). El panel de avisos y sus pestañas ya
  no salen en teal.
- R7: los íconos de los avisos y el punto de «sin leer» llevan el color del tipo; el texto siempre es de lectura. El
  interruptor de tema en oscuro tiene fondo propio (antes quedaba transparente).
- Token nuevo: `shadow-control` (botones de la cabecera y buscador).
- Capturas de antes y después a 1280 px (claro y oscuro) y 390 px, con el buscador, el panel de avisos y el menú de la
  cuenta abiertos: mismo contenido y medidas (diferencias de 1 a 9 px por la escala de Tailwind).
- Pendiente para B3: la burbuja de la cuenta en el menú lateral todavía usa el acento por defecto (en la cabecera ya
  sigue la paleta). `ecovita/cuenta.css` se migra con el menú lateral, porque lo comparten.

### B3 hecho (1-dic): menú lateral
- `marco/barra/` y `marco/cuenta/` con utilidades: contenedor y capa del celular, marca, ítems, títulos de grupo,
  submenús, favoritos, contadores, fases, flyout, tooltip, vista previa de módulos, aviso de favoritos, fila y menú de
  la cuenta. El margen del contenido sigue al menú con `peer` (`Marco.tsx`). Las clases que comparten los ítems están
  en `barra/clases.ts`.
- Estados como variantes:
  - `md:in-[.collapsed]:` para el colapsado de escritorio (en el celular `.collapsed` es el cajón cerrado);
  - `pointer-fine:` para el tamaño compacto con mouse;
  - `in-data-[side=marino]:` para el menú marino de Personalizar.
- Tokens nuevos:
  - `barra-*`: color del texto, acento, hover, activo, línea, campo y borde del vidrio. Apuntan a las variables de la
    paleta y del vidrio (`--sg-*`, `--sb-acc`, `--sidebar-fg-rgb`), así Personalizar sigue mandando;
  - `shadow-item-activo` (claro y oscuro) y `shadow-burbuja`;
  - `text-2xs` y `text-micro` para títulos de grupo, contadores y fases;
  - `grid-cols-item*` para las columnas del ítem.
- Se borró `marco-base/` (7 hojas, unas 1 600 líneas) y `ecovita/cuenta.css`. También las reglas del menú en
  `marca.css`, `10`, `12`, `global/19-20` y la marca en el vidrio. El contador bajó de 22 308 a 20 468 líneas.
- Ganchos que quedan hasta B4:
  - `crm-sidebar-wrapper` (fondo, borde, sombra y radio del vidrio);
  - `crm-nav-item`, `crm-submenu-item`, `active`, `badge-count`… (JS de la píldora, el teclado y el tooltip, y los
    colores del menú de Personalizar).
- Los atajos de teclado (`Atajos.tsx`) no se tocaron: todo su CSS vive en las hojas de vidrio y se migra en B4.
- Cambios visibles:
  - la burbuja de la cuenta y el menú de la cuenta siguen la paleta (antes, teal fijo en el menú lateral);
  - el botón «Avisarme» de la vista previa usa el degradado del botón principal;
  - el brillo pulsante del avatar de la empresa no se pasó (era un adorno; se puede volver a poner si Carlos lo pide).
- Capturas de antes y después a 1280 px (colapsado, tooltip, fijado en claro y oscuro, flyout, favoritos y submenú,
  vista previa, menú marino), a 900 px y a 390 px con el cajón abierto: mismas medidas; los ítems a menos de 3 px.

### B4 hecho (1-dic): vidrio del marco y atajos
- Aspecto pasado a los componentes:
  - la isla del menú (`BarraLateral.tsx`): degradado, desenfoque, borde, brillo y sombra; «vidrio fuerte», «sin
    vidrio», marino, más contraste y menos transparencia del sistema;
  - la línea de la cabecera y su vidrio al bajar (`in-[.crm-hdr-stuck]:`), y la línea del pie;
  - la barra de progreso (`progreso.ts`) y el relleno del ítem que se está abriendo (`is-navegando`);
  - el panel de atajos (`Atajos.tsx`).
- Tokens nuevos: `vidrio-1/2`, `progreso-1/2`, `marino-1/2`, `fondo-pagina`, `shadow-vidrio`, `shadow-cabecera` (y
  oscuro), `shadow-progreso`, `rounded-isla` (y colapsada), `grid-cols-tecla-texto`. Leen las variables del vidrio
  (`--sg-*`), así las paletas y el modo oscuro siguen mandando.
- Se borró:
  - `40-shell-glass-parte3.css`;
  - de `parte1`, todo menos las variables;
  - de `parte2`, todo menos transiciones, carga sin animar y scroll sutil;
  - de `41-shell-v2`, cabecera y pie integrados, isla, densidad del menú y reglas muertas (`crm-btn-create`,
    `dash-*`, el panel viejo `crm-prefs*`);
  - lo muerto de `personalizar.css`, `paleta-aurora.css` y `12-contenedores.css`.

  El contador bajó de 20 468 a 19 902 líneas.
- **Arreglado:**
  - los íconos del menú crecían dos veces al pasar el mouse (la regla vieja con `transform` se sumaba a `scale`);
  - la densidad de Personalizar agrandaba los ítems con mouse: ahora solo cambia en táctil, como en el CRM;
  - el interruptor de tema en oscuro con Aurora pintaba su degradado viejo encima;
  - **menú marino con Aurora:** el ítem activo y el acento eran violeta oscuro sobre azul marino y no se leían.
    Ahora van en violeta claro con letra blanca.
- Siguen en las hojas, para B5:
  - variables de tema y paletas por `data-*` (`--sg-*`, `--eco-*`, marino, corriente);
  - corriente de fondo, fondo del `body`, transiciones entre páginas, `crm-sin-anim`, `data-motion=off`,
    contenedor encajado;
  - vidrio de los contenedores de los módulos y `layout-guard`.
- `personalizar/estilos.ts` (colores propios del menú y la cabecera) no cambió: sigue usando los ganchos, que se
  conservan.
- Capturas de antes y después a 1280 px con 8 variantes de Personalizar (claro, oscuro, Aurora en los dos temas,
  marino, sin vidrio en los dos temas, salvia), la cabecera pegada al bajar y los atajos: iguales salvo los arreglos.

### B5 hecho (1-dic): limpieza de `global/`
- `global/` son las hojas copiadas del CRM PHP (contenido, botones, formularios, ventanas, insignias, responsive…).
  Lo vivo lo usan los módulos, así que se migra con cada módulo en la fase C (regla: no tocar módulos en la fase B).
- Se quitó lo muerto con un script (`postcss`): cada selector cuyas clases no aparecen en ningún archivo de la web, la
  API ni el paquete compartido. Cuenta como viva toda clase que empieza con un prefijo que el código arma
  (`badge-${…}`, `is-${…}`…). También se borró `14-forms-parte2.css`, que quedó vacía.
- Resultado: `global/` pasó de 3 906 a 1 881 líneas; el contador total, de 19 902 a 17 898. CSS inicial: 67 KB gzip.
- Verificación: 27 pantallas de módulos (1280 px claro y 390 px oscuro), página completa, comparadas pixel a pixel
  antes y después. Todas dentro del ruido de dos capturas iguales (≤ 0,36 %: la hora y los brillos animados).
- **Fase B completa.** Quedan en las hojas viejas, para la fase C:
  - lo vivo de `global/`;
  - las variables de tema y paletas por `data-*` (`marco-vidrio/41`, `ecovita/paleta-*`, `tono-claro`);
  - la corriente de fondo y las transiciones entre páginas.

### Decisión de Carlos (1-dic): el aspecto del kit se queda
- Carlos comparó en `/kit` › «Kit vs shadcn» cada pieza del kit con su equivalente de shadcn/ui: **las del kit son
  mejores; las de shadcn se ven muy simples.**
- Regla para la fase C:
  - no se cambia una pieza del kit por el componente de shadcn tal cual;
  - shadcn (Radix) solo se usa por dentro, por el teclado, el foco y la accesibilidad, siempre vestido con el aspecto del
    kit (degradado, relieve, vidrio, efecto liquid), como ya se hizo con `Boton`, `Modal`, `PestanasGoo`…;
  - lo que el kit no tiene (calendario, deslizador, migas de pan, tarjeta al pasar) se arma con la primitiva de shadcn
    y el estilo del kit, y se agrega a `/kit` antes de usarlo en un módulo (R10).

### Pedidos de Carlos (1-dic): degradado de la paleta, pestañas, interruptor, empresa y piezas nuevas
- **Degradado combinado de la paleta.** Cada paleta base tiene su par (`--eco-acc → --eco-acc2`, el del ícono de Agenda y
  el botón «Listo»). Ahora domina en todo lo que usaba el relleno del acento:
  - botón principal, pestaña activa (`PestanasGoo`), `Alternar` y página activa;
  - burbuja de la cuenta.

  Tokens `grad-1` y `grad-2` (luminosidad limitada a 0.5). Contraste de la letra blanca medido en las 8 paletas, en
  claro y en oscuro: 5.05 a 7.92:1.
- **Ícono de la pestaña activa:** toma el color de la letra (claro sobre la pastilla). Antes llevaba el color de la
  pestaña en línea y se perdía si se parecía al de la paleta. Se conserva la animación.
- **Interruptor de tema:** fondo «hondo» (cóncavo, como la barra de pestañas): gris en claro y su oscuro propio en
  oscuro, nunca el color de la paleta. Tokens `hondo` y `shadow-hondo`.
- **Empresa en el menú:** se probó como tarjeta rectangular, pero no era lo que Carlos pedía; volvió a como estaba
  (fila con líneas arriba y abajo e inicial en círculo). La burbuja de la cuenta sí sigue con el degradado de la paleta.
- **Piezas nuevas del kit** (shadcn por dentro, aspecto del kit por fuera), en `/kit` › «Kit vs shadcn» › «Nuevas en el
  kit»:
  - `Texto`, `Area` y `Lista` (lista propia con teclado), con etiqueta, ayuda y error;
  - `TarjetaFlotante` (vidrio con franja del degradado) y `Deslizador` (carril hondo, tramo con degradado);
  - todas desde `@/kit`; el `Calendario` (en español, día elegido con degradado) se importa directo de
    `@/components/ecognia/Calendario` para no cargar react-day-picker al inicio.

### Auditoría del acento como texto (Carlos, 2-dic): marco y kit
- Carlos vio texto e íconos con el color de la paleta en el menú, el pie y las pestañas. Rompe R7: **el acento no es
  texto**. Arreglado en el marco y en las piezas base del kit:
  - **menú lateral:** ítem activo, padre activo, submenú activo, RNC, contadores, fase F2, íconos al pasar y copia en
    Favoritos usan el color de lectura. El acento queda en el relleno, el borde y el punto del activo;
  - **pie:** «CRM clínico» en gris y enlaces que se oscurecen al pasar;
  - **cabecera y paneles:**
    - botones redondos, fijar menú, Personalizar, íconos del buscador, del aviso y de los avisos «info»;
    - «Marcar todas», «Ver toda la actividad», título del flyout, menú de la cuenta y vista previa;
  - **pestañas (`PestanasGoo`):** el ícono sigue el color de la letra; ya no usa el de la paleta;
  - **kit (`kit/estilos`):** botón fantasma al pasar, botón suave, ícono de sección, pestañas viejas, contador de lote,
    avatares, flujo, pulso de dinero, enlace de error y burbuja de gráficas.
- Quedan **137 reglas** con el acento como texto en 30 hojas de módulos (`kit/estilos/ecovita/*`). Se corrigen con cada
  módulo en la fase C (regla: no se toca un módulo fuera de su ronda).


### C-ag1 hecho (2-dic): Agenda, cabecera y barras
Fase C empieza por la Agenda, en cuatro tandas: C-ag1 (cabecera, indicadores, herramientas, pestañas de vista, barra del
calendario y totales), C-ag2 (vistas Día a Sala), C-ag3 (ModalCita) y C-ag4 (cobro, cierre, espera, avisos, tareas, TV,
reporte). En C-ag1:
- Tailwind directo en `PaginaAgenda.tsx`, `Cabecera.tsx` y `TotalesDia.tsx`; las clases compartidas van en
  `modulos/agenda/clases.ts` (`KPI`, `GRUPO`, `SEPARADOR`, `PANEL_FLOTA`). Se quitaron 103 reglas de las hojas de la Agenda.
- R7: los atajos (Lista de espera, Cierre de caja, Avisos, Pantalla TV), el ícono de la fecha, los íconos de los
  indicadores y la impresora dejan el color de la paleta y pasan al color de lectura. El contador de filtros va con el
  degradado de la paleta; «Con retraso» usa el color de aviso.
- El panel de Filtros sigue flotando junto al botón y en el celular baja como hoja (`usePopCentro`).
- Corrección: la cabecera heredaba `flex-wrap` del kit y en 390 px se salía 36 px; ahora `flex-nowrap`.
- R7 (pedido de Carlos): el encabezado de hoy en Día y Semana y el título de hoy en Lista dejan el color de la paleta; hoy se marca con una raya de la paleta debajo.
- Se dejan `.ag-cal` (la leyenda `data-lg` la usa hasta C-ag2) y `.ag-page` (variables del módulo).

### C-ag2a hecho (2-dic): rejilla de Día, Semana y Médicos
C-ag2 se divide en tres PR: C-ag2a (rejilla y citas), C-ag2b (Mes y Año) y C-ag2c (Lista, Sala y filtros de la lista).
En C-ag2a:
- Tailwind en `vistas/Rejilla.tsx`, `vistas/Bloque.tsx` y `columnas.ts`; clases en `vistas/clases.ts` y `vistas/clasesCita.ts`.
  Se quitaron 113 reglas.
- `estilos/tokens-agenda.css` (aparte para no pasar de 300 líneas): color de la cita (`bg-k`, `border-k`), anchos de
  la cita para sus consultas de contenedor (`@max-cita-s/m/l`), rejilla (`grid-cols-rejilla`, `max-h-rejilla`), rayados
  (no laborable, festivo, pausa, fuera de horario, fantasma) y `scroll-fino`.
- Las burbujas del médico reciben dónde van (`detalle`, `compacta`, `chip`) en vez de depender del contenedor.
- R7: la pista de la hora y el «+ hora» del hueco ya no pintan texto con el acento; la tarea del día lleva su ícono neutro.
- Corrección: en el celular la hora de la columna de horas («10 a. m.») se partía en dos líneas.
- Se quedan como ganchos `ag-rej__col`, `ag-rej__col-h`, `ag-rej__cuerpo`, `ag-bloque` y `ag-arr-fant` (los usa el
  arrastre) y `is-festivo`/`is-nolab` (la leyenda). El clon, el globo y el destino del arrastre van en C-ag4.

### C-ag2b hecho (2-dic): Mes y Año
- Tailwind en `vistas/Mes.tsx`, `vistas/Anio.tsx` y `vistas/ResumenAnio.tsx`; clases en `vistas/clases.ts` (`MES`) y
  `vistas/clasesAnio.ts` (`ANIO`, `RES`, `DONA`). Se quitaron 106 reglas y sus 4 animaciones pasaron a
  `estilos/tokens-agenda.css` (`inclinable`, `mes-actual`, `animate-mes`, `animate-anio`, `animate-late`, `animate-dona`).
- El destino del arrastre en el Mes (`is-destino`) y la cita que se mueve (`ag-arr-hueco`) los pone el JS: se pintan con
  variantes `[&.is-destino]:` y `[&.ag-arr-hueco]:` en la misma clase.
- R7: en el Año, el número del año, el nombre del mes en curso, «Este mes», el día al pasar el puntero y los íconos del
  resumen dejan el color de la paleta; el mes en curso se marca con un subrayado de la paleta, y «Este mes» con su punto.
  En el Mes, «+N más» pasa al color tenue.
- Siguen las reglas de la leyenda (`ag-cal`) y de los chips de tareas en el Mes (`ag-tchip`, ronda C-ag4).
- Pedidos de Carlos en la misma ronda: ventana con las citas del día (Semana, Mes, Año), pastilla «+N» cuando no caben
  las citas en los carriles (prueba con 60 citas ficticias en un día) e impresora junto a «Facturado» en el celular. Ver
  `docs/modulos/agenda.md`.

### C-ag2c hecho (2-dic): Lista, filtros de la lista y Sala
- Tailwind en `vistas/Lista.tsx` (Lista y Sala), `vistas/ListaFiltros.tsx` y la pastilla de estado de `Detalle.tsx`;
  clases en `vistas/clasesLista.ts` (`ESTADO`, `LISTA`, `FILTROS`, `SALA`). Se quitaron 79 reglas.
- R7: el chip activo (fechas rápidas y estados), su número, las fichas de filtros aplicados y la impresora de
  «Atendidas» dejan el color de la paleta en el texto; el activo se marca con borde y fondo de la paleta. «Limpiar» va en
  el rojo de texto (`text-destructive-texto`). El contador de «Más filtros» usa el degradado de la paleta.
- Corrección: en el celular, la hora de la fila («11:00 a. m.») ya no se parte en dos líneas.
- Con esto quedan migradas las 7 vistas de la Agenda. Siguen: la leyenda y el pie (`ag-lg`, `ag-pie`, `ag-cal`), el
  ModalCita (C-ag3) y cobro, cierre, lista de espera, avisos, tareas, TV, reporte y el clon del arrastre (C-ag4).

### Leyenda y pie (C-ag2) y C-ag3 hechos (2-dic): la ventana de cita
- **Leyenda y pie:** `Pie.tsx` y el marco del calendario (`.ag-cal`) en Tailwind. El resaltado al tocar un estado
  (apaga las demás citas, marca las de ese estado con su color, y los días festivos o no laborables) es la utilidad
  `leyenda` de `estilos/tokens-agenda.css`. Se quitaron 38 reglas. Corrección propia: el selector que apaga las citas
  usa `:where()` para que el resaltado siempre le gane.
- **C-ag3, ventana de cita:** `cita/ModalCita.tsx`, `Secciones.tsx`, `Horario.tsx`, `Repetir.tsx`, `Seguro.tsx` y
  `AvisoDup.tsx`, más los métodos de pago y los campos del cobro (`cobro/ModalCobro.tsx`), con las clases de
  `cita/clases.ts` (`FORM`, `LINEA`, `TOTAL`, `HORAS`, `SEGURO`, `DUP`, `REPETIR`, `horario()`, `nota()`). Se quitaron 94
  reglas. Las utilidades del Año pasaron a `estilos/tokens-agenda-anio.css` (límite de 300 líneas).
- R7: el total de cada sección («30 min»), «Más datos del paciente», el botón de descuento activo y el tipo de descuento
  elegido pasan al color de lectura; el horario elegido usa el degradado de la paleta.

### C-ag4a hecho (2-dic): recibo de cierre de caja
- Tailwind en `cierre/PanelCierre.tsx`, `Resumen.tsx`, `Produccion.tsx`, `Opciones.tsx` y `Previa.tsx`, con las clases
  de `cierre/clases.ts`; las piezas complejas (papel dentado, mesa rayada, flecha del desplegable, barras y entradas)
  son utilidades de `estilos/tokens-agenda-cierre.css`. Se quitaron 150 reglas y 5 animaciones.
- Método: se guardaron los estilos calculados de cada elemento antes y después (1280 claro y oscuro, 390; Día y Semana
  con «Elegir pacientes») y se compararon propiedad por propiedad. Quedan solo redondeos de la escala (p. ej. 13,44 →
  14 px) y los cambios de R7.
- Aprendizaje: en una variante `[&_.clase]` Tailwind convierte cada `_` en espacio, también los de `__elemento`. Para
  apuntar a piezas del kit con `__` se usa otro gancho (p. ej. `[&_[role=tab]]`). Se corrigió en `PaginaAgenda.tsx`.
- R7: el total cobrado, «Hoy», el formato elegido y «Todos / Ninguno» pasan al color de lectura.
- Corrección: la barrita proporcional de cada banco o estudio quedaba escondida detrás del fondo (`z-index: -1` sin
  capa propia); ahora se ve.
- Ojo: el CSS inicial va en 82 KB gzip (tope 90). Las utilidades de la Agenda van en el CSS global; si se acerca al tope,
  pasar los `tokens-agenda*.css` a la hoja del módulo.

### C-ag4b hecho (2-dic): resumen de la vista, tarjeta rápida y detalle de la cita
- Tailwind en `ResumenVista.tsx`, `Tarjeta.tsx`, `Detalle.tsx`, `DetalleExtras.tsx` y `Origen.tsx`, con
  `clasesResumen.ts`, `clasesTarjeta.ts` y `clasesDetalle.ts`. Se quitaron 120 reglas y 6 animaciones. Mismo método de
  estilos calculados antes/después.
- Tokens nuevos en `tokens-agenda.css`: `text-dato` (0.84rem) y `text-monto` (0.95rem), los tamaños de datos de la
  Agenda; `bg-acento` (el acento sin oscurecer, para barras dentro de paneles con su propio acento) y `text-web`.
- Pedido de Carlos: «Resumen» abierto y «Más filtros» con filtros activos se ven presionados (gris cóncavo, `HUNDIDO`),
  sin el tinte de la paleta.
- R7: el monto de «Promedio por cita» y el ícono de los documentos pasan al color de lectura.
- Corrección: en el detalle, las rayas entre secciones y entre estudios no se veían porque usaban `--ag-line`, que no
  existe en el panel lateral (va fuera de `.ag-page`); ahora se ven. El chip «Admin» de la tarjeta ya no sale doble.
- El zafacón pasa a C-ag4c con el arrastre (el JS le cambia clases mientras se arrastra).

### C-ag4c hecho (2-dic): arrastre, zafacón y paneles
- **Arrastre y zafacón:** el JS (`vistas/arrastre.ts`, `arrastreMes.ts`) crea el clon, el globo y el destello. Ahora les
  pone utilidades (`arr-clon`, `arr-globo`, `arr-destello`, `arr-anillo`, `arr-chispa`) y en `<html>` agrega
  `arrastre-html` junto a sus marcas de estado. Las clases de estado (is-alzada, is-blanco, ag-arr-zafa…) solo marcan.
  Todo en `estilos/tokens-agenda-arrastre.css`. Zafacón en Tailwind (`Zafacon.tsx`).
- Errores encontrados al probar el arrastre en vivo (Playwright con el ratón): el clon conservaba el `z-2` de la cita y
  quedaba detrás del zafacón, y el zafacón no crecía al arrastrar. Se arreglaron con especificidad, sin `!important`.
- **Paneles:** avisos y recordatorios, lista de espera, cobro, exportar, aviso de insumos o facturas por revisar y
  alerta de alergias, con `clasesPaneles.ts`. R7: los íconos de las secciones de Exportar pasan al color tenue.
- Se quitaron 115 reglas (17 080 → 16 957 líneas) y 4 animaciones; `ag-mando` no se usaba.
- Sigue C-ag4d: tareas de la Agenda (`ag-tchip`, `ag-tper`, `tar-aviso`) y la pantalla TV (`tv/*.css`).

### C-ag4d hecho (2-dic): tareas dentro de la Agenda
- Chip de tarea, «+N tareas» y «Tareas del período» en Tailwind (`tareas/ChipTarea.tsx`), con las utilidades
  `chip-tarea` y `casilla-tarea` de `estilos/tokens-agenda-tareas.css` (color por prioridad en --tc). Token `text-chip`.
- El aviso de tareas (módulo Tareas) se sube sobre el zafacón y se oculta al arrastrar desde la Agenda, con un envoltorio
  `contents` y variantes; no se tocó el módulo Tareas. Se quitaron 33 reglas.
- R7: la hora de las tareas de prioridad normal, «+N tareas» y el ícono de «Tareas del período» pasan al color de lectura
  o tenue; prioridad alta sigue en rojo y baja en tenue.
- ~~Pendiente: la pantalla TV~~ (hecha en C-ag6, abajo). El CSS inicial va en 87 KB gzip de 90: Tailwind
  junta las utilidades de todos los módulos en el CSS global. Antes de seguir, propuesta a Carlos: separar el CSS de
  Tailwind por módulo (una entrada aparte para la Agenda con `@source` propio, y `@source not` en la global), o subir el
  tope con un motivo escrito.
- **Pedido de Carlos (2-dic): las tareas en neutro.** El chip de prioridad normal ya no lleva el color de la paleta
  (borde, fondo y casilla en gris); la fila «Tareas» de Día y Semana tampoco. Alta sigue en rojo.
- **Corrección general en `lib/utils.ts`:** `tailwind-merge` no conocía los tamaños propios (`text-2xs`, `text-micro`,
  `text-dato`, `text-monto`, `text-chip`, `text-anio`) ni las sombras propias: los tomaba por colores y `cn()` borraba
  la clase que chocaba (p. ej. `text-chip` frente a `text-foreground`, o la letra blanca de las burbujas del médico).
  Ahora están declarados; al crear un tamaño o sombra nuevos, agregarlos ahí.

### C-ag5 hecho (2-dic): contraste y neutros de la Agenda (paso 1 de `docs/criterios-homogeneidad.md`)
- Tokens `k-relleno` y `m-relleno` (`estilos/tokens-agenda.css`): el color de la cita o del médico con la luminosidad
  limitada a 0.48, para la letra clara encima (turno, cabecera de la tarjeta, burbuja del médico): 4.5:1 o más.
- Los contenedores neutros que tomaban un tinte de la paleta pasan a `bg-muted` (15 lugares), y los fondos al pasar a
  `hover:bg-muted`. La columna de hoy y el mes en curso quedan neutros, con solo su raya de acento.
- Global: `--color-accent` (el hover de las piezas shadcn) es `var(--ck-soft)`, gris en todo el CRM.

### Paso 2 de homogeneidad (2-dic): piezas comunes del kit, en revisión con Carlos
- Nuevas en `components/ecognia`: `Estado`, `Contador`, `CajaIcono`, `BotonMas` (`Insignias.tsx`); `Chip`, `Opcion`,
  `GrupoOpciones`, `Casilla` (`Chips.tsx`); `Dato`, `SeccionPanel`, `Pares`, `Aviso`, `NotaCampo` (`Bloques.tsx`);
  `TarjetaTono` (4 densidades). Tonos comunes en `tonos.ts`. `Boton` gana `presionado` (gris hundido, `aria-pressed`) y
  `ocupado` con `Spinner`.
- Tokens `ok-texto`, `aviso-texto`, `info-texto` con valor propio en claro y oscuro.
- Se ven en `/kit` › «Piezas comunes» con sus estados. Ningún módulo las usa todavía: tras la aprobación de Carlos, la
  Agenda pasa a usarlas.

### C-ag6 hecho (2-dic): CSS propio de la Agenda y pantalla TV (Carlos eligió la opción 1)
- **Reemplazado el 28-dic-2026 (Carlos, tarjeta «Una sola hoja»):** ya no hay `modulos-propios.css` ni `@source not`.
  Todo el CRM usa una sola hoja (≈ 130 KB gzip, se guarda en caché); repetía 218 KB de utilidades. Lo de abajo es historia.
- **CSS por módulo.** `index.css` no busca clases en `modulos/agenda` (`@source not`). La Agenda y la TV cargan
  `estilos/modulos-propios.css` (antes modulo-agenda.css) con su página. Tokens, `@utility` y variantes comunes pasan a `estilos/referencia.css`,
  que importan la hoja global y la del módulo (esta por `@reference`, sin repetir nada).
- **Ojo (para los próximos módulos):** la hoja del módulo lleva el juego COMPLETO de utilidades (todo `src/`), no solo
  las del módulo. Con solo las del módulo, las clases repetidas entre las dos hojas se pisan por orden de carga: el
  marco cambió de tamaño (p. ej. `text-xs` del módulo le ganaba a `md:text-sm` de la global). Con el juego completo y
  ordenado, cada elemento resuelve igual que con una sola hoja (capturas de las 7 vistas idénticas).
- **Peso:** CSS inicial 86 → 73 KB gzip. La Agenda descarga además 39 KB gzip la primera vez (en caché luego).
- **Pantalla TV** (`tv.css`, `tv-aviso.css`, `compartir.css`: 166 líneas fuera). Pantalla de pared, siempre oscura y con
  letra en vw: colores como tokens `tv-*` y tamaños fluidos y efectos como utilidades en `estilos/tokens-agenda-tv.css`,
  `-tv-fila.css` y `-tv-anim.css`; variante `max-tv:` (800 px). Clases en `tv/clases.ts`. La ventana «Pantalla para la
  sala» queda con el kit, con la nota y los pasos en neutro (R7). Tamaños `text-tv-*` declarados en `lib/utils.ts`.
- Probado con datos ficticios: pacientes en espera, aviso grande del llamado («Probar sonido»), «Activar sonido», enlace
  con QR, a 1920, 1280 y 390 px.
