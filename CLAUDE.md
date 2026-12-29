# Reglas para trabajar en este repo

## Arranque y proceso
- **Sesión nueva u otra cuenta: lee primero `docs/traspaso.md`.** Ahí está qué es el proyecto, con qué está hecho, dónde
  quedamos y cómo configurar Claude Code. Al empezar cada chat haz su **arranque (§4)**: los repos (`Ecovita-crm` y `ecovita-skills`), las skills, los
  agentes de IA y los conectores. Coordina con la otra cuenta en «En curso».
- Al cerrar cada ronda, actualiza «Dónde quedamos» del traspaso. Mientras trabajas, haz commit y push seguido y mantén
  «En curso»: el límite de uso puede cortar la sesión, y solo sobrevive lo que está en GitHub.
- **Ahorro de tokens (Carlos, 28-nov-2026): sigue `docs/traspaso.md` §4.3.** Un chat nuevo por ronda, PR con fusión
  automática, pocas capturas y decisiones agrupadas.
- **Novedades (Carlos, 29-dic-2026):** cada PR que cambie algo que se vea o se use agrega su línea en `docs/novedades.md`
  (formato en su cabecera, palabras de la clínica, sin códigos). Es lo que la clínica ve en `/novedades` y lo que avisa la
  campana; lo que se publica sale de «En camino». Lo interno sigue en `docs/CHANGELOG.md`.
- **Planes por tema:** `docs/planes.md`. Cada línea es una regla vigente; lee el plan del tema antes de trabajar en él.
- **Interfaz por módulo (Carlos, 9-dic-2026):** `docs/plan-ui-por-modulo.md` manda en el orden de todo lo visual (línea
  gráfica, Tailwind, rendimiento, homogeneidad, textos). Primero la base común (ui-1 … ui-6); luego cada módulo pasa por
  las fases M0 a M7. Solo Tailwind + piezas Ecognia (Radix por dentro, nada a mano); gráficas con Chart.js.
- Responde en español. Este repo (Ecovita-crm) es **Ecognia**, el CRM de la clínica en React + Next.js.
- **Ecognia no se relaciona con el CRM PHP (Carlos, 7-dic-2026):** el PHP (`ecomedicalcare/carcopilator`) está congelado y
  no es referencia de nada: ni de funciones, ni de diseño, ni de impresos. No se lee, no se compara y no se porta. **Lo
  que falte se diseña desde cero aquí**, se le propone a Carlos y se construye con lo que él apruebe, el kit y estas
  reglas. La única excepción es técnica: la copia de datos de /migracion lee el MySQL viejo (solo lectura).
- **Skills (Carlos):** al empezar cada sesión, conéctate a `ecomedicalcare/ecovita-skills` (con `add_repo` si falta) y
  lee sus skills. Si una skill aplica a lo que haces, síguela; si choca con estas reglas, mandan estas reglas.
- **Skill `ecognia-arquitectura` SIEMPRE (Carlos, 8-dic-2026):** antes de escribir, mover, revisar o explicar código de
  Ecognia, carga `.claude/skills/ecognia-arquitectura` (lenguaje, capas, estructura de cada módulo, API, datos, piezas,
  tokens y pruebas; `plantilla.md` para un módulo nuevo). Ponla también en el encargo de cada subagente que toque código.
- **Mapa del código con graphify (Carlos, 7-dic-2026), para ahorrar tokens:** al abrir el chat,
  `tools/graphify-arranque.sh` lo instala y rehace `graphify-out/` (solo código, local; no se sube).
  - Antes de buscar o leer código, pregúntale al mapa: `graphify def NOMBRE`, `graphify callers NOMBRE` (o `callees`),
    `graphify importers ARCHIVO`, `graphify outline ARCHIVO`, `graphify explain "X"` y `graphify path "A" "B"`. Para
    una pregunta amplia, `graphify query "…"`; para una sección de un .md, `graphify section "título"`.
  - Lee solo las líneas que el mapa señale. Pon esta regla en el encargo de cada subagente que explore código.
  - Después de cambiar código, `graphify update .` (sin IA, segundos). Si el mapa no existe todavía, se trabaja como antes.
- **CONDICIÓN OBLIGATORIA (Carlos): no se avanza al próximo módulo hasta que el actual esté COMPLETO.** Completo es lo
  que Carlos aprobó para ese módulo: estilo, botones, lógica, impresos (al tamaño de papel configurado), exportaciones y
  correos, sin cabos sueltos. Ningún botón abre el CRM viejo.
- **Sigue `docs/flujo-migracion.md`** en cada ronda (lo que en él compare con el PHP ya no aplica). Lo ya construido en
  Ecognia conserva sus funciones (acciones, validaciones, cálculos, PDF, permisos, datos). La ficha de cada módulo
  (`docs/modulos/<clave>.md`) es la lista de lo que Carlos aprobó, y nada de ella puede faltar.
- Ramas: nunca trabajar en `main`, que es lo publicado. Cada ronda va en `modulo/<clave>` con un PR hacia `main`; al
  fusionar se despliega solo. Antes de cada commit, `npm run verificar`. Al terminar un módulo, actualiza
  `docs/modulos/README.md`.
- **Máximo 300 líneas por archivo.** Si crece, se divide (componentes, hooks, servicios, una sección por subcarpeta).
  `npm run limite-lineas` lo revisa y el PR queda en rojo si se pasa.

## Datos, permisos y seguridad
- La API usa **PostgreSQL** (`docs/postgres/plan.md`): consultas con `sel`/`uno`/`ej` de `lib/pg.ts`; tablas nuevas o
  cambios solo con una migración nueva en `sql/pg/NNN-*.sql` (`node tools/sql-pg.mjs`). El MySQL del CRM viejo se lee solo para
  la copia en /migracion y nunca se escribe en él. Lo borrado va con `deleted_at` y las listas lo excluyen.
- Permisos `puede_*` en `seguridad.usuario_permisos` (`superadmin` = todos): `conAuth('puede_…')` en
  cada endpoint y `permiso` en `apps/web/src/modulos/registro.ts`.
- **Seguridad:** cada módulo cumple `docs/seguridad.md`:
  - permiso por ruta y por acción;
  - exportaciones registradas en la bitácora;
  - sin JS en línea, por la CSP;
  - archivos clínicos y firmas nunca públicos.

  `npm run revisar-rutas` lo revisa en el CI.
- Nunca subas `.env`, claves, SQL con datos ni nada de pacientes. Para desarrollo, una base con datos ficticios.
- **Nada depende del CRM viejo (Carlos, 29-nov-2026):** los archivos van a la carpeta propia de Ecognia
  (`docs/plan-desvincular-crm.md`). Imágenes con `urlArchivo()` (`apps/web/src/lib/archivos.ts`) y, en la API,
  `lib/imagenes.ts`. `lib/crm-pendiente.ts` solo se vacía: no se agregan enlaces al CRM viejo; lo que falte se construye aquí.
- **Ecognia limpio (Carlos, 9-dic-2026):** del CRM viejo solo se conserva la ficha de cada
  paciente, «para no tener que agregarlos nuevamente». No quedan citas, historia, imágenes ni reportes, ni ninguna
  conexión con él (ni copia, ni imágenes, ni `procesar-cita.php`). Plan `docs/plan-ecognia-limpio.md` (rondas lim-*). El
  vaciado de producción solo corre con la confirmación escrita de Carlos y después de su respaldo.

## Diseño (reglas de Carlos)
- **Identidad Ecognia (Carlos, 8-dic-2026):** `docs/marca-ecognia.md` es la guía de marca y es obligatoria. Toda pantalla
  nueva, migración o auditoría de estilo pasa su lista del §10: paleta Ecognia por defecto, Ecognia en lo de plataforma y
  la clínica en lo de la empresa, la letra del sistema, la red y el hilo neuronal como símbolo (sin ECG) y nada de
  «ECOMEDICC». Lo que lista su §9 como «Antes» ya no se usa.
- **CSS propio (Carlos, 1-dic-2026):** se migra a Tailwind v4 + shadcn/ui (`docs/plan-css-propio.md`). Lo nuevo cumple las
  reglas R1–R10 del plan §6: tokens solo en `apps/web/src/estilos/tokens.css`, primitivas en `components/ui` y
  `components/ecognia`, sin valores arbitrarios, cero CSS nuevo en `modulos/` y el contador de CSS viejo solo baja
  (`npm run css-tope` y `npm run lint-css` en el CI). Lo viejo sigue las reglas de abajo hasta migrarse.
- **Tailwind al pasar por un módulo (Carlos, 19-dic-2026):** toda ronda que toque las pantallas de un módulo pasa a
  Tailwind el CSS viejo de esas pantallas (borra sus clases de la hoja, quita `style={{}}` y colores fijos) y
  `npm run css-tope` tiene que bajar; solo se exime con el permiso escrito de Carlos para esa ronda. El resto lo hacen
  las rondas `twm-*` de `docs/plan-tailwind-modulos.md`, con su ajuste de diseño y los agentes de estilo de su §5.
- **Anti-slop (Carlos, 5-dic-2026):** toda pieza o pantalla que se migra a Tailwind + shadcn pasa el criterio
  `ecovita-antislop@ecovita-skills` (`antislop-ui` al construir y `unslop-ui --surface` como pase final), con las reglas
  R11–R14 de `docs/plan-css-propio.md` §6b y las excepciones de `.unslop-ui/taste.md`. Es filtro, no dirección: manda el kit.
- **Impecable:** la skill `ecovita-diseno@ecovita-skills` se consulta SIEMPRE al migrar un módulo (`critique` + `audit` +
  `polish` antes de cerrarlo) y para revisar lo ya migrado. En lo ya migrado, **primero se le muestra a Carlos** cada
  cambio: qué se ve hoy, qué cambiaría y por qué. Solo se aplica lo que apruebe. Mandan el kit y estas reglas. Proceso:
  `docs/revision-impecable.md`.
- **Diseño unificado:** todo el CRM usa el mismo kit (`apps/web/src/kit/`, sin estilos sueltos). Cada pieza (pestañas,
  botones, contenedores, tablas, modales…) se ve igual en todos los módulos y **solo cambia el color de acento**. Toda
  variante distinta se resuelve con la pieza del kit (`docs/flujo-migracion.md` §1b). La línea gráfica es la del kit:
  - pestañas liquid y botones `ck-btn`;
  - scroll sin barra nativa;
  - nada que dependa del mouse en táctil;
  - celular, tablet y escritorio, en claro y oscuro.
- **Pestañas y listas:**
  - Las pestañas son siempre `PestanasGoo` (estilo de Configuraciones), con el texto centrado como la Agenda.
  - `PestanasGoo` es para navegar 3 o más secciones; `Alternar`, para 2 o 3 opciones dentro de una tarjeta o modal, sin
    contenedor a lo ancho.
  - Secciones separadas (pestañas → filtros → contenido, como los CRM actuales: la pestaña elige el conjunto y el filtro
    afina dentro; Carlos, 7-dic-2026), sin cajas dentro de cajas y nada pegado (`ck-apilado`).
  - Toda tabla es la de Órdenes (`.ck-lista` + `.ck-filas`, con título «Acciones»), con la paginación del kit dentro de
    la lista y los textos y campos alineados en cada fila.
  - Scroll sutil en todo.

  Ver `docs/flujo-migracion.md` §1c–1e.
- **Responsive y nada cortado:**
  - Cada pieza se ajusta sola entre 240 y 1440 px, también en equipos de menos de 300 px (kit `10-responsive.css`).
  - El texto nunca se corta ni se superpone, y el contenedor nunca se sale ni ensancha la página: se ajusta al contenido o
    pasa a fila deslizable o a varias líneas, en claro y oscuro.
  - Se comprueba en celular, tablet y escritorio antes de cerrar (`tools/qa-responsive.cjs`, `docs/flujo-migracion.md` §1g).
  - Skills de diseño: `ecovita-diseno`, `ecovita-frontend` y `ecovita-uiux` (sin `--persist`; manda el kit).
  - Web moderna: la skill `modern-web-guidance` (`.claude/skills/`, de Google Chrome) se consulta antes de escribir HTML,
    CSS o JS del navegador; si choca con el kit o estas reglas, mandan el kit y estas reglas.
- **Kit y Personalizar:**
  - El módulo `/kit` es la referencia. `npm run auditar-kit` escribe `docs/auditoria-kit.md` y ningún módulo se cierra
    con ✗ (§1h).
  - Todo se adapta a Personalizar (paleta, vidrio, densidad, contenedor, claro y oscuro). El acento va con
    `var(--ck-acc)` o `usePaleta()`, nunca con un color fijo de módulo; solo se fijan los colores semánticos.
  - Los contenedores van con `ck-card` o `.ck-vidrio` (§1f).
- **Espaciado y tarjetas (Carlos, 10-dic-2026):** `docs/reglas-espaciado.md` es obligatorio en toda pantalla nueva,
  migrada o retocada: escala 8/16/24, 8 px dentro de un grupo y 24 entre grupos, un solo margen, relleno igual en los 4
  lados, botones táctiles de 48 px con 8 entre ellos, rejilla de 8 pt, radio exterior = interior + relleno y una sola
  acción principal. **Antes de cerrar cada ronda de interfaz corre el agente `guardian-espaciado`** y ponlo en el encargo
  de cada subagente que toque pantallas.
- **Funcionalidad (Carlos, 14-dic-2026):** antes de cerrar cada módulo corre `probador-botones` (clic en todo) y
  `escritor-pruebas-modulo` (sus pruebas); las fallas se arreglan con `reparador-funciones` (prueba que falla primero) vía
  `/corregir`, y `auditor-contratos` revisa web ↔ API ↔ shared. Plan: `docs/plan-auditores-crm-moderno.md` (Fase 8).
- **Sistema Ecognia (Carlos, 11-dic-2026):** `docs/sistema-ecognia.md` junta todas las reglas (diseño, componentes,
  CRM, API, arquitectura, datos, seguridad y rendimiento) con un código por regla y los principios en orden (P0
  seguridad del paciente → P1 claridad → P2 eficiencia → P3 consistencia → P4 belleza). El agente
  `perfeccionador-ecognia` se corre en modo «construir» al empezar cada ronda y en modo «revisar» antes de cerrarla.
- **Skills de diseño de CRM (Carlos, 14-dic-2026):** al construir o revisar pantallas usa las skills `crm-design-tokens`,
  `crm-data-density`, `crm-forms-ux`, `crm-data-viz` y `crm-a11y-states` (`.claude/skills/`); resumen estas reglas por
  tema y, si chocan, mandan estas reglas. Agentes: `auditor-ui-skills-crm` (revisión) y `refactor-componentes` (dividir
  componentes sin cambiar cómo se ven). Skills externas en `.claude/skills/FUENTES-EXTERNAS.md`.
- **Gráficas 2D con su vista 3D (Carlos, 28-nov-2026):** toda gráfica de barras o mapa de calor del CRM lleva `Alternar`
  **2D · 3D** y la **burbuja de estado** como mini ventana emergente (el pico marcado; se abre al tocar, pasar o con
  teclado; una sola a la vez). Líneas y donas siguen en 2D. Piezas del kit `kit/graficas/` y `docs/flujo-migracion.md` §1i.
