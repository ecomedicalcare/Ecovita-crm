# Plan · CSS propio de Ecognia (pedido de Carlos, 30-nov-2026)

> **Estado:** propuesta. Se construye solo lo que Carlos apruebe, por rondas `css-N`, cada una en su PR.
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

## 6. Arranque en el chat nuevo (tw-0)
1. Mensaje de §4.1 del traspaso, con la tarea «tw-0 del plan CSS propio».
2. Instalar **Graphify** en la sesión, **no en el repo** (traspaso §7): manda documentos a la API, así que nunca se apunta a
   carpetas con datos de pacientes.
3. Con el grafo:
   - qué componentes y hojas usa cada módulo;
   - qué selectores del PHP siguen vivos;
   - el orden de migración por dependencias.
4. Entregar `docs/auditoria/css-base.md` y las decisiones de §7 en un solo mensaje a Carlos.

## 7. Decisiones para Carlos
1. Confirmar shadcn/ui (Radix) como base de las primitivas, en lugar de seguir con el kit propio.
2. La regla «el acento solo en acciones e indicadores, nunca en texto de lectura».
3. La fuente: ¿la actual del CRM, o Plus Jakarta Sans como en el componente de 21st?
4. El orden: tw-0 → tw-1 → tw-2 → tw-3 → **Agenda (tw-4)** → **Dashboard (tw-5)** → el resto.
