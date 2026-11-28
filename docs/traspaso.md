# Traspaso · empieza aquí (otra cuenta, otra sesión o una IA nueva)

Este archivo es la **memoria del proyecto**: qué es, con qué está hecho, dónde quedamos y cómo seguir. Se actualiza al
cerrar cada ronda (archivo `memoria.md`). Las reglas de trabajo están en [`../CLAUDE.md`](../CLAUDE.md) y mandan.

> **Mapa de toda la documentación:** [`indice.md`](indice.md) (PRD, arquitectura, decisiones, plan de pruebas y ciclo de trabajo).

## 1. Qué es
- **CRM ECOMEDICC** (clínica en República Dominicana): hoy en producción en **PHP + MySQL** (repo
  `ecomedicalcare/carcopilator`, se entrega por zip/FTP; `MAPA-CRM.md` dice qué archivos, tablas y permisos tiene cada módulo).
- **Ecognia** (este repo, `ecomedicalcare/Ecovita-crm`): la migración módulo por módulo a una app moderna. Conviven hasta el
  corte: el PHP sigue en uso y Ecognia se publica en un subdominio. Dueño y quien aprueba todo: **Carlos**.
- **Skills del proyecto** (`ecomedicalcare/ecovita-skills`): plugins de Claude Code que se activan solos con este repo
  (ver §4).

## 2. Con qué está hecho
| Capa | Tecnología | Dónde |
|---|---|---|
| Lenguaje | **TypeScript** en todo (Node ≥ 20.9) | monorepo npm workspaces |
| Web (frontend) | **React 19 + Vite 6 + React Router 7**, SPA. **kit** CSS propio + Tailwind 4 solo para maquetación (sin librerías de componentes) | `apps/web/` · kit en `apps/web/src/kit/` · módulos en `apps/web/src/modulos/<clave>/` |
| API (backend) | **Next.js 15** solo como API (route handlers `app/api/<modulo>/[accion]/route.ts`), JWT con `jose` (access en memoria + refresh en cookie httpOnly), `zod`, `nodemailer`, `bcryptjs` (hash compatible con PHP) | `apps/api/` · lógica en `apps/api/src/modulos/<clave>/` |
| Base de datos | **PostgreSQL 16** (esquemas por área: `seguridad`, `sistema`, `clinico`, `agenda`, `finanzas`, `documentos`, `ocupacional`, `pacs`…). Consultas con `sel`/`uno`/`ej`/`tx` de `apps/api/src/lib/pg.ts` (SQL con parámetros `:nombre`). El MySQL del CRM solo se **lee** para copiar datos en `/migracion` | `sql/pg/NNN-*.sql` (migraciones numeradas; van por la **068**) · plan en `docs/postgres/plan.md` |
| Compartido | Tipos, catálogos y reglas que usan la web y la API | `packages/shared/src/` (compilar con `npm run build -w packages/shared`) |
| PDF / impresos | HTML en el navegador → hojas paginadas (iguales a los mPDF del CRM, tamaño de papel configurable) | en cada módulo (`pdf/`) |
| Publicación | Un solo sitio **iisnode** en SmarterASP (IIS) sirve API y web; al fusionar a `main` se despliega solo | `docs/despliegue-smarterasp.md` · `tools/empaquetar-smarterasp.sh` |
| CI | GitHub Actions, check **«revisar»** = `npm run verificar` | `.github/workflows/` |

`npm run verificar` = límite de 300 líneas por archivo + rutas protegidas (`revisar-rutas`) + typecheck + escaneo de
secretos + build. Debe pasar antes de cada commit.

## 3. Cómo se trabaja (resumen; el detalle está en CLAUDE.md y `docs/flujo-migracion.md`)
1. Antes de un módulo: leer su sección en `MAPA-CRM.md` (carcopilator) y su PHP/JS/CSS; lista de paridad en
   `docs/modulos/<clave>.md`. Se preservan **todas** las funciones; solo cambian estilo y orden. No se copian los errores
   del PHP (se corrigen y se anotan en la ficha).
2. Todo con el **kit** (`PestanasGoo`, `ck-btn`, `.ck-lista`, `Modal`, `Interruptor`…; demostración en `/kit`); solo cambia
   el acento del módulo; claro/oscuro, Personalizar y responsive 240–1440 px.
3. Permisos iguales al PHP: `conAuth('puede_…')` en cada ruta y `permiso` en `apps/web/src/modulos/registro.ts`.
4. Tablas nuevas o cambios → migración nueva `sql/pg/0NN-*.sql` y `node tools/sql-pg.mjs`. Borrado lógico (`deleted_at`).
5. Diseño: Impeccable (`critique` + `audit` + `polish`) antes de cerrar; en lo ya migrado, **mostrar a Carlos** antes.
6. Git: nunca en `main`; rama de trabajo + PR hacia `main`. **Carlos pidió**: fusionar cada PR cuando el CI esté en verde y
   avisarle. Commits y PR en español; nada de `.env`, claves, SQL con datos ni datos de pacientes.
7. Al cerrar: actualizar la ficha del módulo, `docs/modulos/README.md` y `docs/memoria.md` («Dónde quedamos»).

## 4. Arranque de una sesión en otra cuenta de Claude Code (Carlos, 26-nov-2026)
Carlos migra módulos **en paralelo desde otra cuenta**. Cada chat nuevo, en cualquier cuenta, empieza con el **mismo equipo de
trabajo** de esta: los 3 repos, las skills, los agentes de IA y los conectores. Así se sigue migrando y mejorando con el
mismo criterio.

### 4.1 Mensaje para pegar al empezar el chat
> Lee `docs/traspaso.md` de `ecomedicalcare/Ecovita-crm` (rama `main`) y haz el arranque de la §4.2: conecta los repos
> `ecomedicalcare/Ecovita-crm`, `ecomedicalcare/carcopilator` y `ecomedicalcare/ecovita-skills`, carga las skills y los
> agentes de IA, revisa los PR abiertos y las ramas `claude/*` de la otra cuenta, y continúa con: **[módulo o tarea]**.

### 4.3 Ahorro de tokens (Carlos, 28-nov-2026)
El costo grande es **releer el chat entero en cada mensaje**: un chat largo (como el del 27–28-nov, con unos 756 millones de
tokens releídos) gasta mucho más que el trabajo nuevo. Reglas:
1. **Un chat nuevo por ronda.** Se empieza con el mensaje de §4.1. Al cerrar la ronda se actualiza este traspaso y se
   pasa a otro chat.
2. **PR con fusión automática.** Al abrir un PR, se activa «fusionar al pasar las pruebas» (`enable_pr_auto_merge`,
   squash) y **no** se queda vigilando el CI turno por turno. Solo se vuelve si el CI falla. Requiere que el repo tenga
   activado «Allow auto-merge» (GitHub › Settings › General); hasta entonces se vigila como antes.
3. **Modelo según la tarea.** Documentación, traspasos, PR chicos y vigilar el CI: Sonnet. Módulos, cálculos, seguridad y
   decisiones de arquitectura: Opus.
4. **Pocas capturas.** La revisión responsive se hace con el script (`tools/qa-responsive.cjs` o uno en el scratchpad) y
   se mira solo 1 o 2 capturas: escritorio y celular. Las demás se guardan sin abrirlas.
5. **Decisiones agrupadas.** Se le pregunta a Carlos todo junto, una sola vez por ronda.
6. **Agentes solo para leer mucho** (auditorías, investigación, buscar en todo el repo): lo que leen no entra en el
   chat. Para construir no ahorran, porque arrancan de cero.
7. **Lecturas cortas.** Se usa `grep`, `sed -n` o `head` en vez de leer archivos enteros, y no se relee lo que ya se
   leyó. `CLAUDE.md` es corto; los planes están en `docs/planes.md` y se abren solo cuando la ronda toca ese tema.

### 4.2 Lo que hace la IA al empezar (checklist)
1. **Repos:** los 3 tienen que estar en la sesión. Si falta alguno, la IA lo conecta sola con `add_repo` y lo clona en
   `/home/user/<repo>`:
   - `Ecovita-crm`: este repo, donde se trabaja;
   - `carcopilator`: el CRM PHP, la referencia; antes de migrar se hace `git pull` y se lee `MAPA-CRM.md`;
   - `ecovita-skills`: las skills del proyecto.
2. **Skills** (regla de Carlos, CLAUDE.md):
   - Si los plugins cargan solos (`.claude/settings.json` declara el marketplace `ecomedicalcare/ecovita-skills` y activa
     `ecovita`, `ecovita-diseno`, `ecovita-frontend`, `ecovita-uiux` y `ecovita-seguridad`), se aceptan los avisos de
     confianza.
   - Si no cargan, como pasa en claude.ai/code en la nube, la IA **lee las skills directo del repo**:
     `ecovita-skills/plugins/<plugin>/skills/*/SKILL.md` (96 skills en 5 plugins) y las usa igual.
   - **Para que carguen como skills de verdad en la nube** (probado 27-nov): enlazarlas a nivel de usuario y aparecen al
     instante en la herramienta Skill, con sus agentes:
     `for d in /home/user/ecovita-skills/plugins/*/skills/*/; do ln -sfn "$d" ~/.claude/skills/$(basename $d); done` y
     `ln -sf /home/user/ecovita-skills/plugins/{ecovita,frontend}/agents/*.md ~/.claude/agents/` (antes, `mkdir -p` de
     las dos carpetas). No toca ningún repo.
   - Para diseño, siempre Impeccable (`plugins/diseno`): `critique` + `audit` + `polish` antes de cerrar un módulo.
   - Además: `.claude/skills/design-taste-frontend`, solo para movimiento y microinteracciones.
   - A mano en la CLI: `/plugin marketplace add ecomedicalcare/ecovita-skills` y `/plugin install <nombre>@ecovita-skills`.
3. **Agentes de IA:** están en `.claude/agents/` y vienen con el repo; no se instalan. Solo leen; los arreglos los aplica la
   sesión principal.

   | Agente | Para qué |
   |---|---|
   | `auditor-codigo` | Calidad del código |
   | `auditor-paridad` | Comparar con el PHP |
   | `auditor-ui` | Kit y responsive |
   | `auditor-accesibilidad` | Accesibilidad |
   | `auditor-seguridad` | Seguridad |
   | `auditor-datos` | Base de datos PostgreSQL |
   | `auditor-rendimiento` | Rendimiento y carga |
   | `auditor-finanzas` | Finanzas, NCF y e-CF |
   | `auditor-pruebas` | Pruebas con Playwright |
   | `auditor-flujos` | Que los datos cuadren entre módulos |
   | `auditor-responsive` | Matriz de anchos × menú lateral × tema × zoom |
   | `auditor-impresos` | Impresos y vistas previas |
   | `auditor-estados` | Skeleton, error, vacío, sin conexión |
   | `auditor-roles` | Lo que ve cada rol |
   | `auditor-humo` | Consola, red y enlaces en todas las rutas |
   | `auditor-textos` | Textos y glosario |
   | `auditor-latencia` | Cuello de botella: latencia de cada acción por evento de red (D5 de la auditoría final) |
   | `auditor-editor-pdf` | Quill → PDF: lo escrito sale igual en el PDF (espacios, líneas, listas, cuadros) · `docs/plan-editores-impresos.md` |
   | `auditor-collage` | Collages de PACS: casillas iguales, calidad real, pantalla = PDF = papel |
   | `auditor-firmas` | Pads de firma: nitidez, táctil, impreso, evidencia, privacidad |
   | `auditor-escaneo` | Cédula, comprobantes, código de barras, subida de PACS: perspectiva, luz, OCR |

   | `asesor-legal` | Leyes dominicanas con fuente, mapa de datos y borradores de las políticas (`docs/plan-soporte-legal.md`) |

   Los 4 últimos (28-nov) también pueden **editar**, pero solo lo que Carlos apruebe: primero auditan solo leyendo y
   dejan su informe en `docs/auditoria/`. No se ponen a auditar hasta que Carlos lo diga.

   Los planes que los usan son `docs/plan-auditoria-agentes.md` y `docs/plan-auditoria-flujos.md`. Al cerrar un módulo, la
   IA pasa por lo menos `auditor-codigo`, `auditor-paridad` y `auditor-ui`.
4. **Conectores:**
   - GitHub (PR, revisión y fusión) viene con la sesión.
   - Playwright para capturas y pruebas (el plugin o el `require('playwright')` del contenedor).
   - Nada que lea datos de pacientes.
   - Si la cuenta tiene Figma, Lucid u otros, son opcionales.
5. **Entorno de prueba:** §5 y `memoria.md` (cómo probar en local). Se levanta PostgreSQL con datos **ficticios**, se aplican `sql/pg/*.sql`, se crea
   `apps/api/.env.local` a mano y se levantan la API y la web.
6. **Coordinación entre las dos cuentas** (para no pisarse):
   - **Cada cuenta en su rama:** `claude/<nombre-de-la-sesión>` o `modulo/<clave>`, nunca `main`, con PR hacia `main`
     fusionado en verde.
   - **Antes de empezar:** `git fetch origin main`, revisar los PR abiertos y anotar en `docs/en-curso.md` qué módulo toma esta
     cuenta. Dos cuentas no tocan el mismo módulo a la vez.
   - **Migraciones:** el número `sql/pg/NNN` se toma justo antes de crearla, mirando `main` actualizado. Si al fusionar
     choca con la de la otra cuenta, se renumera la propia (y se corre `node tools/sql-pg.mjs`).
   - **Archivos compartidos** (`registro.ts`, `menu-ecognia.ts`, `CLAUDE.md`, este traspaso): cambios pequeños y fusión
     pronto. Si hay conflicto, se une `main` en la rama; nunca se reescribe la historia ni se hace force-push.
   - **Al cerrar cada ronda:** actualizar `memoria.md`, `en-curso.md` y la ficha `docs/modulos/<clave>.md`, para que la
     otra cuenta lo vea.
7. **Memoria:** este archivo, `CLAUDE.md`, las fichas `docs/modulos/*.md` y los informes de `docs/auditoria/`. Lo que no
   esté en GitHub se pierde al acabarse la sesión: commit y push seguido.

## 5. Entorno local de prueba (datos ficticios)
1. `npm ci` y `npm run build -w packages/shared`.
2. PostgreSQL 16 en local; crear una base vacía y aplicar en orden `sql/pg/001…059` (todas las que haya) con `psql -v ON_ERROR_STOP=1 -f` (o desde la pantalla
   `/migracion`).
3. `apps/api/.env.local` desde `.env.example`: `PG*` hacia esa base, secretos JWT nuevos (`openssl rand -base64 48`),
   `COOKIE_SECURE=false`, SMTP de prueba si se prueban correos.
4. Usuario de prueba: insertar en `seguridad.usuarios` uno con `rol = 'superadmin'` y `password_hash` generado con
   `node -e "console.log(require('bcryptjs').hashSync('TU-CLAVE', 12))"` (desde `apps/api`). Pacientes y demás: **ficticios**.
5. `npm run dev` (API + web) o empaquetar como producción: `bash tools/empaquetar-smarterasp.sh`, copiar
   `apps/api/.env.local` a `deploy/sitio/.env.production` y `PORT=4100 node deploy/sitio/server.js`.
6. Pruebas visuales con Playwright (`tools/qa-responsive.cjs`, capturas a 240/280/320/375/768/1024/1440 px).
## 6. Estado y trabajo en curso
Se separaron en dos archivos para que este no crezca sin control:
- **[`memoria.md`](memoria.md)**: dónde quedamos, estado del código, esperando a Carlos, siguiente, cómo probar, pendientes y piezas comunes. Se actualiza al cerrar cada ronda.
- **[`en-curso.md`](en-curso.md)**: lo que está a medias y qué hacer si el límite de uso corta la sesión. Se actualiza en cada push.

## 7. ¿Graphify?
[Graphify](https://github.com/safishamsi/graphify) arma un grafo del código para que la IA lo consulte antes de buscar.
**No hace falta** para seguir: el repo ya está organizado por módulo y estos documentos dicen dónde está cada cosa. Si se
quiere probar: el código lo procesa en local, pero **los documentos los manda a la API de Anthropic** y su modo «siempre
activo» agrega un hook antes de cada búsqueda. Si se instala, que sea en la máquina de quien lo use (no en el repo) y sin
apuntarlo a carpetas con datos de pacientes.
