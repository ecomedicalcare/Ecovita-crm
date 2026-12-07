# Reglas para trabajar en este repo

## Arranque y proceso
- **Sesión nueva u otra cuenta: lee primero `docs/traspaso.md`.** Ahí está qué es el proyecto, con qué está hecho, dónde
  quedamos y cómo configurar Claude Code. Al empezar cada chat haz su **arranque (§4)**: los 3 repos, las skills, los
  agentes de IA y los conectores. Coordina con la otra cuenta en «En curso».
- Al cerrar cada ronda, actualiza «Dónde quedamos» del traspaso. Mientras trabajas, haz commit y push seguido y mantén
  «En curso»: el límite de uso puede cortar la sesión, y solo sobrevive lo que está en GitHub.
- **Ahorro de tokens (Carlos, 28-nov-2026): sigue `docs/traspaso.md` §4.3.** Un chat nuevo por ronda, PR con fusión
  automática, pocas capturas y decisiones agrupadas.
- **Planes por tema:** `docs/planes.md`. Cada línea es una regla vigente; lee el plan del tema antes de trabajar en él.
- Responde en español. Este repo (Ecovita-crm) es Ecognia, el sucesor en React + Next.js del CRM ECOMEDICC (PHP).
- **El CRM PHP está congelado (Carlos, 7-dic-2026):** ya no se trabaja en `ecomedicalcare/carcopilator` ni se trae lo
  último de él antes de cada ronda (no más `git pull` ni `tools/extraer-*.mjs` por rutina). **Lo que falte en Ecognia se
  diseña y se construye desde cero aquí**, con el kit y estas reglas, sin portar el PHP. carcopilator queda solo como
  archivo de consulta (datos, tablas y permisos de la copia en /migracion), nunca como plantilla.
- **Skills (Carlos):** al empezar cada sesión, conéctate a `ecomedicalcare/ecovita-skills` (con `add_repo` si falta) y
  lee sus skills. Si una skill aplica a lo que haces, síguela; si choca con estas reglas, mandan estas reglas.
- **CONDICIÓN OBLIGATORIA (Carlos): no se avanza al próximo módulo hasta que el actual esté migrado COMPLETO.** Eso
  incluye estilo, botones, JS, impresos (iguales al CRM y al tamaño de papel configurado), exportaciones y correos: todo,
  sin cabos sueltos. Ningún botón queda abriendo el CRM. Ver `docs/flujo-migracion.md` §0.
- **Sigue `docs/flujo-migracion.md`** en cada ronda. Cada módulo se **reestructura** con la tecnología y el kit nuevos.
  **Se preservan todas sus funciones** (acciones, validaciones, cálculos, PDF, permisos, datos); **solo cambian el estilo
  y el orden de cada acción.** La lista de paridad va en `docs/modulos/<clave>.md` y nada puede faltar. **No se replican
  los errores del CRM PHP:** cada migración los corrige y los anota en la ficha.
- Ramas: nunca trabajar en `main`, que es lo publicado. Cada ronda va en `modulo/<clave>` con un PR hacia `main`; al
  fusionar se despliega solo. Antes de cada commit, `npm run verificar`. Al terminar un módulo, actualiza
  `docs/modulos/README.md`.
- **Máximo 300 líneas por archivo.** Si crece, se divide (componentes, hooks, servicios, una sección por subcarpeta).
  `npm run limite-lineas` lo revisa y el PR queda en rojo si se pasa.

## Datos, permisos y seguridad
- La API usa **PostgreSQL** (`docs/postgres/plan.md`): consultas con `sel`/`uno`/`ej` de `lib/pg.ts`; tablas nuevas o
  cambios solo con una migración nueva en `sql/pg/NNN-*.sql` (`node tools/sql-pg.mjs`). El MySQL del CRM se lee solo para
  la copia en /migracion y nunca se escribe en él. Lo borrado va con `deleted_at` y las listas lo excluyen.
- Mismos permisos que el PHP (`puede_*` en `seguridad.usuario_permisos`; `superadmin` = todos): `conAuth('puede_…')` en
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
  `lib/imagenes.ts`. Las páginas PHP que aún no tienen versión aquí están solo en `lib/crm-pendiente.ts`: no se agregan.

## Diseño (reglas de Carlos)
- **CSS propio (Carlos, 1-dic-2026):** se migra a Tailwind v4 + shadcn/ui (`docs/plan-css-propio.md`). Lo nuevo cumple las
  reglas R1–R10 del plan §6: tokens solo en `apps/web/src/estilos/tokens.css`, primitivas en `components/ui` y
  `components/ecognia`, sin valores arbitrarios, cero CSS nuevo en `modulos/` y el contador de CSS viejo solo baja
  (`npm run css-tope` y `npm run lint-css` en el CI). Lo viejo sigue las reglas de abajo hasta migrarse.
- **Anti-slop (Carlos, 5-dic-2026):** toda pieza o pantalla que se migra a Tailwind + shadcn pasa el criterio
  `ecovita-antislop@ecovita-skills` (`antislop-ui` al construir y `unslop-ui --surface` como pase final), con las reglas
  R11–R14 de `docs/plan-css-propio.md` §6b y las excepciones de `.unslop-ui/taste.md`. Es filtro, no dirección: manda el kit.
- **Impecable:** la skill `ecovita-diseno@ecovita-skills` se consulta SIEMPRE al migrar un módulo (`critique` + `audit` +
  `polish` antes de cerrarlo) y para revisar lo ya migrado. En lo ya migrado, **primero se le muestra a Carlos** cada
  cambio: qué se ve hoy, qué cambiaría y por qué. Solo se aplica lo que apruebe. Mandan el kit y estas reglas. Proceso:
  `docs/revision-impecable.md`.
- **Diseño unificado:** todo el CRM usa el mismo kit (`apps/web/src/kit/`, sin estilos sueltos). Cada pieza (pestañas,
  botones, contenedores, tablas, modales…) se ve igual en todos los módulos y **solo cambia el color de acento**. Si el
  PHP tiene una variante distinta, no se copia: se usa la pieza del kit (`docs/flujo-migracion.md` §1b). La línea gráfica
  sigue el CRM y `docs/guia-diseno-modulos.md` del repo PHP:
  - pestañas liquid y botones `ck-btn`;
  - scroll sin barra nativa;
  - nada que dependa del mouse en táctil;
  - celular, tablet y escritorio, en claro y oscuro.
- **Pestañas y listas:**
  - Las pestañas son siempre `PestanasGoo` (estilo de Configuraciones), con el texto centrado como la Agenda.
  - `PestanasGoo` es para navegar 3 o más secciones; `Alternar`, para 2 o 3 opciones dentro de una tarjeta o modal, sin
    contenedor a lo ancho.
  - Secciones separadas (filtros → pestañas → contenido), sin cajas dentro de cajas y nada pegado (`ck-apilado`).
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
- **Kit y Personalizar:**
  - El módulo `/kit` es la referencia. `npm run auditar-kit` escribe `docs/auditoria-kit.md` y ningún módulo se cierra
    con ✗ (§1h).
  - Todo se adapta a Personalizar (paleta, vidrio, densidad, contenedor, claro y oscuro). El acento va con
    `var(--ck-acc)` o `usePaleta()`, nunca con un color fijo de módulo; solo se fijan los colores semánticos.
  - Los contenedores van con `ck-card` o `.ck-vidrio` (§1f).
- **Gráficas 2D con su vista 3D (Carlos, 28-nov-2026):** toda gráfica de barras o mapa de calor del CRM lleva `Alternar`
  **2D · 3D** y la **burbuja de estado** como mini ventana emergente (el pico marcado; se abre al tocar, pasar o con
  teclado; una sola a la vez). Líneas y donas siguen en 2D. Piezas del kit `kit/graficas/` y `docs/flujo-migracion.md` §1i.
