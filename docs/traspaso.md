# Traspaso · empieza aquí (otra cuenta, otra sesión o una IA nueva)

Este archivo es la **memoria del proyecto**: qué es, con qué está hecho, dónde quedamos y cómo seguir. Se actualiza al
cerrar cada ronda (sección «Dónde quedamos»). Las reglas de trabajo están en [`../CLAUDE.md`](../CLAUDE.md) y mandan.

## 1. Qué es
- **CRM ECOMEDICC** (clínica en República Dominicana): el CRM viejo en **PHP + MySQL** (repo `ecomedicalcare/carcopilator`).
  **Congelado desde el 7-dic-2026** (Carlos): Ecognia no se relaciona con él (no es referencia de funciones, diseño ni
  impresos). Solo la copia de datos de /migracion lee su MySQL.
- **Ecognia** (este repo, `ecomedicalcare/Ecovita-crm`): la migración módulo por módulo a una app moderna. Conviven hasta el
  corte: el PHP sigue en uso y Ecognia se publica en un subdominio. Dueño y quien aprueba todo: **Carlos**.
- **Skills del proyecto** (`ecomedicalcare/ecovita-skills`): plugins de Claude Code que se activan solos con este repo
  (ver §4).

## 2. Con qué está hecho
| Capa | Tecnología | Dónde |
|---|---|---|
| Lenguaje | **TypeScript** en todo (Node ≥ 20.9; el CI y el servidor usan 26) | monorepo npm workspaces |
| Web (frontend) | **React 19 + Vite 6 + React Router 7**, SPA. **Tailwind v4 + shadcn/ui** por dentro con el aspecto del **kit** (`docs/plan-css-propio.md`; el CSS viejo que queda se migra por módulo) | `apps/web/` · kit en `apps/web/src/kit/` · módulos en `apps/web/src/modulos/<clave>/` |
| API (backend) | **Next.js 16** solo como API (route handlers `app/api/<modulo>/[accion]/route.ts`), JWT con `jose` (access en memoria + refresh en cookie httpOnly), `zod`, `nodemailer`, `bcryptjs` (hash compatible con PHP) | `apps/api/` · lógica en `apps/api/src/modulos/<clave>/` |
| Base de datos | **PostgreSQL 16** (esquemas por área: `seguridad`, `sistema`, `clinico`, `agenda`, `finanzas`, `documentos`, `ocupacional`, `pacs`…). Consultas con `sel`/`uno`/`ej`/`tx` de `apps/api/src/lib/pg.ts` (SQL con parámetros `:nombre`). El MySQL del CRM solo se **lee** para copiar datos en `/migracion` | `sql/pg/NNN-*.sql` (migraciones numeradas; van por la **109**) · plan en `docs/postgres/plan.md` |
| Compartido | Tipos, catálogos y reglas que usan la web y la API | `packages/shared/src/` (compilar con `npm run build -w packages/shared`) |
| PDF / impresos | HTML en el navegador → hojas paginadas (iguales a los mPDF del CRM, tamaño de papel configurable) | en cada módulo (`pdf/`) |
| Publicación | Un solo sitio **iisnode** en SmarterASP (IIS) sirve API y web; al fusionar a `main` se despliega solo | `docs/despliegue-smarterasp.md` · `tools/empaquetar-smarterasp.sh` |
| CI | GitHub Actions, check **«revisar»** = `npm run verificar` | `.github/workflows/` |

`npm run verificar` = límite de 300 líneas por archivo + rutas protegidas (`revisar-rutas`) + typecheck + escaneo de
secretos + build. Debe pasar antes de cada commit.

## 3. Cómo se trabaja (resumen; el detalle está en CLAUDE.md y `docs/flujo-migracion.md`)
1. Lo ya migrado conserva todas sus funciones (ficha en `docs/modulos/<clave>.md`). **Lo que falte se diseña desde cero
   en Ecognia** (Carlos, 7-dic-2026): se propone a Carlos, se aprueba y se construye con el kit, sin portar el PHP.
2. Todo con el **kit** (`PestanasGoo`, `ck-btn`, `.ck-lista`, `Modal`, `Interruptor`…; demostración en `/kit`); solo cambia
   el acento del módulo; claro/oscuro, Personalizar y responsive 240–1440 px.
3. Permisos iguales al PHP: `conAuth('puede_…')` en cada ruta y `permiso` en `apps/web/src/modulos/registro.ts`.
4. Tablas nuevas o cambios → migración nueva `sql/pg/0NN-*.sql` y `node tools/sql-pg.mjs`. Borrado lógico (`deleted_at`).
5. Diseño: Impeccable (`critique` + `audit` + `polish`) antes de cerrar; en lo ya migrado, **mostrar a Carlos** antes.
6. Git: nunca en `main`; rama de trabajo + PR hacia `main`. **Carlos pidió**: fusionar cada PR cuando el CI esté en verde y
   avisarle. Commits y PR en español; nada de `.env`, claves, SQL con datos ni datos de pacientes.
7. Al cerrar: actualizar la ficha del módulo, `docs/modulos/README.md` y la sección «Dónde quedamos» de este archivo.

## 4. Arranque de una sesión en otra cuenta de Claude Code (Carlos, 26-nov-2026)
Carlos migra módulos **en paralelo desde otra cuenta**. Cada chat nuevo, en cualquier cuenta, empieza con el **mismo equipo de
trabajo** de esta: los repos (`Ecovita-crm` y `ecovita-skills`), las skills, los agentes de IA y los conectores. Así se sigue migrando y mejorando con el
mismo criterio.

### 4.1 Mensaje para pegar al empezar el chat
> Lee `docs/traspaso.md` de `ecomedicalcare/Ecovita-crm` (rama `main`) y haz el arranque de la §4.2: conecta los repos
> `ecomedicalcare/Ecovita-crm` y `ecomedicalcare/ecovita-skills`, carga las skills y los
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
   - `ecovita-skills`: las skills del proyecto.
2. **Skills** (regla de Carlos, CLAUDE.md):
   - Si los plugins cargan solos (`.claude/settings.json` declara el marketplace `ecomedicalcare/ecovita-skills` y activa
     `ecovita`, `ecovita-diseno`, `ecovita-frontend`, `ecovita-uiux`, `ecovita-seguridad` y `ecovita-antislop`), se aceptan los avisos de
     confianza.
   - Si no cargan, como pasa en claude.ai/code en la nube, la IA **lee las skills directo del repo**:
     `ecovita-skills/plugins/<plugin>/skills/*/SKILL.md` (96 skills en 5 plugins) y las usa igual.
   - **Para que carguen como skills de verdad en la nube** (probado 27-nov): enlazarlas a nivel de usuario y aparecen al
     instante en la herramienta Skill, con sus agentes:
     `for d in /home/user/ecovita-skills/plugins/*/skills/*/; do ln -sfn "$d" ~/.claude/skills/$(basename $d); done` y
     `ln -sf /home/user/ecovita-skills/plugins/{ecovita,frontend}/agents/*.md ~/.claude/agents/` (antes, `mkdir -p` de
     las dos carpetas). No toca ningún repo.
   - Para diseño, siempre Impeccable (`plugins/diseno`): `critique` + `audit` + `polish` antes de cerrar un módulo.
   - **Marca:** antes de diseñar o auditar una pantalla, lee `docs/marca-ecognia.md` (identidad Ecognia, Carlos 8-dic-2026)
     y pasa su lista del §10.
   - **Arquitectura, SIEMPRE** (Carlos 8-dic-2026): `.claude/skills/ecognia-arquitectura`, carga sola desde `main`. Dice
     cómo se escribe y organiza el código de cada módulo (web, API, shared, SQL, piezas, tokens, pruebas) y trae
     `plantilla.md` para un módulo nuevo. Se usa antes de tocar código y va en el encargo de cada subagente.
   - Además: `.claude/skills/design-taste-frontend`, solo para movimiento y microinteracciones.
   - **Auditoría de arquitectura** (Carlos 9-dic-2026): en `.claude/skills/` cargan solas desde `main` el paquete
     `laguagu/claude-code-nextjs-skills` (`react-best-practices`, `next-best-practices`, `shadcn`,
     `supabase-postgres-best-practices`… enlazadas a `.agents/skills/`, versión en `skills-lock.json`; si faltan,
     `npx skills install`) y las propias `postgres-ts-audit` y `nextjs-ts-strict`. Plan: `docs/plan-auditoria-arquitectura.md`.
   - **Modern Web Guidance** (Google Chrome, Carlos 7-dic-2026): `.claude/skills/modern-web-guidance`, carga sola en cada
     chat y cuenta desde `main`. Se consulta antes de HTML, CSS o JS del navegador (diálogos, formularios, accesibilidad,
     rendimiento). Mandan CLAUDE.md y el kit. Actualizar: `bash tools/actualizar-modern-web-guidance.sh`.
   - **Skills de diseño de CRM** (Carlos 14-dic-2026): `.claude/skills/crm-design-tokens`, `crm-data-density`,
     `crm-forms-ux`, `crm-data-viz` y `crm-a11y-states` cargan solas desde `main`. Resumen las reglas de siempre
     (`sistema-ecognia.md`, `reglas-espaciado.md`, `auditoria/estandares/`) por tema; se usan al construir o revisar
     pantallas. Agentes nuevos: `auditor-ui-skills-crm` (UIX, revisa contra las 5) y `refactor-componentes` (REF-C, divide
     componentes sin cambiar cómo se ven).
   - **Skills externas** (Carlos 14-dic-2026, `.claude/skills/FUENTES-EXTERNAS.md`): las 16 de `AutumnsGrove/ClaudeSkills`
     están copiadas en `.claude/skills/` y cargan solas. `czlonkowski/n8n-skills` (plugin `n8n-mcp-skills`) y
     `hookdeck/webhook-skills` (núcleo + proveedores de WhatsApp, correo, pagos, GitHub y Calendly; el marketplace trae
     858) están en `.claude/settings.json`. Si los plugins no cargan (nube), se leen del repo clonado en el scratchpad
     igual que `ecovita-skills`. Para activar otro proveedor: `"<proveedor>-webhooks@webhook-skills": true`.
   - **graphify** (Carlos 7-dic-2026, para ahorrar tokens): mapa del código que se consulta en vez de leer archivos
     (`graphify callers X`, `explain`, `query`…). El gancho de arranque de `.claude/settings.json` corre
     `tools/graphify-arranque.sh`: instala `graphifyy` 0.9.127 si falta y rehace `graphify-out/` en segundo plano (~30 s,
     solo código, local, sin IA; no se sube). Para cambiar de versión, edita el script. Excluidos en `.graphifyignore`.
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

   **Sistema «CRM moderno y limpio» (30-nov, `docs/plan-auditores-crm-moderno.md`)**: 15 auditores más y 5 ampliados
   (`auditor-estados` SKE/EST, `auditor-rendimiento` REN, `auditor-textos` TXT, `auditor-accesibilidad` A11 con axe y
   `auditor-responsive` RES). Todos usan el formato único y los estándares de `docs/auditoria/estandares/`.

   | Agente | Para qué |
   |---|---|
   | `auditor-tokens-paleta` (TOK) | Colores sueltos, tokens, acento y contraste |
   | `auditor-tipografia-jerarquia` (TIP) | Escala, h1 y jerarquía |
   | `auditor-modo-oscuro` (OSC) | Oscuro sin fallos ni destello |
   | `auditor-layout-espaciado` (LAY) | Orden, `ck-apilado` y escala de espacios |
   | `auditor-componentes` (CMP) | Inventario y matriz de variantes × estados |
   | `auditor-tablas-listados` (TAB) | `.ck-lista`, paginación y URL |
   | `auditor-graficas` (GRA) | 2D·3D, burbuja y piezas del kit |
   | `auditor-formularios-validacion` (FRM) | Validación, doble envío y foco |
   | `auditor-patrones-crm` (CRM) | Ficha, vistas guardadas, Ctrl+K, lote y panel |
   | `auditor-navegacion-ia` (NAV) | URL, atrás, menú y permisos |
   | `auditor-privacidad-ui` (PRI) | Datos de pacientes en la URL, el almacenamiento, la consola o la IA |
   | `auditor-microinteracciones-motion` (MOT) | Duraciones, easing y movimiento reducido |
   | `auditor-seguridad-paciente` (SPA) | El paciente correcto, alergias y no mezclar expedientes |
   | `auditor-consistencia-twenty` (TWN) | Patrones de Twenty que encajan con el kit |
   | `auditor-orquestador` (ORQ) | Junta, quita duplicados, puntúa de 0 a 100 y propone tandas |

   Comandos en `.claude/commands/`: `/auditar [rutas]`, `/auditar-area <agente> [rutas]` y `/corregir <ID>`. Entorno y
   capturas con un comando: `docs/auditoria/README.md`.
   **Siempre presentes:** los agentes y comandos viven en el repo (`.claude/agents/`, `.claude/commands/`) y Claude Code
   los carga solo en cada conversación que se abre con Ecovita-crm. No se instalan. Si en un chat no aparecen, es que la
   sesión se abrió fuera del repo: se abre de nuevo con el repo como carpeta de trabajo. Uno creado a mitad de un chat
   aparece en el chat siguiente.

   Los 4 últimos (28-nov) también pueden **editar**, pero solo lo que Carlos apruebe: primero auditan solo leyendo y
   dejan su informe en `docs/auditoria/`. No se ponen a auditar hasta que Carlos lo diga.

   Los planes que los usan son `docs/plan-auditoria-agentes.md` y `docs/plan-auditoria-flujos.md`. Al cerrar un módulo, la
   IA pasa por lo menos `auditor-codigo`, `auditor-paridad` y `auditor-ui`.
4. **Conectores:**
   - GitHub (PR, revisión y fusión) viene con la sesión.
   - Playwright para capturas y pruebas (el plugin o el `require('playwright')` del contenedor).
   - Nada que lea datos de pacientes.
   - Si la cuenta tiene Figma, Lucid u otros, son opcionales.
5. **Entorno de prueba:** §5 y §6.4. Se levanta PostgreSQL con datos **ficticios**, se aplican `sql/pg/*.sql`, se crea
   `apps/api/.env.local` a mano y se levantan la API y la web.
6. **Coordinación entre las dos cuentas** (para no pisarse):
   - **Cada cuenta en su rama:** `claude/<nombre-de-la-sesión>` o `modulo/<clave>`, nunca `main`, con PR hacia `main`
     fusionado en verde.
   - **Antes de empezar:** `git fetch origin main`, revisar los PR abiertos y anotar en «En curso» (§6) qué módulo toma esta
     cuenta. Dos cuentas no tocan el mismo módulo a la vez.
   - **Migraciones:** el número `sql/pg/NNN` se toma justo antes de crearla, mirando `main` actualizado. Si al fusionar
     choca con la de la otra cuenta, se renumera la propia (y se corre `node tools/sql-pg.mjs`).
   - **Archivos compartidos** (`registro.ts`, `menu-ecognia.ts`, `CLAUDE.md`, este traspaso): cambios pequeños y fusión
     pronto. Si hay conflicto, se une `main` en la rama; nunca se reescribe la historia ni se hace force-push.
   - **Al cerrar cada ronda:** actualizar «Dónde quedamos», «En curso» y la ficha `docs/modulos/<clave>.md`, para que la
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

## 6. Dónde quedamos (28-dic-2026)

> **Papelera general (1-ene-2027):** plan v2 aprobado (P1–P5). pap-0 hecha: `docs/modulos/papelera.md`,
> `docs/papelera-plazos-legales.md` y boceto en `/kit` › «Boceto: Papelera» (Carlos lo aprobó). **pap-1 hecha (PR 741):**
> registro `TIPOS_PAPELERA` (16 pestañas, 21 tipos), migración **190**, `GET /api/papelera/{resumen,lista,detalle}` y,
> por pedido de Carlos mientras el abogado valida los plazos, **borrar para siempre pacientes de prueba** (solo superadmin,
> contraseña y nombre escrito, nunca lo fiscal; Pacientes › menú ⋯). Investigación legal del 1-ene: el reglamento del
> expediente (2ª ed., 2023) pide conservación indefinida y que lo electrónico no se elimine (8.3 y 8.14 g): confirma P2.
> **pap-2 hecha:** `POST /api/papelera/restaurar` en los 21 tipos (cada uno con la función de su módulo), con cascada, choques y 24 h
> de quien borró; sin migración. **pap-3 hecha:** pantalla `/papelera`, menú, contador, sobrecupo al restaurar y
> lo desactivado vuelve desactivado (migración **193**). **pap-4 hecha:** borrar para siempre y
> vaciar, solo superadministrador, 5 años de conservación (Carlos; falta que lo confirme el abogado). **pap-5 hecha** (cada módulo manda a
> esta Papelera; se quitaron las propias): el PR espera que Carlos apruebe las capturas, sin fusión automática. **Sigue pap-6**
> (plazos en Configuración, cron de vencidos, aviso «vence pronto»). Leer `docs/modulos/papelera.md` y el plan §8.

> **Corte lim-2 HECHO (30-dic) y envíos en producción (31-dic).** Ecognia corre en https://ecognia.ecomedicc.do con la base
> `db_ab9605_ecognia` (copia de `ecotest`, vaciada: 149 tablas, quedan los 262 pacientes reales). Respaldo
> `ecotest-30dic.dump` en la PC de Carlos; `ecotest` intacta hasta el 6-ene; carpeta `pacs` apartada en
> `_respaldo-corte-30dic` por FTP. Correo: Brevo (principal) + Mailjet (respaldo, cambio automático) en Configuración ›
> Correo SMTP; DKIM de los dos en Cloudflare. Cron: cron-job.org llama `POST /api/cron/agenda` cada 30 min con
> `X-Cron-Key`; `.github/workflows/tareas-programadas.yml` queda de respaldo (GitHub lo corre cada ~8 h). Envíos
> automáticos ENCENDIDOS. Pendiente: quitar el bloque `DB_*` del `.env.production`, borrar `ecotest` desde el 6-ene,
> detener el sitio `crm` (medicrm, solo pruebas; no borrarlo sin ver su carpeta), SMS/WhatsApp cuando Carlos lo pida.
> Trampa: `tools/iisnode-server.js` usa la PRIMERA aparición de cada variable del `.env`; `DROP OWNED` borra el esquema
> `public` (crearlo antes de `pg_restore`).

> **Respaldos · res-2 (1-ene).** Copia en OneDrive del respaldo diario y de los archivos subidos, cifrada, desde
> `/base-datos` (`modulos/respaldos/nube/`, migración 180, `docs/plan-respaldos.md` §8). Usa la app de Microsoft del login y
> su misma dirección de retorno. Conectado en producción el 1-ene. res-3 hecha el mismo día (§9 del plan).

> **`map-1` · Vista aplicaciones (30-dic).** Preferencia `navegacion` (`lateral` | `apps`) en Personalizar › Menú, `data-nav`
> en `<html>` desde `prepintado.ts`, `marco/navegacion.ts` (`useNavegacion`, `ponerNavegacion`, que pasa por
> `usePreferencias`). Celular: con `lateral` la 5.ª pestaña es «Menú» (abre el cajón); con `apps`, «Apps» y el botón del
> menú junto al buscador de /apps. Escritorio con `apps`: sin barra lateral ni margen, «Volver a la barra lateral» en
> `#sidebarPin` y cuadrícula a /apps; /apps trae Inicio en la rejilla. Inicio con el ícono `house`. Prueba
> `e2e/flujos/74-navegacion-apps.spec.ts`. **map-3 hecha distinta al plan:** `marco/apps/BarraModulo.tsx` (perezosa) muestra
> los módulos hermanos del área del menú (`areaDe.ts`, pura, con prueba `apps/web/test/area-barra.test.ts`); los submenús
> salen como desplegable. Sirve para todos los módulos a la vez, sin `secciones.ts` por módulo: las secciones siguen en
> las pestañas de cada página. **map-2 hecha:** saludo y empresa bajo el título de /apps y «Primeros pasos»
> (`PASOS_APPS` en shared, `modulos/apps/pasos.ts`, viajan en `GET /api/apps/kpis` como `pasos`; prueba `pasos-apps.test.ts`).
> **map-final hecha (30-dic):** /apps con `Pagina` + `CabeceraPagina`, sin barra de módulo y miga «Aplicaciones»; cajón del
> celular con `inert`, foco atrapado (`marco/barra/focoCajon.ts`) y ancho `w-cajon` (token); «Menú» marcada dentro de
> módulos; «[» y Ctrl+K vuelven a la barra lateral en modo apps; «Vista aplicaciones» conserva la ruta fuera de Inicio;
> rueda horizontal en la barra del módulo (`BarraModulo.tsx`). **Ronda 2 (30-dic, Carlos: «continúa con los detalles»):**
> aviso «¿Quieres volver al menú lateral?» en /apps (`modulos/apps/VolverLateral.tsx`, se oculta con la X); `resumir()`
> en `areas.ts` quita de la rejilla las áreas de Configuración y, en el celular, «Cuenta y ayuda» (al buscar salen
> todas); RES-002, RES-006 (Cifras del kit), NAV-010 (`actual` en `ItemMenu`) y NAV-011 hechos. Queda RES-008 (KPI en
> 3 col. en tablet: decisión de Carlos del 12-dic).
> **map-4 piloto (31-dic, Carlos aprobó la maqueta «menú propio como Odoo»):** en la vista aplicaciones un módulo con
> menú propio muestra arriba sus secciones, Informes, Configuración y su acción principal (`marco/apps/menuPropio.ts`,
> `MenuPropioBarra.tsx`); el nombre ▾ abre los vecinos y en el celular lo abre el título (`abrirMenuModulo.ts`, perezoso).
> Hechos: Facturación, Agenda (`?nueva=1` abre la cita; la vista sigue a `?vista` y a `location.key`) y Pacientes
> (`?chip=` y `?nuevo=1`, `pacientes/useUrlPacientes.ts`). Configuración enlaza `/configuracion/<área>?s=<sección>`.
> Historia clínica (`?vista=` queda en la dirección, `?crear=1`, `?atender=1`), Certificados y Médico-legales
> (`?estado=`, `?nuevo=1`). Recetas y Órdenes (`?pestana` en las
> dos, `?nueva=`). Compras, Tesorería y Contabilidad (`?tab=`;
> `accion` es opcional). Inventario, Contactos, Reportes, PACS, Nómina, Tareas, Consultorio, Médicos,
> Usuarios, Perfil, Evaluación médica, Vademécum e Ítems. Los de una sola pantalla siguen con la barra de vecinos. «Más ▾» en tablet (useDesborde.ts) y
> PestanasGoo avisa «crm:url» para que el menú marque la sección; la barra copia el relleno de la .ck-page (flujo 77).

> **`av-1…av-7` · Avisos al celular (30-dic, PR #663).** Plan `docs/plan-avisos-tiempo-real.md`. Permisos `puede_avisos_*`,
> Perfil › Avisos, Configuración › Avisos al equipo, Web Push, Inicio › En vivo, avisos de cobros, anulaciones, notas de
> crédito, descuentos, ponche y seguridad (bitácora), y el cierre del día a las 20:00 con el resumen de los lunes. Todo se
> despacha en `/api/cron/agenda` y queda apagado hasta `ecognia_envios_automaticos`. Falta: WhatsApp (plantillas de Meta)
> y `probador-botones` con base de prueba.
>
> **`mov-0…mov-6` · Movimiento y transiciones (29-dic, PR #643–#648).** Plan `docs/plan-auditoria-estilo-movimiento.md`. Conteo
> en el CI (`npm run movimiento-tope`), catálogo en /kit › Movimiento, pieza `Relleno`, utilidades `dur-control/panel/entrada`,
> Eco en reposo y `transition-all` 49→3. Antes/después en `docs/auditoria/informes/2026-12-29-movimiento.md`. Queda mov-2 y
> las 87 `@keyframes` únicas de módulo.
>
> **Comunicación, ronda 3 · Todo en el mismo hilo (2-ene-2027).** Los avisos que envía Ecognia se ven en la conversación del paciente y los hilos
> de una misma persona se unen cuando alguien lo confirma (migración 195, `docs/modulos/conversaciones.md`). Sigue la ronda 4, Automatizaciones, con el sí de Carlos.
>
> **Comunicación, ronda 2 · Un solo menú (1-ene-2027).** «Conversaciones» pasa a «Comunicación» (`/comunicacion`) con las pestañas Conversaciones,
> Recepcionista y Canales; las dos últimas, solo del superadministrador. Sin migración. Detalle en `docs/modulos/conversaciones.md`.
>
> **Comunicación, ronda 1 · Messenger (1-ene-2027).** Tercer canal de Conversaciones, igual que Instagram, apagado de fábrica (migración 189).
> Detalle en `docs/modulos/conversaciones.md`. Falta conectarlo con la página real. Siguen, cada una con el sí de Carlos: todo en el mismo hilo, Automatizaciones, Plantillas juntas y Campañas.
>
> **Micrófono de Eco sin descargas (1-ene-2027).** ElevenLabs con la clave de la voz y, de respaldo, el dictado del navegador; opción «Solo
> gratis» y tope de minutos (migración 188). Detalle en `docs/modulos/eco.md`. Falta probarlo con la clave real y en un iPhone.
>
> **IA, ronda 5 · Citas en el chat (1-ene-2027).** Reservar, cambiar, cancelar y lista de espera dentro del chat, apagado de fábrica, sin
> migración. Detalle en `docs/modulos/eco.md` y `conversaciones.md`. Falta probarlo con las cuentas reales de Meta y el captcha real.
>
> **IA, ronda 4 · Frases libres en la recepcionista (1-ene-2027).** La IA interpreta lo que las reglas no entienden, apagada de fábrica, con
> prueba y banco de frases en Configuración (migración 187). Detalle en `docs/modulos/eco.md`. Falta pasar el banco con la clave real.
>
> **IA, ronda 3 · Conversaciones para un equipo (1-ene-2027).** Bandeja de tres columnas, asignar, notas, etiquetas, plantillas de Meta,
> cita al lado y cifras (migración 186, PR 726). Detalle en `docs/modulos/conversaciones.md`. Falta verlo con las cuentas reales de Meta.
>
> **IA, ronda 2 · Chat de PACS (1-ene-2027).** Respuesta por partes, varias conversaciones, útil/no útil, dictado y un solo panel
> (migración 185, PR 723, aprobada por Carlos). Falta probarla con la clave real. Detalle al final de `docs/modulos/pacs.md`.
> Siguen las rondas 3 a 12 del plan, cada una con su aprobación.
>
> **IA, ronda 1 · Base segura (1-ene-2027).** Nombres tapados en la IA de PACS, tope mensual por módulo con aviso al 80 %, pantalla de
> gasto e IA de respaldo (migración 183). Una llamada nueva a la IA de pago pasa siempre por `conTope` (`apps/api/src/modulos/ia/uso.ts`).
> Falta verlo con la clave real. Sigue la ronda 2 del plan de mejoras de la IA (chat de PACS).
>
> **`eco-21` · Memoria y guías de Eco (31-dic).** Eco recuerda cómo trabaja cada persona (`eco/memoria.ts`) y la IA sigue las guías
> de la clínica (`eco/guias.ts`, Configuraciones › Asistente IA › IA de pago). Migración 179. Aprobada por Carlos el 31-dic; falta probarla con su clave de Claude. PR #667.
>
> **`mov-2`, `mov-8` · Transiciones delicadas (29/30-dic, PR #652, #666, #668).** Auditores MOT/VIS; fundido de 150 ms solo al
> volver a un módulo ya visto (`marco/cruce.ts`, `CRUCE = false` lo quita; cambia en parte lo que Carlos decidió el 27-dic);
> tiempos de pestañas goo, punto de luz y gráficas más cortos; esqueletos con la forma medida de cada pantalla
> (`tools/auditoria/esqueletos-forma.cjs` → `modulos/esqueletos.ts`) y un solo brillo; entrada con tope de 400 ms. La
> respuesta optimista con `startTransition` en Alternar se quitó (pisaba cambios en formularios). JS inicial 299,8/300 KB:
> la hoja «Crear» se baja al pedirla. Queda: T2 sin transición y el elemento compartido (T5).
>
> **`eco-18` · El cerebro de Eco (28-dic).** Lo que Eco no entiende pasa solo a la IA de pago; ella escribe los pasos y Ecognia los corre
> (`eco/plan.ts`), con permisos y «Sí, hazlo». Aprobada por Carlos; falta probarla con su clave de Claude.
>
> **`eco-17` · Eco más orgánica (28-dic).** Un solo icono, la misma esfera de red, en el botón, la cabecera, los avisos y Configuraciones
> (`IconoEco`). Contesta desde la esfera escribiendo al paso de su voz y pasa al chat solo con pasos u opciones. Lista de todas las
> preguntas, 19 recorridos nuevos (56 en total) y cierre al tocar fuera. «Informe médico» y «reporte médico» llevan a PACS › Nuevo
> estudio (`distinguir()` en `eco/texto.ts`). Sin migración. Detalle en `docs/modulos/eco.md`.

> **`seg-s3` · Tanda S3 de la auditoría: velocidad en la web (28-dic).** Al entrar, el telón ya no se espera: mientras corre
> (sin acortarlo) se deja el token listo y bajan marco, preferencias, pantalla y datos del destino (`adelantarEntrada` en
> `marco/precarga.ts`; LAT-007). Inicio precarga sus datos (`modulos/inicio/datos.ts`; LAT-008); el código del `api` de cada
> módulo baja junto con la pantalla (`Datos.prep` en `registro.ts`; REN-308). La precarga en segundo plano solo baja la
> página principal de los módulos que el usuario puede abrir y solo en red 4g (`modulos/precargables.ts`; REN-305/LAT-019).
> Buscador con texto diferido y precarga tras pausa (REN-310); Caja y Contabilidad piden en paralelo (LAT-017); pestañas de
> Inventario en una consulta (LAT-010); el pool espera 45 s antes de soltar conexiones (LAT-016). LAT-011, LAT-012 y LAT-015 ya
> los había cerrado cap-2. No toca CSS (lo lleva el hilo «Pasar el CSS viejo a Tailwind»). Siguen M1, M2 y M3.

> **`seg-s2` · Tanda S2 de la auditoría: kit de modales y formularios (28-dic).** El `Modal` y el `Panel` del kit protegen lo
> escrito solos: si la persona escribió algo y cierra con Esc, el fondo o la ✕, preguntan «¿Descartar los cambios?»
> (`kit/proteccion.ts`); el `antesDeCerrar` del módulo sigue mandando y `sinAvisoCambios` lo apaga en buscadores, Personalizar,
> PIN y contraseña. Una sola pregunta de descarte (`preguntarDescartar`), `aria-modal`, subtítulo anunciado, «Cancelar» con el
> foco en las confirmaciones (`data-autofocus`), Atajos y Vista previa en el `Modal`, avisos iguales sin apilarse, categorías
> de Tareas con flechas, teléfono contado por dígitos y mensajes con ejemplo, teclado del celular en `Campo`
> (`components/ecognia/reglasCampo.ts`), API de usuarios con 400 en español e Inventario que rechaza negativos. Queda para M1:
> el botón «Cancelar» del pie de los modales sin `useCambios` sigue cerrando sin preguntar. Sigue la tanda S3 (velocidad en la web).

> **`cap-1` y `cap-2` · Capacidad para 1.000 usuarios (28-dic).** `docs/plan-capacidad.md`: Server-Timing en toda ruta
> (`lib/medicion.ts`, resumen en `/api/health` con detalle), JSON comprimido en el servidor propio de iisnode, token de
> 280 bytes, Agenda en una petición (`/api/agenda/pantalla` + `sembrar` en `lib/consulta.ts`), conteos de Pacientes en
> una consulta, caché corta del servidor (`lib/cacheCorta.ts`, la borra cualquier escritura), sesión en una consulta,
> migración 171 (índice del expediente) y guardados optimistas en lo reversible. 1.000 personas trabajando normal: p95 de
> 2–7,6 s a 84–121 ms. Sigue cap-3 (núcleos u hospedaje): **lo decide Carlos**.

> **`seg-s1` · Tanda S1 de la auditoría de modales, velocidad y seguridad (27-dic).** Login CSRF cerrado, IP real, cierre de sesión que
> avisa si falla, «Recuperar» sin delatar usuarios, 2FA también con Google o Microsoft para todo el que lo tenga (Carlos, reemplaza A3),
> API sin caché, `/assets` inexistente sin caché, IIS sin X-Powered-By, bcrypt en un hilo aparte, pool de 10, tope de consultas de 30 s en
> el rol (migración **170**), Inventario ya no escribe al leer, doble firma médico-legal y el Caddy del visor (probado con Orthanc real
> en local). Reglas nuevas en `docs/seguridad.md`, al final. Sigue la tanda S2 (kit de modales y formularios).

> **`aud-ui` · Auditoría de interfaz y movimiento (27-dic, PR #619).** La pidió Carlos: Personalizar, claro y oscuro, cambio entre
> módulos, esqueletos y aparición. Informe `docs/auditoria/informes/2026-12-27-interfaz.md` (63/100). Carlos eligió quitar el fundido
> entre módulos. Hechas las tandas S y M: tema automático, nada se cae ni se queda cargando, el 403 nombra el permiso, movimiento con
> `sinMovimiento()` del kit (ya no la constante `REDUCIDO`), tokens `--ck-dur-*`, foco al h1 y «Saltar al contenido», acento legible en
> oscuro, Personalizar reintenta guardar. **Sigue la tanda L** (una sola pieza de carga, las 132 animaciones propias de los módulos,
> PestanasGoo sin goo pesado, cifras y encabezados) y lo que quedó de M: SKE-002/003, HOM-005, MAR-003, MAR-005.

> **`seg-eco` · Auditoría de seguridad de Eco y la recepcionista (27-dic).** La pidió Carlos. Sin inyección SQL ni datos a la vista sin permiso;
> se corrigieron seis fallas de disponibilidad y de límites, con prueba en `apps/api/test/eco-seguridad.test.ts`. Qué cambió y las reglas para rutas
> nuevas: `docs/seguridad.md`, al final. Sin migración ni cambios de pantalla. Lo pendiente lo cierra `seg-claves`.
>
> **`seg-claves` · Claves de Configuraciones cifradas en la base (27-dic).** Pedido por Carlos. Las de la IA de pago y, por el mismo camino, las de
> correo, SMS, WhatsApp y JCE. `lib/secretos.ts` cifra y abre; el arranque cifra las que ya estaban. Sin migración ni cambios de pantalla.
> Prueba: `apps/api/test/seg-claves.test.ts`. Volver a una versión anterior obliga a escribirlas de nuevo.

> **Parte B · PACS (módulo 11) M0–M7 completo, visor incluido (26-dic).** Cero clases `ck-*` fuera de `estudio/visor/`; kit nuevo
> `EnVivoFijo`, `Celda libre/principal`, `Tarjeta` con `ref`. Pulso compara el mismo tramo del mes pasado. Salir sin
> guardar en el editor de plantilla y el nuevo estudio. Textos con tuteo y plurales reales. El probador de botones encontró
> 4 fallos (editor de plantilla roto al entrar por el menú, descarga del instalador, doble guardado, 404 tras la
> papelera), arreglados. El visor también pasó (Carlos: «Hazlo procede»):
> `hayCapaAbierta()`, textos, comparar sin doble pedido, espaciado. `MINUTOS_CRITICO` pasó a `shared/pacs/plazo.ts`
> para que la carga inicial vuelva bajo el tope de 300 KB. **La Parte B está completa.**

> **Parte B · Los chicos (módulo 13) M0–M7 (26-dic).** Cero CSS viejo en Gestión de usuarios, Mi perfil (y el de otro
> usuario), Contactos con su estado de cuenta, Seguros (ARS), Reportes, Ayuda, Centro legal, Certificación e-CF y la copia
> de pacientes (8 hojas borradas; CSS viejo 4 753 → 4 030). Tokens en `estilos/tokens-finanzas.css` (`sg-*`, `rp-*`);
> clases en `seguros/clases.ts`, `reportes/clases.ts` y `perfil/piezas.tsx`. Reportes con `TablaRep` (la tabla del kit) y
> `TarjetaCifra`; Mi perfil con barras 2D·3D, historial paginado de 25 y Seguridad/Actividad como trozos perezosos.
> Usuarios sin salto (CLS 0,164 → 0,011). Espaciado con una acción principal por pantalla. Arreglos: `cubreTarifa` con
> `redondear2`, la búsqueda de Contactos por número solo si lo buscado es número, `aria-current` en la paginación.
> Pendiente del kit (cambia todos los módulos, se le propone a Carlos): en táctil la paginación mide 36 px y el nombre de
> las filas de `Tabla` 42 px. Con esto termina la Parte B salvo PACS (11), que Carlos trabaja desde su otra cuenta.

> **Parte B · Configuración (módulo 12) M0–M7 (26-dic).** Cero CSS viejo en todo `modulos/configuracion`: se borraron sus
> 16 hojas (finanzas, ecf, hub ×3, bitácora, secciones ×7, turnos). CSS viejo 5 670 → 4 753. Tokens en
> `estilos/tokens-configuracion.css` (correo, ficha, certificado, `text-hoja`, rejillas `cfg-*`, `letra-escala`); clases
> en `configuracion/clases.ts`, `hub/clases.ts` y `finanzas/ecf/clases.ts`. Monitor de seguridad con `TarjetasCifra` y
> `BarrasSeries` 2D·3D; `Rango` propio (Slider + CampoNumero) que también usa PACS. Cada sección es perezosa en
> `PaginaArea.tsx` y se precarga al pasar o tocar su pestaña. Textos: «Guardar ajustes de …», Activar/Desactivar.
> En el mismo PR: Ventas sin el 404 tras «Descartar borrador» y datos de la factura en una columna a 390 px.
> Fuera del módulo, sin arreglar: a 240 px TODO el CRM se desborda 4 px (viene del marco, también en /contactos y /nomina).
> Sigue el módulo 13 del plan; PACS (11) sigue con Carlos en su otra cuenta.

> **Parte B · Evaluaciones, Reporte de salud y Empresas (módulo 10) M0–M7 (26-dic).** Cero CSS viejo: se borró
> `reporte-salud.css` y Empresas (lista, ficha y 11 modales) quedó sin clases `ck-*`. Reporte de salud fuera del CSS
> inicial: listo en 4,3 s y 738 KB (antes 14,6 s y 2,3 MB). Detalle en `docs/modulos/reporte_salud.md` y `empresas.md`
> §«Parte B». Sigue el módulo 11 del plan (PACS), que Carlos trabaja desde su otra cuenta: coordinar en «En curso».

> **Parte B · Documentos clínicos (módulo 9) M0–M7 (26-dic).** Cero CSS viejo en las seis partes: Recetas y Órdenes,
> Vademécum, Plantillas, Notas, Certificados y Médico-legales (bandeja, plantillas, ver y firmar, modo paciente y sello).
> CSS viejo 9 128 → 5 833. Tokens por parte (`estilos/tokens-docmed.css`, `-plantillas`, `-certificados`, `-medicolegal*`);
> el papel, el modo paciente y el sello de Médico-legales van como utilidades (`papel-dl`, `kiosco-dl`, `sello-dl`,
> `cuerpo-dl`, `editor-dl-quill`; clases en `medicolegal/firma/clases.ts`). Certificados y Notas no pulen lo que retiran
> fcu-3…fcu-6. Detalle en cada ficha (`docs/modulos/recetas-ordenes.md`, `certificados.md`, `medico-legales.md` §«Parte B»).

> **Parte B · Inventario e Ítems M0–M7 (25-dic).** Cero CSS viejo en los dos módulos (7 hojas borradas; CSS viejo
> 9 611 → 9 128; `estilos/tokens-inventario.css` y un `clases.ts` por módulo), piezas del kit, espaciado revisado. Kit:
> el pie del `Modal` queda dentro del `<form>` (los «Guardar» del pie no enviaban), chips de 48 px en táctil y
> `PestanasGoo` alineada. Detalle en `docs/modulos/inventario.md` §«Parte B». Sigue el módulo 9 del plan (Documentos clínicos).

> **Eco gratis · eco-1 (25-dic, aprobada por Carlos para construir).** Asistente propio sin IA de pago: chat en el marco,
> buscador y guía de Agenda, Pacientes y Ventas, y panel en Configuraciones › Inteligencia › Asistente IA. Migración **153**.
> No se fusiona hasta que Carlos vea las capturas. Plan `docs/plan-eco-gratis.md`, ficha `docs/modulos/eco.md`.

> **Parte B · Contabilidad, Tesorería, Compras y Gasto Express M0–M7 (25-dic).** Cero CSS viejo en los cuatro módulos (7
> hojas borradas; CSS viejo 9 984 → 9 611; `estilos/tokens-finanzas.css`, `tesoreria/clases.ts`, `contabilidad/clases.ts`),
> piezas del kit, gráfica mes a mes 2D · 3D, pestañas y modales de Contabilidad perezosos, espaciado revisado. Arreglado:
> Mayor y Catálogos daban 404 y cambiar de reporte tumbaba la pantalla. Detalle en `docs/modulos/finanzas.md` §«Parte B ·
> Contabilidad…». Sigue el módulo 8 del plan (Inventario e Ítems).

> **Parte B · Ventas, POS y Caja M0–M7 (25-dic).** Cero CSS viejo en `modulos/ventas` y `modulos/pos` (5 hojas borradas;
> `estilos/tokens-ventas.css` y `tokens-pos.css`), piezas del kit, axe limpio, sin saltos de 280 a 1440 px, editor, vista
> y modales perezosos, espaciado revisado. Detalle en `docs/modulos/finanzas.md` §«Parte B · Ventas, POS y Caja».
> Sigue el módulo 7 del plan (Contabilidad, Tesorería, Compras y Gasto Express).

> **Parte B · Historia clínica M0–M7 (25-dic).** Cero CSS viejo (4 hojas borradas, `estilos/tokens-historia.css`), piezas
> del kit, axe limpio, 5 fallas del probador arregladas (atajos, Escape, 404, cambios sin guardar), botones repetidos
> quitados, la consulta manda su versión al guardar y la firma solo sale de consultas cerradas. Detalle y lo que queda
> (Zod de escrituras, colores como tokens, `Chip` táctil) en `docs/modulos/historia_clinica.md` §«Parte B · M1–M7».

> **Respaldos · res-1 (25-dic, Carlos eligió este plan).** Respaldo diario cifrado de toda la base, regla 7/4/12, pantalla
> en `/base-datos` › Respaldos y herramienta para restaurar en una base vacía (`docs/restaurar-respaldo.md`). Migración
> **148** (la 149 es del Consultorio; la siguiente es la 150). Detalle en `docs/plan-respaldos.md` §7. **Falta que Carlos** cree la clave de
> recuperación en producción y descargue un respaldo antes de lim-2 (30-dic), más la copia por FTP de la carpeta privada.
> res-2 hecha el 1-ene (arriba). res-3 (prueba mensual automática de restaurar) hecha el 1-ene.

> **Parte B · Evaluación médica, fallas primero (24-dic, Carlos: «tiene varios inconvenientes»).** Lo lleva esta cuenta;
> **Pacientes lo lleva la otra** (aquí quedó un avance sin PR en la rama `claude/project-thread-xmkxsy`). Corregidas 9
> fallas (se borraba lo escrito, la firma del paciente no dibujaba, laboratorio mal leído…): ficha
> `docs/modulos/evaluacion_medica.md` §«Parte B · fallas corregidas». Aplicados los 3 cambios visibles
> que Carlos aprobó (barra del celular en una fila, una leyenda, sin «Editar» en firmadas). **M0 a M7 en dos entregas:** la 1 (lista, resumen,
> historia y envíos) publicada en el PR #560; las fallas de datos clínicos, en el #561; la 2 (formulario y cierre) en
> `modulo/evaluacion_medica-form` (PR #563), aprobada por Carlos el 25-dic: módulo cerrado en M0 a M7.
> Pendiente de Carlos: desde qué presión deja de salir «Sano». Misma falla de «se borra al volver a la pestaña» por
> revisar en Nómina (BancoNomina, CfgHonorarios, ReglasPonche, FormatosDecl) y Agenda (PanelAvisos).

> **PACS · visor avanzado en la nube (pacs-d6), plan listo (24-dic, Carlos eligió la opción A).** Corrección del 26-dic:
> Carlos NO lo empezó en su otra cuenta; lo construye el hilo «Construir el visor PACS avanzado» (pacs-d6a, ver «En curso»). Plan completo (Claude Doc): https://claude.ai/artifact/JbgMWFmwP4gmNh8GZjNaP1; costos y opciones:
> https://claude.ai/artifact/XpkPXjkXfQou3797V3m68V. Servidor Hetzner CX33 con Orthanc (plugin S3 con cifrado AES-256,
> plugin de autorización que valida contra Ecognia) y OHIF (MIT) adaptado a Ecognia; originales en Cloudflare R2;
> túnel de Cloudflare sin puertos abiertos. Rondas: d6-0 preparación (cuentas, subdominio `visor.`, **HTTPS en Ecognia**,
> revisión legal), d6a servidor, d6b puente → nube, d6c botón «Abrir en visor avanzado» (clave de 30 min por estudio,
> `puede_ver_pacs`, bitácora), d6d avisos al administrador, d6e retención (propuesto 5 años). Falta que Carlos haga d6-0.
> También quedaron fusionados: guía del puente Windows/Mac `/pacs/guia-puente` (#540) y el ticket del portal que sale
> solo al cobrar (qr-3, #541).

> **Parte B · Pacientes M0–M7 (25-dic).** Las 12 hojas viejas de Pacientes borradas (CSS viejo 13 328 → 12 257
> líneas), todo con piezas del kit, «Reintentar» en ficha y editar, cambios sin guardar en el formulario, Análisis y el
> alta perezosos (CSS inicial 88 → 83 KB), axe limpio y espaciado a la escala. Ficha `docs/modulos/pacientes.md`
> §«Parte B · M2 a M7». Siguiente módulo: lo abre el coordinador al fusionarse el PR.

> **Parte B · Agenda y Tareas M0–M7 (24/25-dic).** Nómina e Inicio ya estaban completos. Agenda y Tareas sin CSS viejo
> escrito (8 hojas de Tareas borradas), regla única de la cita en shared (`citaSchema`, `esperaSchema`), error con
> «Reintentar», modales perezosos (Agenda 89 → 64 KB gzip), textos y axe limpio. Ficha `docs/modulos/agenda.md`
> §«Parte B · M1 a M7». Esperan a Carlos los cambios de aspecto y de términos de esa sección. Siguiente módulo: Pacientes.

> **Parte A del plan de interfaz cerrada (23-dic, Carlos eligió «Terminar la base común»).** ui-2, ui-3 y ui-4 ya
> estaban hechos; quedaba el nombre `Contador` repetido (ahora `Conteo` y `ConteoMenu`). `docs/plan-ui-por-modulo.md`
> §«Cierre de la Parte A». Solo queda lim-2 (30-dic; antes, clasificar 48 tablas nuevas en `tools/limpiar/tablas.mjs`).
> **Sigue la Parte B** (M0 a M7 por módulo, Nómina primero). PACS sigue en pausa hasta el piloto con el E2.

> **pacs-m2 · Hallazgo crítico y adenda (22-dic, Carlos: «Acuse registrado, 60 min» y «Adenda firmada aparte»).**
> El informe se marca crítico con una línea. Al firmarlo, el estudio abre «Avisar hallazgo crítico» y se registra a
> quién, cómo y cuándo. Mientras tanto sale en la campana, en la bandeja y en el encabezado; a los 60 min se escribe al
> administrador. La adenda se firma aparte y sale debajo del informe en el PDF; el QR la menciona. Migración **142**.
> Ficha `docs/modulos/pacs.md` §«pacs-m2». Sigue el plan de equipos (D1–D8).

> **pacs-d1 · Puente con los equipos, base (22-dic, Carlos: «Procede» = D1–D8 y N1–N4 como se recomendaron).** Migración
> **143** (puentes, equipos, bandeja `pacs.sin_asignar`, eventos y datos DICOM en estudios e imágenes), API pública
> `/api/pacs/puente/:accion` con la clave del puente (lista de trabajo, recibir, estado) y la regla de unión por número
> **e** ID del paciente en `shared`. Tarjeta «Puente con los equipos» en Configuración › PACS, y toda esa pantalla
> pasó a Tailwind (Carlos: «Pasarla a Tailwind ahora»; CSS 13 978 → 13 923). Detalle en `docs/modulos/pacs.md` §«Puente con los
> equipos». **Sigue pacs-d2** (Orthanc + Worklists + instalador), que necesita la lista de equipos de Carlos.

> **pacs-d2 · El puente para cualquier equipo (22-dic).** Carlos: «debería tener una configuración para que cualquier
> equipo pueda conectarse» (hoy SonoScape E2; a futuro GE o P40 Elite). `tools/puente-pacs/` (Orthanc + Worklists en
> Docker, `puente.mjs`, `instalar.ps1`, `LEEME.md`) y tarjeta «Equipos de imágenes» en Configuración › PACS para dar de
> alta cada equipo por su AE Title. Migración **144**. Falta confirmar en el E2 que tenga Worklist (su ficha solo nombra
> Storage). **Sigue pacs-d3** (bandeja, «Llegó del equipo», clips) y el piloto pacs-d4.

> **pacs-d3 · Bandeja, imágenes del equipo y vinculación (22-dic).** «Imágenes sin asignar» por estudio (asignar,
> descartar), reproceso al dar de alta un equipo, «Llegaron del equipo» en el estudio, unión por el número escrito en el
> ID del paciente con «Confirmar paciente» antes de firmar (Carlos: «Solo si no hay Worklist»; su E2 sí tiene Worklist),
> y vincular el mini PC con código de 10 minutos. Migración **145**. **Sigue** clips MP4 (pacs-d3b) y el piloto pacs-d4
> con las fotos del menú DICOM del E2 que Carlos manda el 23-dic.

> **pacs-d3b · Clips en MP4 (22-dic).** El puente arma el video con ffmpeg y Ecognia lo reproduce en el visor. Migración
> **146**. Sigue el piloto pacs-d4 con el E2.

> **pacs-d3c · Medidas del ecógrafo (22-dic).** El puente lee el DICOM SR y Ecognia llena los campos del informe
> («Medidas del equipo › Llenar campos»). Migración **147**. Los PR de este hilo van con fusión automática (Carlos).

> **pacs-d3d · Aviso del puente (22-dic).** La lista de PACS avisa si el mini PC no late en 10 min, se atasca o deja
> imágenes sin asignar.

> **pacs-d5a · Capturar desde el equipo (22-dic).** Capturadora USB en la salida de video para equipos sin DICOM:
> imagen PNG y clip MP4 desde el estudio.

> **twm-pacs-b · PACS parte B a Tailwind (21-dic, Carlos: «Aprobar lo recomendado»; #497).** Informe, editor,
> nuevo estudio, plantillas, historia, IA, retención y collage en Tailwind + kit; 12 hojas borradas (CSS 14 625 →
> 13 978). Barra fija común `comun/BarraAcciones.tsx`; subida a 280 ms y 8 px ícono-texto (pendientes de la parte A);
> Quill pasa a la capa base (arregla la barra del editor en oscuro, también en Notas y Médico-legales). PACS al 100 %
> en `auditar-kit`.
>
> **Plan del informe de PACS (21-dic, Carlos: «Aprobar lo recomendado», E1–E9).** `docs/plan-informe-pacs.md`: hoja
> única con títulos fijos y campos (mm/cm, volumen), barra como Word, plantillas con el mismo editor (TipTap) y frases
> «/», asistente de IA experto con memoria (Claude por defecto, ChatGPT y Gemini) y mapa vascular arterial + venoso
> unificado por etapas. Sigue **inf-1** en un chat nuevo.

> **Documentos de base (20-dic, pedido de Carlos con la guía «Los 8 documentos…»).** `AGENTS.md` en la raíz y
> `docs/PRD.md`, `DESIGN_SYSTEM`, `ARCHITECTURE`, `DATABASE`, `SECURITY`, `CODE_STYLE`, `TESTING`, `UX_FLOWS`, `API`,
> `DECISIONS`, `ROADMAP`, `DEPLOYMENT` y `CHANGELOG`, hechos desde lo que ya existía; análisis y lo que falta reforzar en
> `docs/base-documentos.md` (el PDF que los junta no se sube: el CI no admite binarios). Al cerrar cada ronda: entrada en
> `CHANGELOG.md` y decisión nueva en `DECISIONS.md`.
>
> **twm-pacs-a · PACS parte A a Tailwind (19-dic, Carlos: «Aprobar lo recomendado» y «Aprobar y subir»; #494).**
> Bandeja, estudio, visor, envío y portal en Tailwind + kit. Se borraron 6 hojas (CSS 14 992 → 14 625 líneas); nota del
> perfeccionador ≈86 → 92. Arreglos de paso: «enviando» del envío, CSV repetido y el menú ⋯ del kit, que no se cerraba
> al navegar (todo el CRM). Quedan para Carlos: la animación de subida (1 s o 280 ms) y la pausa de 4 px entre ícono y
> texto. Del kit, para otra ronda: casillas, chips e interruptor bajo 48 px en táctil, y `PestanasGoo` a 240 px. Sigue
> **twm-pacs-b** (informe, collage, plantillas y el resto de `pacs.css`; ahí se quita el ⚠ «Oscuro» de `auditar-kit`).

> **Plan Tailwind por módulo (19-dic, Carlos: «solo la regla»).** Se comprobó que el CSS viejo no bajaba al pasar por
> cada módulo (`css-tope` solo impide crecer; 99 hojas y ≈ 8 050 líneas en `modulos/`). Regla nueva en `CLAUDE.md`:
> toda ronda que toque las pantallas de un módulo pasa su CSS a Tailwind y `css-tope` baja. Plan
> `docs/plan-tailwind-modulos.md` (twm-pacs-a … twm-chicos, con ajuste de diseño y los agentes de estilo de su §5),
> **aprobado** («Aprobar y subir», #493). Sigue **twm-pacs-a** en un chat nuevo. Sin revisión nueva en el CI.
>
> **pacs-e1 · envío completo de imágenes (19-dic, Carlos: «Si aprobados» y «Aprobar y subir»; fusionado #492).** En
> «Enviar al paciente», «Imágenes que acompañan el informe» (`Alternar`): Collages (todos marcados) / Todas las imágenes
> (originales JPG/PNG, miniatura y casilla) / Solo el informe; peso antes de enviar, tope único de **20 MB** por correo
> (`MAX_MB_ENVIO_PACS`): si pasa, la API responde 413 y la web pide «Mandarlas por el enlace seguro» (nada se corta
> solo, I11); .zip opcional con más de 10; nombres `ECO-0012_img-03.png`; bitácora con ids enviados y omitidos; DICOM
> nunca adjunto. PAC-12 (PDF de verdad), PAC-15 (firmados sin lista: archivos hasta la firma) y PAC-17 (wa.me sin API ya
> no entrega: «¿Lo enviaste?» → acción `whatsapp_enviado`). Config › PACS: `pacs_envio_imagenes`. Arreglo de paso: Next
> cortaba las subidas en 10 MB («No se recibió ningún archivo»); `middlewareClientMaxBodySize` 60 MB y el middleware pone
> 15 MB (60 el collage). Sin migración: la siguiente sigue siendo la **133**. Las rondas siguientes (pl-pacs1…3, pacs-m2,
> map-0…6) van en un chat nuevo (Carlos).
>
> **pacs-m1 · lo firmado queda fijo (19-dic, Carlos: «Si aprobados»; fusionado #491).** Plan
> `docs/plan-pacs-completo.md` (D1–D8 aprobados), agente `auditor-pacs-flujo` y skill `ris-pacs-flujo` (pacs-ag1). Migración
> **132**: lado del estudio, imágenes y QR por versión firmada. Con el informe firmado no cambian imágenes, collages ni
> lado; el QR viejo responde «reemplazado»; el PDF enviado lleva la marca `ecognia-pacs:<QR>` y la bitácora su huella;
> «Informado»/«Entregado» exigen informe firmado y «Entregado» a mano deja su entrega. Ficha `docs/modulos/pacs.md`
> §«Lo firmado queda fijo». Migración siguiente: la **133**. **Sigue pacs-e1** (envío: Collages / Todas las imágenes /
> Solo el informe, collages marcados por defecto, tope claro con enlace, ZIP de más de 10, bitácora de lo omitido).
>
> **ESP-3 · 24 px entre las secciones de la página (19-dic, Carlos eligió la opción A; fusionado #490).** `.ck-page.ck-apilado` y sus
> grupos directos (`.ck-page > .ck-apilado`) van a `gap-6` (`components/ecognia/plantilla-pagina.css`): 24 px en el
> celular y 21 en escritorio (escala en rem). Fuera los `gap` propios de `.vd-page`, `.dm-page` y `.pl-page`. Las 29
> páginas del menú quedan iguales. Los `ck-apilado` de modales y formularios no cambian. Pendiente (guardián ESP-1):
> pasar sus grupos de campos a 8 px, y en la Agenda `clasesLista.ts:33` (`gap-2.5 mb-1.5`, ESP-2). Se le propone a Carlos.

> **doc-4b · Diseño de la hoja de los médico-legales (19-dic, fusionado #487; Carlos aprobó A–E).** El selector «Documento» de
> Plantillas › Diseño de la hoja suma **Legales** (`puede_gestionar_plantillas_doc` + ver legales). Piezas: membrete,
> título, aviso de anulado/revocado, fichas, texto, declaración, otorga, firmas, verificación, legal y pie
> (`medicolegal/pdf/hoja.ts` → `piezasDl`; la hoja de siempre sale idéntica, comprobado byte a byte). Con diseño, el
> texto se reparte en hojas: las listas por punto (siguen numeradas) y las tablas por fila (`medicolegal/pdf/diseno.ts`,
> `paginar` con `.partir`); el archivo PDF se arma hoja por hoja (`htmlABytes`). Cada documento guarda su diseño al
> firmar (`diseno_id`, fuera de la huella SHA-256); lo firmado antes sale con la hoja de siempre. Interruptor
> `dl_diseno_nuevo` apagado. Migración **131** (la siguiente es la **132**). Prueba e2e 23.

> **doc-4a · Diseño de la hoja del informe de PACS y de la evaluación (19-dic, fusionado #486; Carlos aprobó lo
> recomendado).** Plantillas › Diseño de la hoja tiene un selector «Documento» (Recetas · PACS · Evaluación, según
> permisos). Cada tipo con su diseño (`informe_pacs` y `evaluacion` en `documentos.plantillas`) e interruptor
> (`pacs_diseno_nuevo`, `eval_diseno_nuevo`, apagados). El encabezado y el pie se repiten en cada hoja; el cuerpo se
> reparte con el `paginar` de siempre (`evaluaciones/pdf/diseno.ts`, `paginar.ts` en modo `.dz`). «Diseño de siempre»
> sale igual a la hoja de hoy. Al firmar, el informe y la evaluación guardan su diseño (`diseno_id`; `plantilla_id` ya
> era la plantilla de texto del informe). Vista previa en vivo con `kit/documento/VistaPreviaHtml`. Migración **130**
> Prueba e2e 22.

> **doc-3 · Diseño de la hoja de recetas y órdenes (18-dic, fusionado #485; Carlos aprobó B).** Nueva pestaña
> **Plantillas › Diseño de la hoja** (permiso de Indicación médica): recetas, órdenes, referimientos e indicaciones con
> el motor de bloques, UN diseño común (tipo `receta` en `documentos.plantillas`) y cada tipo con su color, símbolo y
> título. Piezas movibles: membrete del médico (logo, centro, número y fecha), paciente, «Lo indicado», lugar/fecha/
> vigencia, firmas y sellos, QR y banda; Datos nuevos `documento.vigencia`, `vigencia_dias` y `vence`. El diseño de
> siempre sale igual a la hoja de hoy («Diseño de siempre» lo restaura); el papel lo manda «Reglas y papel». Cada
> documento guarda la versión con la que salió (`plantilla_id`) y el interruptor «Usar el diseño nuevo»
> (`indicacion_diseno_nuevo`, apagado) decide los nuevos. Imprimir, visor, PDF, correo, ZIP y validación pública usan el
> diseño guardado (`docmed/diseno/`). La ruta `/api/documentos` acepta `receta` con el permiso de Indicación médica.
> Migración **129** (la siguiente es la **130**). Prueba e2e 21. Arreglos del kit: el `Modal` no devuelve el foco si el
> usuario ya pasó a otro campo, y el editor solo muestra «Pasar al…» al elegir un bloque (BTN-1). Sigue **doc-4**
> (médico-legales, evaluación y PACS).

> **doc-2b · Franjas y plantillas en un solo lugar (18-dic, en `modulo/doc-2b`; Carlos aprobó A y C).** El botón
> «Fondo» del editor de documentos pasa a **«Franjas»**: color de las franjas del certificado (membrete, títulos de
> sección como «Signos vitales», texto con línea a la izquierda y banda del pie) con Original, 6 tonos, «Otro color…» o
> «Sin franja» (`pagina.franjas` en shared, variables `--fr-*` con el azul de siempre de respaldo; el sombreado de zona
> de doc-2 ya no se dibuja). Los editores de **certificados y médico-legales viven en Plantillas** (pestañas con el
> editor; `/certificados/plantillas` y `/medico-legales/plantillas` redirigen). Las cifras de recetas solo salen en sus
> pestañas. Arreglo del kit: `PestanasGoo` pone la pastilla cuando las pestañas llegan después (idiomas). Sin migración.
> Sigue **doc-3** (recetas, órdenes, referimientos e indicaciones con encabezado y pie del motor, vigencia como Dato).

> **qr-2b · Portal del paciente (18-dic, en `modulo/qr-2b`, sobre qr-2a; V3, V4 y V6).** `/portal/V-…#k=CLAVE` (o
> `/portal` a mano): número de visita + clave + fecha de nacimiento, 5 intentos fallidos cada 10 minutos por conexión y
> por visita, sesión firmada de 30 minutos (reimprimir el ticket la cierra; en sessionStorage, sin datos del paciente).
> Lista los documentos de la visita con su estado; los listos abren su página de `/validar` con un pase en el fragmento
> (`#pase=`), así la descarga, la bitácora y la retención por cobro (fin-13) son las mismas de qr-1. La evaluación médica
> dice «Se entrega en el centro médico». La primera descarga del informe de PACS deja el estudio «Entregado» (entrega
> `portal`). V6: si la visita del documento ya tiene ticket, /validar muestra «Ir al portal del paciente» en vez de la
> fecha de nacimiento (`GET /api/publico/pase?codigo=`). API `POST /api/publico/portal` (`modulos/visitas/portal.ts`);
> web `modulos/portal`. Sin migración nueva. qr-2a (#482) y qr-2b se fusionan juntos. Sigue doc-3/doc-4.
>
> **qr-2a · Ticket de acceso de la visita (18-dic, en `modulo/qr-2a`; V1–V6 de Carlos).** La visita es el paciente en un
> día (la cita la ancla) y reúne recetas, órdenes, certificados, evaluaciones y estudios de PACS de ese día
> (`documentos.visitas`, número `V-AAAA-NNNNNN`). El «Recibo QR» pasa a **Ticket de acceso**: documentos de la visita con
> su estado, número del estudio en código de barras (`lib/codigoBarras.ts`), QR a `/portal/V-…#k=CLAVE` (la clave va en
> el fragmento) y la clave de 8 caracteres sin letras confusas. Cada impresión genera una clave nueva, solo se guarda su
> huella scrypt, vence a los 90 días y queda en la bitácora (`POST /api/visitas/ticket`, `modulos/visitas`). Se imprime
> desde Agenda, Recetas y Órdenes, PACS, Certificados y Evaluaciones; «Enviar por WhatsApp» con la plantilla nueva
> «Acceso al portal» (Plantillas › Correos › Agenda). **Migración 128.** Sigue **qr-2b**: la página `/portal` (entrada
> con número + clave + fecha de nacimiento, descargas con bitácora, «Entregado» en PACS) y quitar la descarga de
> /validar para los documentos con ticket (V6). Hasta qr-2b el QR del ticket abre una página que todavía no existe.
>
> **qr-1 · Validación pública única (18-dic, fusionado #481; Q1–Q6 de Carlos).** Una sola dirección
> `/validar/:codigo` con el tipo delante del token (IN-, CE-, EV-, PA-, RS-, ML-; `packages/shared/src/validacion.ts`);
> las direcciones viejas de los QR ya impresos redirigen. Sin contenido clínico: paciente con iniciales y últimos 4 del
> documento, sin texto, medicamentos, signos vitales ni procedimiento. El PDF y las imágenes de PACS solo con
> «¿Es usted el paciente?» (fecha de nacimiento → pase de 30 min, `POST /api/publico/pase`, 5 intentos); lo reemplaza la
> clave del portal en qr-2. Mismo límite (20/10 min) y bitácora `seguridad.validaciones` en todas (`lib/validacion.ts`),
> también en la factura. PACS muestra «Anulado». Médico-legal con código opaco (`token_pub`). **Migración 127.** Sigue qr-2.
>
> **doc-5c · Correos de PACS y Evaluaciones (18-dic, fusionado #480).** Plantillas › Correos suma **PACS** (Informe
> listo y Varios informes; `puede_cfg_pacs`) y **Evaluaciones** (`puede_cfg_evaluaciones`). La ventana «Enviar al
> paciente» de los dos abre con el texto de la plantilla publicada ya lleno: si no se toca sale su diseño, si se cambia
> sale lo escrito con el mismo diseño (`correos-motor/modal.ts`). En PACS los enlaces de verificación van fijos debajo del
> mensaje (`anexoPacs`); la evaluación tiene el botón «Verificar mi evaluación» apagado de inicio; el WhatsApp se edita y
> el enlace va al final. Configuración › PACS enlaza a Plantillas › Correos. Datos `estudio.*` y `paciente.apellido`. Sin
> migración (la siguiente sigue siendo la **127**). **doc-5 queda completo. Sigue qr-1.**

> **doc-5b · Correos de la Agenda y médico-legal (18-dic, en `modulo/doc-5b`).** Plantillas › Correos suma **Agenda**
> (Confirmación, Recordatorio, Cambio de cita, Cancelación, Gracias, No asistió; permiso `puede_cfg_notificaciones`) y
> **Médico-legales** (`puede_gestionar_plantillas_doc`, PDF siempre adjunto, sin WA ni SMS). Cada correo de la Agenda
> con su SMS (salvo No asistió) y WhatsApp en confirmación, recordatorio y cambio. **Cambio de cita** nuevo: al mover
> (arrastrar, con la casilla «Avisar al paciente») o editar la fecha u hora, y desde el portal del paciente; muestra
> antes y ahora. Datos `cita.*` en el motor. Notificaciones (SMS, WhatsApp, Correos) y Legales enlazan a Plantillas ›
> Correos. Lleva también el arreglo del foco de `confirmar` (e2e 18). Sin migración (la siguiente sigue siendo la
> **127**). **Sigue doc-5c** (PACS y Evaluaciones) → qr-1.

> **doc-5a · Correos al paciente editables (18-dic, en `modulo/doc-5`).** Plantillas › Correos: Certificados (certificado
> y apostillado), Recetas y órdenes, Facturas (factura y cotización), cada sección con el permiso de edición de su
> módulo. Asunto, mensaje, WhatsApp y SMS con Datos; botón y PDF adjunto; Restaurar al texto de hoy; vista previa en
> escritorio y celular (375 px) con el mismo dibujante que el envío (`packages/shared/src/correo-dibujar.ts`); «Enviarme
> una prueba» a mi correo; Guardar borrador / Publicar / Descartar. Sin publicado sale el texto de hoy. Migración **126**
> (la siguiente es la **127**). **Sigue doc-5b** (Agenda con WA/SMS y Médico-legales) → doc-5c → qr-1.

> **doc-2 · Certificados con el motor de bloques (18-dic, PR al subir).** Plantillas › Certificados tiene el diseño por
> idioma (Encabezado · Cuerpo · Pie con piezas del sistema, carta o media carta, fondo por zona, aviso de cada zona y
> «Pasar al…» para decidir si la firma se repite en cada hoja o va solo en la última), varias hojas solas, logo/firma/
> sello reales y el interruptor «Usar el diseño nuevo» (apagado). Los 6 textos usan el editor con Datos y «Restaurar».
> Sin «Datos del paciente» en el diseño de siempre (Carlos). Migración **125** (la siguiente es la **126**). Detalle en
> `docs/propuesta-doc2.md` §Hecho. **Sigue doc-5** (correos por módulo) → qr-1 → qr-2 → doc-3/doc-4 → acc-2.

> **doc-1 · Motor de documentos por bloques (18-dic).** Formato JSON validado con Zod, dibujante único (vista previa = PDF
> = correo), migración **124** `documentos.plantillas` (la siguiente es la **125**), editor TipTap en `kit/documento/` y
> la pestaña «Editor nuevo · prueba» en Plantillas (solo superadmin). Detalle en «En curso». **Sigue doc-2** (Certificados
> al motor), luego doc-5 → qr-1 → qr-2 → doc-3/doc-4 → acc-2; pacs-ag1… siguen esperando su turno.

> **Nómina COMPLETA (hon-4c2, 18-dic).** hon-4c2a (#471) y hon-4c2b (#472), fusionados en `main`: agentes de cierre sobre toda
> Nómina y todo lo que Carlos aprobó («Apruebo lo recomendado»): espaciado, BTN-003 (foco del `Panel` del kit, afecta a
> todos los módulos), BTN-005…008 y CON-007/008/009/012. Sin migración nueva (la siguiente sigue siendo la **124**).
> Detalle en `docs/modulos/nomina.md` (sección hon-4c2). **Sigue pacs-ag1** → pacs-m1 → pacs-r1 → pacs-r2 → pacs-m2 →
> plan de equipos (espera D1–D8).

> **Honorarios médicos hon-1 … hon-4c1 (17-dic): fusionados en `main`** (último: #466). Migraciones hasta la **123** (la
> siguiente es la 124). Todo el detalle en `docs/modulos/nomina.md` (secciones hon-*) y en `docs/propuesta-hon4.md`.
> - hon-4a1 IR-17 y aviso del 606 · hon-4a2 constancia anual · hon-4b portal «Mis honorarios» (`/mis-honorarios`,
>   permiso `puede_ver_mis_honorarios` al vincular el usuario en la ficha del médico, objetar y «Conforme»).
> - hon-4c1 (P10): reportes «Honorarios por médico / por estudio» (Nómina › Reportes y Reportes › RR. HH., 2D·3D, Excel
>   con bitácora); margen por estudio y producción por médico restan los honorarios (liquidados o «Con estimado»; solo
>   lo cobrado en caja, la ARS queda en Nómina › Honorarios).
> - **Sigue hon-4c2, el cierre de Nómina:** `probador-botones`, `escritor-pruebas-modulo`, `auditor-contratos` y
>   `guardian-espaciado` sobre todo Nómina (incluye ponche y honorarios); las fallas con `reparador-funciones`
>   (`/corregir`); después la ficha `docs/modulos/nomina.md` y `docs/modulos/README.md` como «completo».


> **nom-9 · Reportes y cierre de Nómina (15-dic, Carlos: «Apruebo lo recomendado» dos veces): construida** en `modulo/nom-9`. Pestaña «Reportes» en Nómina y «RR. HH. y nómina» en Reportes (costo por grupo con 2D·3D, provisiones, vacaciones y vencimientos; Excel e impresión con bitácora); cuadre «N» C98–C104. De la auditoría: D5 en toda Nómina (salarios y recibos solo con calcular, aprobar o pagar; grupos de menos de 3 en «Otros»), frenos de cierre (`quincenas-cierre.ts`), mes completo para declarar, INFOTEP de la bonificación en la TSS, separación de funciones y CSV sin fórmulas. Sin migración. Ficha en `docs/modulos/nomina.md` y §7 de `docs/propuesta-nom-reportes.md`. nom-9b cerró los seis pendientes de la auditoría (kit táctil y de cifras, «Recalcular» con confirmación, FIN-6 con la migración 110 y FIN-7). Siguen honorarios (hon-1) y ponche.

> **nom-8 · Salidas y liquidación (15-dic, Carlos: «Apruebo lo recomendado», D1–D9): construida** en `modulo/nom-8`, migración 109 (`nomina.liquidaciones`, tipo `liquidacion` y `etiqueta` en `nomina.periodos`, parámetros de preaviso, cesantía y plazo). «Registrar salida» desde Empleados crea la corrida «Liquidación de X» en Quincenas (promedio del último año ÷ 23.83, preaviso y cesantía por causa, vacaciones, regalía, pactado; préstamos solo de lo adquirido); se corrige o anula antes de aprobar; al aprobar queda de baja. PDF de comunicación a Trabajo y recibo de descargo; avisos de plazo. Ficha en `docs/modulos/nomina.md`. Sigue nom-9.

> **nom-7 · Regalía pascual y bonificación (15-dic, Carlos: «Apruebo lo recomendado», D1–D8): construida** en `modulo/nom-reg`, migración 108 (`nomina.periodos` con tipo y año, `nomina.ajustes_regalia`, parámetros de los topes). Corridas aparte en Quincenas («Regalía 2026», «Bonificación 2025») con volante, banco, pago y asiento de la quincena; base mes por mes con «Corregir base»; utilidad de Contabilidad o a mano con nota; reporte impreso con bitácora; regalía estimada en la ficha › Salario. Ya unida con nom-8v (las ausencias filtran `tipo = 'quincena'`). Siguen: nom-8 (salidas y liquidación) y nom-9 (reportes); antes de cerrar Nómina, `probador-botones` y `escritor-pruebas-modulo`.

> **nom-8v · Vacaciones, licencias y permisos (15-dic, Carlos: «Apruebo lo recomendado», D1–D8), rama `modulo/nom-vac`,
> migración 107 (la siguiente es la 108).** Pestaña Ausencias (calendario + lista + formulario con saldo), ficha ›
> Vacaciones, líneas de vacaciones / permiso sin goce / licencia SFS en la quincena, ausencia del médico en la Agenda y
> licencias en las novedades de la TSS. Detalle en la ficha `docs/modulos/nomina.md`. Sigue en el plan: regalía (nom-7),
> salidas y liquidación (nom-8) y reportes (nom-9).

> **nom-7d · Declaraciones (15-dic, Carlos: «Apruebo lo recomendado», D1–D8), rama `modulo/nom-decl`, migración 106
> (la siguiente es la 107).** Pestaña Declaraciones (TSS, novedades, IR-3, IR-13, DGT-3 y DGT-4), pago con asiento,
> formatos «por confirmar» y vencimientos en Parámetros, permiso `puede_declarar_nomina`. Detalle en la ficha
> `docs/modulos/nomina.md`. Kit: `PestanasGoo` acepta `corta` (nombre corto solo en la rejilla del celular).
> Sigue en el plan: vacaciones y licencias (fila nom-6 del plan), regalía (nom-7), salidas (nom-8) y reportes (nom-9).

> **nom-6 (15-dic, Carlos: «debe elegirse el banco … banreservas, popular, BHD León y una opción de confeccionar»,
> rama `modulo/nom-6`, sin migración; la siguiente sigue siendo la 106).**
> - Cada centro elige su banco en Nómina › Parámetros › Banco de la nómina. Se guarda en `nom_banco_config` (JSON).
> - Hay tres formatos de fábrica y uno personalizado:
>   - Banreservas: separado por comas, con cabecera H.
>   - Popular: ancho fijo, con montos en centavos.
>   - BHD León: «;» con títulos, en .csv.
>   - «Personalizado»: se arma columna por columna, con cabecera, empleado y totales; separado o de ancho fijo; decimales,
>     fecha, códigos de cuenta, sin tildes y extensión.
> - **Ningún banco publica su plantilla:** los de fábrica son un punto de partida por confirmar. «Copiar y ajustar» los
>   vuelve propios. Hay que pedirle a cada banco su archivo modelo y dejar el de fábrica igual.
> - El archivo no sale si no se ha elegido el banco o si a un empleado le falta la cuenta.
> - Motor en `packages/shared/src/nomina-banco.ts` y `nomina-banco-fabrica.ts`.

> **nom-4 hecha (15-dic, «Apruebo lo recomendado», rama `modulo/nom-4`). Migración 105; la siguiente es la 106.**
> - **D1:** el asiento de la quincena (sueldos, aportes e INFOTEP contra TSS, IR-3, INFOTEP, CxC de empleados, otros
>   descuentos y sueldos por pagar) nace al aprobar, fechado al cierre; reabrir lo cancela o lo revierte. Cuentas
>   `nom_cuenta_*_id` en el catálogo base (nuevas 210205 y 210206).
> - **D4, D6 y D8:** se paga por empleado o en lote, por transferencia o cheque (de un banco) o en efectivo (de una caja).
>   Cada pago lleva su asiento contra «Sueldos por pagar», más el impuesto a las transferencias y cheques como gasto
>   bancario. La quincena queda `pagada` con el último recibo. Quien aprueba no paga, y nadie paga su propio recibo.
> - **D7:** no se reabre después de un pago.
> - **D5:** hay un CSV genérico para el banco, con la cuenta descifrada solo al bajarlo.
>   **Falta saber de Carlos qué banco usa la clínica**, para hacer su formato propio.
> - **D2 y D3:** el volante sale en media carta, al imprimir desde Nómina o en la página pública `/volante`. Llega por
>   correo con un enlace de un solo uso que vence en 7 días; solo se guarda su huella, y se gasta al tocar «Ver mi
>   volante» (no al cargar la página).
> - **SEG-7:** `registrarLog(..., { estricto: true })` hace que no salgan sin bitácora estas exportaciones:
>   - la quincena;
>   - el archivo del banco;
>   - el volante;
>   - los documentos de empleados;
>   - el anexo por empleado;
>   - el reporte de salud;
>   - el ZIP de historias clínicas.
> - **Pendiente:** ESP-4 de antes de esta ronda (`CAMPOS` de Empresas con `gap-x-3.5 gap-y-3`, fuera de la escala), que
>   va junto con ESP-6.
> - **Pendiente:** la prueba de punta a punta de aprobar y pagar con un catálogo de cuentas real (la base local no
>   tiene cuentas).

> **Para el chat nuevo (14-dic, otra cuenta): sigue Nómina.** nom-3 (quincenas) está fusionada en `main` (PR de la rama
> `modulo/nom-3`). Migración siguiente: la **103**. Lo que falta, en orden:
> 1. **Pendientes de la auditoría de finanzas de nom-3** (ya hechos: FIN-1 salida en la 1.ª cierra el mes, FIN-2 INFOTEP
>    sobre lo cotizable, FIN-4 la 1.ª simulada pide nota, FIN-5 dependientes ajustan al mes, FIN-7 el saldo del préstamo
>    no se recorta en silencio, escala vacía bloquea). **Quedan:**
>    - **FIN-3 resto:** `parametrosA` (`apps/api/src/modulos/nomina/quincenas-datos.ts`) debe avisar `parametro_falta`
>      (bloquea) si falta una tasa o tope obligatorio (hoy cae a `?? 0`) y `parametro_por_confirmar` (sin bloquear) si un
>      valor viene de prensa; y leer la categoría del empleado a la fecha de la quincena (`leer.ts:18` usa `current_date`).
>    - **FIN-2b:** bonificación del INFOTEP del 0,5 % al empleado (`infotep_empleado_bonificacion` existe y no se usa).
>    - **FIN-6:** guardar el id de la cuota en el origen de la línea (`origen_tipo='cuota'`, hoy guarda préstamo y número).
>    - **FIN-8:** más pruebas (entrada en la 2.ª quincena, parámetros que faltan) y una prueba de integración de la API
>      para aprobar y reabrir (cuotas cobradas y devueltas, novedades parciales).
> 2. **Seguridad:** SEG-7 (`registrarLog` se traga su error: el CSV sale aunque la bitácora falle; es patrón de todo el
>    CRM, decidir con Carlos si las exportaciones deben fallar sin bitácora) y `nomina.isr_escala` sin `creado_por`.
> 3. **Pregunta a Carlos (ESP-6):** `CAMPOS` de `apps/web/src/modulos/empresas/clases.ts:45` usa `gap-x-3.5 gap-y-3`;
>    la regla 8/16/24 pide `gap-4`. Es pieza compartida con Empresas (ya migrado): solo con su aprobación.
> 4. **nom-4:** volante de pago (PDF al tamaño configurado y correo), pago (marcar `pagada`, archivo del banco) y asiento
>    contable de la quincena. Primero la propuesta a Carlos (como `docs/propuesta-nom3.md`), luego construir.
> 5. Después: empresas-7, fin-14d, app-6 (PWA), modo aplicaciones, validaciones y, al final, el dominio.
> Prueba local de quincenas: `pg_ctlcluster 16 main start`, `source e2e/entorno.sh`, `SIN_BASE=1 bash tools/auditoria/levantar.sh`;
> usuarios `e2e` (calcula) y `e2e2` (aprueba); quien calcula no aprueba y quien cobra en la quincena tampoco.

> **Para el chat nuevo (9-dic):** hay cuatro frentes abiertos y ningún PR pendiente.
> 0. **Interfaz por módulo:** `docs/plan-ui-por-modulo.md` (mensaje para pegar al final del plan). ui-1 hecha (#359);
>    **lim-0 hecha** (inventario en `docs/modulos/limpio.md`; Carlos: del CRM viejo solo se quedan los
>    pacientes; decisiones respondidas en su §6; **corte el 30-dic-2026**: hasta
>    entonces van lim-1, lim-3, lim-5 y lim-2). **lim-1a hecha** (esquema en `/base-datos`; `/migracion` solo copia
>    pacientes). **lim-1b hecha** (sin avisos, imágenes ni enlaces del CRM viejo; regla dura en el CI).
>    **lim-3 hecha** (`/reservar`, horas libres sin nombres y script `reservar.js` para la web; Configuración → Horarios →
>    «Reserva en línea»). **lim-5 hecha** (foto, firma y sello con `SubirImagen`; foto del paciente). **lim-3b hecha** (D3b: enlace «Mi cita» para cambiar o cancelar, con aviso de hora ocupada). **lim-2 preparada** (`tools/limpiar-datos.mjs` probado; corre el 30-dic con respaldo y confirmación de Carlos; V1–V9 por confirmar en `limpio.md` §4b). **arq-3 hecha** (migración 098 sin transacción, `buscarPaciente`, bitácora por cursor, Agenda por rangos, N+1 por lotes; `plan-auditoria-arquitectura.md` §4). **ui-2 hecha (11-dic):** D1–D4; fases 2, 1 y 3 (pestaña «Controles» en `/kit` con todos los estados, `auditar-kit` sin ✗, `ck-btn--primary` igual a `<Boton>`, select de 140 px arreglado). **Sistema Ecognia:** `docs/sistema-ecognia.md` + agente `perfeccionador-ecognia` (construir al empezar, revisar al cerrar); Carlos decidió el §99 el 11-dic (radios 8/16/24, botón de 48 px solo en táctil, densidad 4/8/16 · 8/16/24 · 8/24/32 y tamaño por resolución R2). **res-1 hecha (11-dic):** migración 099 (`web_visible`, `web_categoria`, `web_preparacion`, `web_destacado`; al empezar solo los servicios que crean cita), `serviciosWeb()` solo lo marcado, sección «Reserva en línea» en el formulario de Ítems, logo sin imagen rota. **res-2 hecha (11-dic, sin el video: Carlos lo pidió así):** maqueta A en escritorio y tablet (Pasos de 4 tramos, «Tu cita» fija, buscador y grupos, semana con horas libres, `?paso=`). **res-3 hecha (11-dic):** celular y tablet estilo app (`reservar/Movil.tsx`: barra con Atrás, botón fijo abajo con mini resumen y `pb-zona-segura`, pasos que se deslizan, «14 h»; `Opcion` a 48 px en táctil; tarjeta pública a 16 px; `PaginaValidacion` con `movilApp` y `abajo`). Pendiente de res-3 para ui-4: subir `BarraMovil`/`BotonFijo` al kit (SIS-9) y `scroll-padding` bajo la barra fija (SIS-8). **res-4 hecha (11-dic):** confirmación con ✓, boleto, .ics, «Cómo llegar» y «Cambiar o cancelar» (`POST /api/publico/cita` devuelve `codigo`); pie público con el logo Ecognia y `PuntoLuz`. **ui-3a hecha (11-dic, D1–D5 aprobados):** `Insignia`, `Vacio` (3 casos), `Actualizado` + `useConsulta().en`, puente de `.ck-tag`/`.ck-empty`. **ui-3b hecha (11-dic):** `Tabla` (era `Filas`, en `kit/Tabla.tsx`), `TarjetaCifra` (une `KpiChispa` y `Kpi`), mínimo táctil de 48 px en todo el CRM; ui-3 ✅. **ui-4a hecha (11-dic, D1–D6 aprobados):** Modal, Panel, `confirmar()` y menú ⋯ sobre Radix. **ui-4b hecha:** avisos sobre Sonner y `Aviso` de 4 tonos. **ui-4c parte 1 hecha:** un solo `Pasos` y `BarraMovil`/`BotonFijo` en el kit. **Ajustes de ui-4 hechos (11-dic, «apruebo las 5 con color rojo en cancelada»):** relleno de modales, zona segura en la hoja, burbuja dentro del modal, cancelada en `peligro`, errores con `role=alert`. **ui-4c parte 2 hecha (D2 `Formulario`):** ui-4 ✅. **ui-4d hecha:** router de datos (aviso de cambios sin guardar al navegar) y margen 16/24 en el marco. **ui-5 hecha (11-dic):** Recharts fuera; Chart.js lee los tokens `--graf-*` (`estilos/tokens-graficas.css`, mismos colores); pieza `AreaApilada` (`kit/graficas/AreaApilada`, ruta propia) y `TarjetaGrafica sinVista` para línea, dona y área; pie del globo visible en claro; fuera `'use client'`. Preguntas abiertas a Carlos: ámbar de la serie 4 frente al color de aviso, relleno de `.ck-grafcard` a la rejilla (ESP-3), `lg:pt-1` del marco a 8 px y radio del modal (T4). **ui-6a hecha (12-dic):** la red neuronal en un worker (fase 3 de rendimiento; nada cambia a la vista). **ui-6b hecha (12-dic):** vidrio sin recálculo, liquid rail, título de 24 px, pestañas de 40 px, tarjetas de cifras más bajas y logo Ecognia del menú más pequeño (no se quita: Ecognia se venderá como CRM; `marca-ecognia.md` §3). ui-6 ✅ y la base común (ui-1 … ui-6) completa. **lim-4 hecha (12-dic):** prueba de corte `e2e/flujos/11-corte.spec.ts` en el CI (altas de paciente, médico, estudio y cita; 40 rutas sin salida al sistema anterior). Parte A terminada. **Propuestas nuevas (12-dic):** `plan-vista-app.md` (celular como app: encabezado con la «E» de Ecognia sin contenedor y la clínica, **+** que solo crea, pestaña Apps; A1 barra igual para todos y A2 íconos con degradado y color propio **decididas**; faltan A3, A4; **aprobado todo el 12-dic: se construye**; encabezado del celular = E + título en las pestañas y Atrás + ícono del módulo + título dentro; en escritorio, «Vista aplicaciones» en la sección de Configuración del menú). **logo-1 hecha (12-dic):** el marco y el acceso siempre con Ecognia; fuera la tarjeta «Logos del menú». **app-1 hecha (12-dic):** encabezado del celular con la E + título o Atrás + ícono del módulo (colores por módulo en `estilos/tokens-apps.css`, pieza `marco/apps/IconoApp`); Personalizar y el tema en el menú de la cuenta; la clínica en el saludo del Inicio. **ESP-7 y ESP-8 aplicados (12-dic):** línea del saludo a 16/8 px y opciones del menú de la cuenta a 8 px con radio mediano. **app-2/3/4 hechas (12-dic):** barra Inicio · Agenda · + · Pacientes · Apps; hoja «Crear» con una sola lista (`marco/crear.ts`: hoja, botón «Crear» del encabezado en escritorio y Ctrl+K; `?nueva=1`/`?nuevo=1` en Tareas, Empresas y Compras); página `/apps` (`modulos/apps`) y «Vista aplicaciones» al final de Configuración en el menú. **app-5a hecha (12-dic):** la «E» del acceso sin contenedor, «Crear» junto al buscador en escritorio y las 4 tarjetas de «Crear» según el perfil (`INICIALES_PERFIL`); plan maestro del modo aplicaciones en escritorio (sin barra lateral, 4 KPI de ventas, «Volver a la barra lateral», barra de cada módulo con menús): `docs/plan-modo-aplicaciones.md` (map-0…, a futuro). Esperan a Carlos: la barra inferior con el ícono activo elevado y la paleta con el degradado del logo (maquetas antes/después enviadas). **app-5b hecha (12-dic, «apruebo todo»):** «Crear» vuelve a su sitio del encabezado y en `/apps` va a la derecha de su buscador; `/apps` centrada en tablet y escritorio (máx. 1024 px); barra inferior a 8 px con íconos de 24 px y el ícono activo que sube en una pastilla con degradado; paleta Ecognia con el degradado de la «E» del logo en el botón principal y la pestaña activa (`--eco-grad-boton`, el mismo en claro y oscuro, siempre con íconos y letra blancos). El plan del modo aplicaciones (8 KPI) espera. **app-5c hecha (12-dic):** título «Aplicaciones» a la izquierda; las 8 cifras en `/apps` de tablet y escritorio (`GET /api/apps/kpis`, una por permiso: ventas del mes con su cambio, utilidad bruta, por cobrar y por pagar vencido, citas de hoy, pacientes nuevos del mes, estudios por informar y tareas vencidas); buscador de 48 px en táctil como los botones. **app-5d hecha (12-dic):** liquid rail del menú opaco con «Color de la paleta» también en oscuro (antes quedaba al 16 %); pestañas de Personalizar fijas a todo el ancho y opacas, con la pastilla medida sin la escala del modal; fuera la flecha «Volver arriba» (la esquina de abajo a la derecha queda para el asistente de IA); avisos (Sonner y los del encabezado) arriba al centro bajo el encabezado, como Salesforce y HubSpot; «Vista aplicaciones» en el pie del menú sobre Configuración. **app-5e hecha (12-dic):** las 8 cifras de `/apps` en 3 columnas en tablet y los buscadores opacos en todo el CRM (`InputGroup` con `bg-card`; Carlos). **app-4b hecha (12-dic):** en el celular, al abrir un módulo desde Apps (todo lo que no es Inicio, Agenda ni Pacientes), su barra de secciones (`PestanasGoo` principal de la página) sale como rejilla de íconos `ico-app` con el color del módulo (`<main data-app>` + `app-<clave>`; `kit/goo/secciones.ts`); tablet y escritorio sin cambios; las pestañas anidadas, en tarjetas o modales y las que no tienen ícono siguen igual. Falta por módulo (app-7): poner la rejilla arriba, antes de las cifras, donde hoy va más abajo (Reportes, Nómina, Certificados). **app-7 (parte 1) hecha (13-dic):** escaneo app-0 de 41 rutas a 390 px (ninguna ensancha la página); en el celular el marco sube la rejilla de secciones justo bajo el encabezado de la página (antes quedaba 400–1300 px abajo, tras cifras y gráficas; ahora a 190–350 px) y el título grande de esas páginas queda solo para lectores, porque la barra de arriba ya lo muestra (F4); `ORDEN_CELULAR` y `marcarOrden` en `kit/goo/secciones.ts`. **app-7 parte 2 decidida (13-dic, tras investigar Salesforce, HubSpot, Zoho, Dynamics y Odoo; `plan-vista-app.md` §«Decisiones app-7»):** P1 orden en el JSX de cada página (encabezado → secciones → filtros → contenido; luego `ORDEN_CELULAR` deja de reordenar); P2 las vistas (Día/Semana/Mes/Año, «Ver como») con `Alternar`, no rejilla; P3 un solo título en todo el celular; P4 en el celular una acción principal + «⋯»; P5-A se mantiene la rejilla (más de 8 secciones: 7 + «Más»). **app-7 parte 2 (13-dic, rama `modulo/vista-app-13`):** P2 (Día/Semana/Mes/Año de Tareas con `Alternar`), P3 (en el celular el h1 de la raíz de cada módulo queda solo para lectores; `main[data-raiz]` en `Marco.tsx`), P4 (pieza del kit `AccionesCabecera`: en el celular la acción principal + «⋯» con el resto; tablet y escritorio igual; en 26 encabezados y en `/kit`) y P5 (rejilla con más de 8 secciones = 7 + «Más», solo en el celular; `repartir` en `kit/goo/secciones.ts` con prueba) hechos. Espaciado de la barra del calendario de Tareas a 8/24 (guardian). **vista-app-14 (13-dic, pedido de Carlos):** el liquid rail del menú vuelve a estirarse entre módulos (no se reinicia con los repasos del ResizeObserver); con el menú colapsado se marca el módulo y nunca el submódulo escondido (submenú `hidden` al colapsar); el zafacón de la Agenda pasa abajo al centro (la esquina derecha es de Eco Jarvis); maqueta de L2 y L3 en `propuesta-logo-clinica.md` §4. **L2 y L3 decididos (Carlos, 13-dic): A y A** (entra el ícono cuadrado opcional en documentos, reserva y correo; el menú sigue con la inicial). Sigue logo-2. **P1 hecho (13-dic, aprobado por Carlos, por grupos; PR #414 Finanzas, #415 Clínico y #416 Directorios):** en 21 páginas las secciones van justo bajo el encabezado en el JSX, también en escritorio; `FranjaResumen` pone las pestañas antes de las cifras; `PestanasGoo` gana `entre` (Usuarios); `SeccionesHc` en Historia; `ORDEN_CELULAR` ya no reordena (solo h1 e ícono para lectores). app-7 ✅. **Ajustes tras la revisión (13-dic, «aprobado todo»):** ESP-1 (`.ck-actions` con `gap` de 0,5 rem en todo el CRM), el mismo aire antes y después de las secciones (`ck-apilado` en Recetas/Órdenes, Plantillas y Usuarios; el encabezado sin margen propio en todas las medidas), en el celular «Resumen» alineado con la rejilla, `PestanasGoo` con `id`/`aria-controls`/`aria-labelledby`, prop `controla` (Historia, Ítems, Inventario) y, en el celular, baja hasta el contenido si quedó bajo el pliegue; muestra de `entre` en `/kit`. **logo-2 hecha (13-dic, rama `modulo/logo-2`):** Configuración › Mi empresa › nueva sección «Identidad en documentos» (`empresa/Identidad.tsx`): logo principal, logo para fondos oscuros (la pantalla de turnos ya lo usa; en Turnos solo se ve, con enlace a Mi empresa, y fuera `logo_turnos`) e ícono cuadrado opcional (`clinic_icono_path`, público por `/api/publico/logo`); ancho y alto en mm con tope por papel (`PAPELES_LOGO` y `logoEnPapel` en shared, con prueba) y posición izquierda/centro/derecha (`clinic_logo_alinear`); vista previa en vivo con la pieza `components/ecognia/VistaLogo` (receta carta, ticket 80 mm, correo, reserva en celular; utilidades en `estilos/tokens-identidad.css`). Sin migración: son claves de la configuración. Los logos salieron de «Firma y sello». **logo-2b (13-dic, «como en los CRM modernos»):** una sola fuente para los logos (como el Brand Kit de HubSpot o Themes and Branding de Salesforce): migración **100** pasa `tv_logo_path` al logo oscuro si faltaba y vacía la clave vieja; nadie más la lee; el botón «Cambiar en Mi empresa» de Turnos solo sale con el permiso de la clínica (`puedeLogo`). Migración siguiente: la **101**. **logo-3 hecha (13-dic, rama `modulo/logo-3`):** una sola regla para el logo en los impresos (`lib/logoDoc.ts`: `imgLogo`, `filaLogo`, `partesMembrete`; `estiloLogo` y `IdentidadDocs` en `shared/identidad.ts`, que viajan con `/api/marco`). Hay un interruptor por grupo en la tarjeta «Dónde sale el logo»: clínicos, médico-legales, facturas, tickets, correos y reserva. También el interruptor «Tickets en blanco y negro». Son claves de la configuración, sin migración. Se aplica en recetas, PACS, evaluación, notas, salud ocupacional, certificados (con su propio ancho), médico-legales, historia clínica (pdfmake), facturas, tickets de venta, turno, recibo QR y cierres de caja y de la Agenda. Todos los correos a pacientes y empresas (citas, PACS, indicaciones, certificados, evaluaciones, reportes de salud y facturas) llevan una cabecera con el ícono (`cabeceraCorreo`). La reserva usa el ícono o el logo oscuro en modo oscuro. `auditor-impresos` no deja fallas en carta, media carta, A5, 80 y 58 mm (prueba `apps/web/test/logo-doc.test.ts`). Fuera la ruta vieja `images/logoadmin.png` en certificados y médico-legales. **og-1/og-2 hechas (13-dic, rama `modulo/og-enlace`, aprobado por Carlos):** vista previa del enlace en WhatsApp para `/reservar`, `/mi-cita` y `/validar/<documento>` (`docs/propuesta-vista-previa-enlace.md`). Un rewrite de `next.config` manda esas rutas a `app/api/publico/pagina/[...partes]`, que entrega el mismo `index.html` con `<title>` y `og:*` (sin datos del paciente; P0). La imagen 1200 × 630 (`/api/publico/og`, `ImageResponse` de `next/og`, unos 30 KB) lleva el ícono o la inicial de la clínica y el nombre, y respeta el interruptor «Reserva en línea». Falta probarla en WhatsApp real con `APP_URL` de producción. En local, para probar, se copia `apps/web/dist` a `apps/api/public/` (ignorado por git). **«Tickets en blanco y negro» (opción A, Carlos):** atenuado y deshabilitado mientras «Tickets térmicos» está apagado (`Fila apagada`). **Espaciado de Configuración (13-dic, «aplícalos los 4», rama `modulo/espaciado-empresa`):** tarjetas con cuerpo de 24 en los 4 lados (16 en celular) y encabezado 16 × 24; filas `cfg-fila` a 16 con radio 8 y 8 px entre filas seguidas del cuerpo; interruptor con área de toque invisible de 48 × 48 en táctil (`.ck-switch::before`, todo el CRM). **Ajustes de Configuración y deslizables (13-dic, rama `modulo/ajustes-config-14`, aprobado por Carlos):** 24 px entre grupos en el cuerpo de las tarjetas (8 entre filas seguidas); pieza del kit `Deslizable`/`useDesvanecer` (`kit/Deslizable.tsx`): el borde se desvanece mientras queda contenido de ese lado, en Reportes (rangos), Historia (citas de hoy), Tareas (semana) y la barra de secciones de Configuración; F6: en táctil sin flechas en las pestañas y fichas deslizables, solo el desvanecido; la barra de secciones de Configuración baja a 4.5rem y ya no queda tapada por el encabezado. **El dominio queda para el final del plan** (Carlos aún no tiene el subdominio; luego `APP_URL`, HTTPS, claves y la prueba real en WhatsApp). **nom-2 hecha (13-dic, «Si apruebo todo», D1–D7; rama `modulo/nom-2`):** migración **101** (`nomina.conceptos` con 18 de sistema y banderas TSS/ISR/regalía, `novedades`, `prestamos`, `prestamo_cuotas`, `prestamo_movimientos`) y cuenta **110207 Cuentas por cobrar a empleados** (`nom_cuenta_cxc_empleados_id`); pestañas Novedades y Préstamos, Conceptos en Parámetros y «Préstamos y novedades» en la ficha; quien registra no aprueba; tope del 30 % del neto con las cuotas de otros préstamos y propuesta de cuántas cuotas; desembolso, abono, pausar cuota y anular con su asiento y su reverso; solo los descuentos del art. 201 (`revisarDescuento` en shared, con prueba). Piezas del kit K1–K4 en `kit/Formulario.tsx` (`CampoControl`, `ZonaArchivo`, `TITULO_SECCION`, `Filtro`) y el nombre de la fila que envuelve en el celular. **nom-2b (13-dic):** separación de funciones: quien aprueba un préstamo no lo desembolsa y nadie maneja sus propios préstamos ni novedades. Migración siguiente: la **102**. Sigue nom-3 (cálculo de la quincena, que cobra las cuotas y aplica las novedades aprobadas): **nom-3 hecha (14-dic, «Aprobado las 8», rama `modulo/nom-3`):** migración **102** (periodos, recibos, líneas); motor en shared con prueba (D1–D8); pestaña Quincenas (calcular, aprobar por otra persona, reabrir con nota, recibo línea por línea, exportar CSV con bitácora) y Parámetros con «Nuevo valor» y «Cargar la oficial» de la escala del ISR. Migración siguiente: la **103**. Sigue nom-4 (volante, pago y asiento). Sigue app-4b (secciones del módulo como íconos al abrirlo desde Apps), logo-2/3, app-6 (PWA) y `propuesta-logo-clinica.md` (marco siempre Ecognia, logo de la clínica solo en documentos; L1–L3). **Sigue: lim-2 el 30-dic** (con respaldo y confirmación escrita; el video de reglas, cuando llegue, va a `reglas-espaciado.md`; `docs/plan-reservar.md`, res-3…4, maqueta `docs/maquetas/reservar-a.html`). **Reglas nuevas de Carlos:** `docs/reglas-espaciado.md` y el agente `guardian-espaciado` en cada ronda de interfaz (Carlos mandará un video con más reglas). **Logo del menú lateral:** propuesta A/B/C en la conversación del 10-dic (A = quitar el logo grande y dejar ícono + nombre + RNC); decide Carlos, va en ui-6. Carlos decidió: solo Tailwind + piezas Ecognia con Radix por dentro, gráficas con
>    Chart.js, «Actualizado hace…» en vez de pull to refresh, liquid rail en el menú y Ecognia sin datos ni conexión con
>    el CRM viejo (formulario de citas propio en vez de `procesar-cita.php`).
> 1. **Empresas:** **empresas-6 hecha** (factura consolidada con anexo, cobro en Ventas, estado de cuenta, recordatorio y
>    KPI de dinero; migración 093). Sigue **empresas-7** (portal y Eco). Plan `docs/plan-empresas.md`; ficha
>    `docs/modulos/empresas.md`. Migración siguiente: la **099** (097 de lim-2, 098 de arq-3).
> 2. **Rendimiento:** sus fases 3 y 4 entran en la ronda ui-6 del plan de interfaz; cada módulo se mide en su fase M4.
> 3. **Tailwind + shadcn:** ya no va aparte: es la fase M1 de cada módulo en el plan de interfaz.
> 4. **Auditoría de arquitectura (9-dic):** `docs/plan-auditoria-arquitectura.md` (10 cuellos de botella, rondas arq-1 …
>    arq-4 en el plan de interfaz). Carlos aprobó la Fase 1 y las correcciones. **arq-3a hecha** (migración 096, tiempos
>    límite en el servidor) y **arq-1 hecha** (toda gráfica Chart.js pasa por `kit/graficas/Lienzo`). Sigue **lim-2**
>    en la Parte A (vaciado con lista blanca, probado con datos ficticios). Migración siguiente: la **097**.

> **9-dic · Finanzas fin-14 (integridad contable):** 14a hecha (PR #337, migración 087: cuadre, inmutable, períodos
> cerrados). **14b hecha** (migración **094**: `Idempotency-Key` en todo lo que asienta, `lib/idempotencia.ts`; ficha
> `docs/modulos/finanzas.md`). **14c hecha** (migración **095**: `public_id` y alcance en cada ruta financiera,
> `lib/idPublico.ts`). **Siguen** 14d (pruebas del libro mayor y concurrencia) y el cierre con los auditores. Migración
> siguiente: la **096**.

> **9-dic · Nómina: criterios al día antes de empezar.** `docs/plan-nomina.md` §0 reúne lo vigente para un módulo
> nuevo: estructura de la skill, línea gráfica Ecognia, Tailwind + shadcn desde el inicio, la plantilla de página con
> tarjetas de cifra y «Resumen», rendimiento, seguridad y cierre. Manda sobre el resto del plan (de 27-nov). **Sigue
> nom-0** en un chat nuevo: las 12 decisiones del §8 juntas y los parámetros legales verificados.

> **9-dic · Resumen por módulo y empresas-tw:** Médicos y Empresas ya tienen tarjetas de cifra (más pequeñas, con mini
> gráfica), el botón «Resumen» en la fila de las pestañas y un panel propio que alude al módulo. Empresas pasó entero a
> Tailwind + shadcn (`clases.ts`, se borró `empresas.css`) y su ficha va en pestañas (Resumen, Empleados, Evaluaciones,
> Reporte de salud, Correos). Pieza nueva del kit `Filas`/`Celda`. Carlos respondió §13 del plan (todo sí; migración
> 088). **empresas-3 hecha** (empleados, nómina, KPI). **empresas-4 hecha** (jornadas, migración 089). **empresas-5 hecha** (tarifario,
> cotización y aceptación pública, migración 090). **empresas-6 hecha** (factura, cobro, estado de cuenta, migración 093). **Sigue:** empresas-7; luego el estilo de
> tarjetas y panel al resto de los módulos.

> **28-dic · Mudanza de dominio:** Carlos confirmó `ecognia.ecomedicc.do`, cambio de raíz y sin redirección
> (la dirección anterior se quita). Pasos en orden: `docs/plan-dominios.md` §5.

> **9-dic · Dominios:** Carlos eligió la **opción B**: hoy Ecognia queda en un subdominio de `ecomedicc.do` solo para el
> centro (hoy `medicrm.ecomedicc.do`; quiere `ecognia.ecomedicc.do` o `app.ecomedicc.do`, falta confirmar). La **opción A**
> (`ecognia.do` para promocionarlo y `app.ecognia.do` para la aplicación, al venderlo) queda en `docs/plan-dominios.md`.
> En main no había plan de dominios, solo menciones del multiempresa. Ese plan trae la lista para mudarse sin romper nada:
> huellas, Google y Microsoft, la redirección de los QR y las sesiones. Antes, el 8-dic, se hizo noindex (PR #339).
> **Sigue:** Carlos confirma el subdominio y hace A4 (HTTPS, claves, migraciones 084–085, `DOSFA_CLAVE`).

> **8-dic (10) · acc-2/acc-3, Google y Microsoft:** Carlos aceptó A1–A3 recomendadas. Botones en el login (solo con
> claves), unión por correo verificado, vinculación desde Mi perfil, 2FA para admin/superadmin. Migración 085. Falta A4:
> crear las claves con `docs/guia-google-microsoft.md` y probar la entrada real. Ficha `docs/modulos/login.md`.
>
> **8-dic (9) · login-3 / acc-1, llaves de acceso (passkeys):** botón «Entrar con huella o Face ID» en el login y
> tarjeta «Llaves de acceso» en Mi perfil › Seguridad (agregar con contraseña, renombrar, quitar, correo y bitácora).
> Migración 084. Ficha `docs/modulos/login.md` §Llaves. Sigue: probar en equipos reales; acc-2 Google y acc-3
> Microsoft esperan las claves de consola y las decisiones A1–A4 de Carlos; R3 step-up.
>
> **8-dic (8) · seguridad del login (auditoría y refuerzo):**
> - 7 arreglos, de S1 a S7, en `docs/modulos/login.md` § Seguridad:
>   - el contador de fallos ya no se esquiva con intentos en paralelo;
>   - los códigos TOTP y los de respaldo sirven una sola vez aunque lleguen a la vez;
>   - un usuario que no existe se bloquea igual que uno real;
>   - el secreto del 2FA se guarda cifrado (`DOSFA_CLAVE`);
>   - aviso por correo cuando alguien entra desde un navegador nuevo;
>   - el usuario se normaliza antes de buscarlo.
> - Quedan R1–R3 (IP detrás del proxy, intentos al activar el 2FA y reautenticación para acciones delicadas).
> - **Producción:** poner `DOSFA_CLAVE`.

> **8-dic (7) · textos P1–P4 aplicados (Carlos los aprobó):**
> - Las validaciones públicas tratan de usted; también los mensajes de su API («desde su conexión…»).
> - «anulado» en lugar de «invalidado»; «… válido» en todos los títulos de estado.
> - El login dice «Entrando…» en lugar de «¡Bienvenido!».
> - La identidad Ecognia queda cerrada (id-0 a id-7). **Sigue:** lo que Carlos elija (login-3 o el siguiente módulo).

> **8-dic (6) · id-7, cierre de la identidad Ecognia:**
> - Ficha `docs/modulos/identidad-ecognia.md` (id-0 a id-6, lo aprobado y dónde vive) y fila en `docs/modulos/README.md`.
> - Repaso final (`unslop-ui --surface`, `critique`, `polish`): liviano; el estilo pasa limpio.
> - Esperan a Carlos 4 propuestas de texto (P1–P4 de la ficha):
>   - validaciones de usted;
>   - «anulado» en lugar de «invalidado»;
>   - «… válido» en todos los títulos;
>   - «Entrando…» en lugar de «¡Bienvenido!».

> **8-dic (5) · skill de arquitectura e id-6 (validaciones públicas en Tailwind + shadcn):**
> - **Skill `ecognia-arquitectura`** (#328): cómo se escribe y organiza el código de cada módulo, con `plantilla.md`.
>   Se usa SIEMPRE (CLAUDE.md) y va en el encargo de cada subagente.
> - **id-6:** las 7 validaciones (certificado, receta u orden, evaluación, PACS, reporte de salud, médico-legal y factura)
>   usan `components/ecognia/Validacion.tsx`. Se borraron sus 4 hojas (−205 líneas). `useHojaAcceso` pasó a
>   `marco/hojaPublica.ts` porque la usan el login y las validaciones.
> - Prueba `e2e/flujos/7-validaciones.spec.ts` (16 con las de acceso, en verde) con respuestas ficticias de la API: la base
>   de prueba no tiene documentos que validar. axe sin hallazgos; nada se desborda en 390 y 1440 px.

> **8-dic (4) · id-4 cerrada e id-5 hecha (login en Tailwind + shadcn):**
> - **id-4** está fusionada (#320 y #321): marca y colores Ecognia, hilo neuronal en lugar del ECG, «Tu clínica,
>   conectada.» (Carlos lo dejó así) y el panel centrado.
> - **Identidad obligatoria** (#323): `docs/marca-ecognia.md` §10 la revisan cada auditoría y las dos cuentas.
> - **id-5:**
>   - Las pantallas de acceso usan las piezas del kit: `CampoAcceso`, `BotonAcceso` y `AvisoAcceso`
>     (`components/ecognia/Acceso.tsx`), `Alternar`, `Casilla`, `Lista` y `Button`.
>   - Tokens en `estilos/tokens-acceso.css`; la paleta Ecognia y la red neuronal de fondo se fuerzan mientras se ven y se restauran al salir.
>   - Se borraron las 4 hojas del login (−489 líneas de CSS viejo).
>   - Las pantallas secundarias cargan aparte, así que el JS inicial queda en 281 KB.
>   - Las 11 pruebas de acceso pasan y axe no da hallazgos. Nada se desborda de 240 a 1440 px.
> - **Sigue id-6:** validaciones públicas con `TarjetaValidacion`.

> **8-dic (3) · id-3 cerrada e id-4 en curso:**
> - **Avisos.** Los SMS, WhatsApp y correos de cita llevan `{clinica}` en lugar de «ECOMEDICC»; el resumen al
>   administrador firma Ecognia.
> - **Login.** El botón de tema ya cambia a la primera. La prueba `e2e/flujos/6-acceso-inventario.spec.ts` fija sus
>   funciones.
> - **Auditoría** en `docs/auditoria/login-id4.md`, con L1–L7 esperando la aprobación de Carlos.

> **8-dic (2) · Identidad Ecognia, ronda id-3:** guía de marca en `docs/marca-ecognia.md`. Cubre:
> - el concepto;
> - las dos capas de marca: la plataforma, que siempre es Ecognia, y cada empresa con lo suyo, con Ecognia como respaldo;
> - el logo, sus archivos, la zona libre y el tamaño mínimo;
> - las paletas Ecognia, Bruma y Marea;
> - los íconos, el movimiento con sus tiempos, la voz y una lista para revisar pantallas.
>
> **Letra única (Carlos eligió A):** la del sistema en todo el CRM y en el login (`--font-family-base` con `system-ui`).
> El login ya no pide Plus Jakarta a Google, y la CSP dejó de permitir `fonts.googleapis.com` y `fonts.gstatic.com`.

> **8-dic · Identidad Ecognia, rondas id-1 e id-2 (Carlos aprobó la mecánica):**
> - **Paletas.** «Ecognia» (aguamarina → índigo, la del logo) es la primera y la predeterminada; le siguen «Bruma» y «Marea», delante de Aurora. Sus tokens están en `estilos/tokens-paletas.css`, y los degradados de botones e íconos son los de Aurora (`paleta-aurora.css`).
> - **Red neuronal Ecognia.** Es la corriente predeterminada y la primera de la lista. Es la propuesta A, en `marco/corriente-neuronal.ts`: halo, hilos en los colores de la paleta y pulsos encadenados.
> - **Pulso de entrada.** Está en `marco/entrada.ts`: cuando el telón se abre y el punto llega a la «i», sale una onda por la red, baja una luz por los íconos del menú y brillan los bordes de las tarjetas. Con el menú colapsado destella el punto de la «E».
> - **Selector de empresa.** Muestra solo la primera letra de la empresa (no su logo), el logo de Ecognia hace el viaje del punto y, al elegir la empresa, el telón se cierra y el sistema lo abre en su menú.
> - **Nombre de respaldo.** Donde faltaba el nombre ahora sale «Ecognia» en lugar de «ECOMEDICC», en la web y en la API.
> - **Quien ya guardó una paleta o un fondo los conserva.** Sigue id-3 … id-7 de `docs/plan-identidad-ecognia.md`.

> **7-dic (3) · Fondo, sombras y KPI (Carlos aprobó los 4 puntos):** sin manchas circulares (Pulso de todos los módulos,
> Pacientes, cabeceras de paciente, médico, historia, certificados, Gasto Express y tarjetas de empresa); corriente y fondo
> en claro en gris azulado neutro (la franja ya no usa la paleta) y en oscuro más tenue; sombras `--ck-sh` y del marco
> más notorias en claro; todos los KPI suben con sombra al pasar el mouse (una regla en `03-ck-base.css`, con
> `translate`). S8 fusionada (#308). Sigue la auditoría con M2…M8 y L2…L6.

> **7-dic (2) · M1 y S2 de la auditoría:**
> - M1 fusionada (#291): texto legible sobre el acento en todo el kit, cifras grandes sin degradado, ícono de vacíos en
>   gris y vidrio casi opaco cuando hay fondo propio.
> - S2 (encabezado): Carlos escogió la **opción A, encabezado continuo** al estilo de los CRM actuales: migas
>   «Grupo › Módulo» (en estrecho, solo el módulo), unos 63 px de alto, íconos sin borde, buscador fijo y centrado,
>   alineado con el contenido y franja de vidrio leve al bajar (sin tarjeta flotante). TXT-032 queda resuelto con las migas.
> - **Para otra ronda (Carlos, 7-dic):** quitar la mancha circular de fondo que sale en todos los módulos (sobrecarga), y
>   revisar si el gris del fondo y el blanco de los contenedores son los que usan los CRM actuales; traerle propuesta.

> **7-dic · Personalizar en el kit, CRM PHP congelado:**
> - Auditoría de diseño (6-dic): 63,5/100, en `docs/auditoria/informes/2026-12-06.md`. Hechas la S1 (contraste de
>   «Generar tema» y aviso de colores elegidos a mano) y la L1 (Personalizar en tres partes, #288). Personalizar ya no tiene
>   hoja propia: Tailwind, `Modal`, `PestanasGoo`, `Interruptor`, `Lista` y la ventana se carga al abrirla. CSS viejo:
>   16 226 → 16 112 líneas. Las pestañas líquidas del kit pasaron de píldora a rectángulo redondeado.
> - **El CRM PHP queda congelado** (Carlos): todo lo de carcopilator se fusionó en su `main` (#33) y no se trabaja más
>   allí. Lo que falte se diseña desde cero en Ecognia.
> - Despliegue: el FTP de SmarterASP da «Timeout (control socket)» desde el 6-dic a las 15:59 UTC; reintento programado
>   para el 7-dic a las 6:00 (hora RD).
> - Pendiente de Carlos: el paso de Personalizar a solo variables (R1; opciones en la conversación), la tanda M1 de la
>   auditoría (texto sobre el acento) y las 14 decisiones del informe.

> **3-dic (3) · Dashboard: CSS a Tailwind y revisión impecable (#284, fusionado por Carlos):** fuera las 3 hojas
> `dashboard*.css`; clases en `modulos/inicio/clases.ts` y utilidades en `estilos/tokens-dashboard.css`. Cierre con kit
> 100 % y auditores de código, paridad y UI, todo aprobado. «Citas por día» y el mapa de calor muestran el período completo
> con las citas agendadas (como el PHP); 3D del mapa centrado; «Promedio» del kit `BarrasEstado` a la izquierda. Detalle en
> `docs/modulos/dashboard.md` › «Revisión impecable». **Pendiente para el próximo chat:**
> 1. Que Carlos valide la Agenda y el Dashboard para cerrarlos.
> 2. Decidir si el Dashboard cierra con «alertas por umbral» y «envío programado» bloqueados (son nuevos, no están en el
>    PHP; esperan el Communication Hub y rep-7).
> 3. CLS del pie del marco (`eco-footer`): aparece antes del contenido y luego baja en todos los módulos (0.49 a 240 px).
> 4. Seguir la fase C del CSS propio con el siguiente módulo.
> 5. Más adelante: activar los avisos automáticos el día de corte.
> 6. Agentes nuevos para la auditoría final (§E de `docs/plan-auditoria-final.md`): `auditor-marco`, `auditor-homogeneidad`,
>    `auditor-carga-visual`, `auditor-precarga`, `auditor-referentes` y `auditor-estandar-modulo`. No se corren hasta la
>    auditoría final; se pueden probar uno con `/auditar-area`.

> **3-dic (2) · Agenda sin CSS viejo:** se borran las 16 hojas `kit/estilos/{modulos,ecovita}/agenda*.css`; lo poco que
> quedaba (números tabulares e impresión) pasa a Tailwind en `PaginaAgenda` y `@utility color-exacto`. Arreglo: «Imprimir
> vista actual» salía en blanco porque `contactos.css` y `contabilidad/reportes.css` ocultaban `body *` al imprimir en
> todo el CRM; ahora solo aplican con su página en pantalla (`body:has(…)`). Papelera (opción 1 de Carlos): en celular y
> tablet el botón flotante solo aparece al arrastrar una cita; «Borradas hoy» se abre desde «⋯».

> **3-dic · Agenda lista para la validación de Carlos:** revisión impecable final aplicada (#281) y cita con estudios de
> varios médicos resuelta con la propuesta 1 (cada columna de Médicos muestra solo sus estudios y «+N»). Solo falta que
> Carlos la valide para cerrar el módulo y pasar al siguiente.

> **2-dic (3) · Agenda, fase C completa:** #277 (Nueva cita B), #278 (Cobrar) y #279 (filtros de la Lista, cierre de caja,
> exportar y lista de espera) fusionados con la aprobación de Carlos. La página usa `ck-apilado` y la auditoría del kit de
> la Agenda da 100 %. `tools/auditar-kit.mjs` ya no cuenta los impresos `imprimir*.ts` como tablas y sí cuenta las
> utilidades `*-primary` de Tailwind como uso del acento. Los 27 colores fijos son semánticos (estado, peligro, médico,
> gráficas). Pendiente: cita con estudios de varios médicos (2 propuestas en `docs/modulos/agenda.md`, decide Carlos),
> la revisión impecable final y la validación de Carlos.

> **2-dic (2) · «Nueva cita» rehecha (PR #277, sin fusionar hasta que Carlos la vea):** Carlos eligió la propuesta B.
> Izquierda: paciente, estudios y opciones (seguro, repetir y notas y avisos, cada una en su tarjeta plegable con lo
> elegido a la vista). Derecha, fija: «Cuándo» completo (médico, fecha, hora en 12 h, primer hueco libre con sus otras
> opciones, horarios libres por mañana y tarde) y el resumen (paciente, fecha y hora en una línea, médico, estudios,
> total). Fecha y hora del kit (`CamposTiempo`) aprobadas. Los desplegables de Radix se dibujan dentro del modal
> (`kit/contenedorFlotante.ts`) y su Esc ya no cierra la ventana.

> **2-dic · Paso 2 de homogeneidad:** Carlos aprobó las piezas comunes del kit (#274, fusionado con el CSS propio de
> la Agenda y la TV). Paso 2b en curso: la Agenda usa `TarjetaTono`/`claseTono` en todas sus citas. Sigue: pasar el
> resto de la Agenda a `Estado`, `Chip`, `Opcion`, `Dato`, `SeccionPanel` y `Aviso`.

> **1-dic (2) · Migración del CSS a Tailwind + shadcn:** reglas de mantenibilidad R1–R10 en `docs/plan-css-propio.md` §6.
> Se hace en **un chat dedicado**, que arranca con el mensaje de §7.1 de ese plan (repos, agentes, skills, Graphify y
> herramientas a instalar).

> **1-dic · Pedido de Carlos (5 puntos).**
> - **Dashboard:** la cabecera ya no queda fija.
> - **Dependencias del PHP quitadas:** Ver logs, Panel financiero, Compatibilidad PHP y la Papelera vieja; el error de
>   `crm:smtp`, el QR del certificado y los `DB_*` opcionales (`docs/modulos/desvincular.md`).
> - **Agenda auditada** (`docs/auditoria/agenda-7-estilo-oscuro.md`): 7 Importantes de layout y 2 de oscuro; falta el de
>   color (TOK).
> - **Plan del CSS:** Tailwind + shadcn y el componente de 21st analizado (`docs/plan-css-propio.md`). Arranca en un
>   **chat nuevo con Graphify** (tw-0).
> - **Tasa de cambio:** la validación es correcta (compra < venta); propuesta de etiquetas y de un selector de banco,
>   esperando a Carlos.

> **30-nov (2) · Auditores «CRM moderno»: Fase 0 y agentes creados.**
> - Fase 0: `docs/auditoria/DESCUBRIMIENTO.md`, 19 estándares y el formato único. Entorno y capturas con
>   `npm run auditoria:levantar` y `auditoria:capturas`. Instalados, con permiso de Carlos: axe-core, Lighthouse y el
>   visualizador del bundle.
> - Agentes: 15 nuevos, 5 ampliados y los comandos `/auditar`, `/auditar-area` y `/corregir`.
> - **Siguiente** (chat nuevo, donde ya cargan los agentes): `/auditar contactos` como piloto y el informe parcial a
>   Carlos. Hallazgo ya visto en las capturas: el error de `/contactos` no ofrece «Reintentar» (EST).

> **30-nov · A1: pruebas automáticas.** `npm run probar` (Vitest, menos de 1 s) y `npm run e2e:base && npm run e2e`
> (Playwright, unos 15 s) corren en el check «revisar». Encontraron dos errores, ya corregidos: el redondeo de Compras
> (1.005 → 1.00) y el conteo del cierre de caja, que la pantalla y la API calculaban distinto. Siguen test-2 … test-4
> (`docs/plan-pruebas.md`) y A2.

> **29-nov (2) · Lo que falta del PHP, validado con Carlos.**
> - **Planes nuevos:** `plan-desvincular-crm.md` (des), `plan-papelera.md` (pap), `plan-acceso.md` (acc: passkeys, Google
>   y Microsoft), `plan-centro-seguridad.md` (seg) y `plan-inteligencia.md` (int). Esperan las decisiones de cada uno (§ final).
> - **No se migra** el Panel financiero (lo cubre el Dashboard). Eco queda para el final.
> - **Arreglado:** el enlace de Evaluación médica (Notas › Estudios) ya no abre la página PHP: abre el archivo con su id real
>   del CRM, y lo mismo en Adjuntos, que usaba el id de Ecognia. Se va del todo con des-2.
> - **README de módulos al día:** Contabilidad y Gasto Express rehechos; Ver logs = Bitácora.
> - **Orden recomendado:** des-0 a des-2 → int → pap → acc → seg, después de validar el Dashboard.
> - **Después (Carlos, 29-nov):** las API salen de Inteligencia a un área nueva, **API e Integraciones**
>   (`plan-integraciones.md`). Inteligencia suma **GPT (OpenAI)** y «¿cuánto me queda?» de cada IA. Respaldos con
>   `plan-respaldos.md` (Carlos no sabe cómo se hacen hoy). Alertas graves a `admin@ecomedicc.do`. Se explicó el flujo de
>   entrada (`plan-acceso.md` §0).
>   Respuestas: respaldos en **OneDrive**; integraciones primero **calendario (Outlook), Zapier y Excel con lo facturado**;
>   **Claude principal** con **tope mensual por IA** (US$40 Claude, US$10 Gemini, US$10 GPT, **editable por IA**); Excel con la **categoría**.
> - **des-0 hecho** (carpeta `Ecognia`): ficha `docs/modulos/desvincular.md` con las columnas, los ajustes y el código que
>   dependen del CRM.
> - **des-1 hecho** (migración **079**): `/migracion` › «Archivos del CRM» copia a `Ecognia/` desde `uploads/` subida por FTP
>   a `Ecognia/_crm/` (lo clínico del PHP no se descarga por la web). No cambia las columnas todavía. Pasos del servidor en
>   `pendientes-produccion.md`.
> - **des-2 hecho:** imágenes por `/api/archivos/img` (pase de imágenes en cookie, permiso por carpeta) y `/api/publico/logo`;
>   `urlCrm()` eliminado; PACS y estudios del CRM desde su copia. Solo quedan páginas PHP en `lib/crm-pendiente.ts`.
>   **Sigue des-3** (subir foto, firma y sello en Ecognia).
> - **Soporte y Legal (Carlos: «procede»):** sl-1 `/ayuda` y sl-3 `/privacidad` y `/legal` (públicas, con versión) ya no abren
>   el CRM. Ficha `docs/modulos/soporte-legal.md`. **sl-0 hecho:** `docs/legal/marco-legal.md` y `mapa-datos.md` (riesgos
>   altos y decisiones para Carlos en la ficha).

> **29-nov · Plan de Email marketing (propuesta):** `docs/plan-email-marketing.md` (em-0 … em-8). Valida el prompt
> «SaaS multi-tenant» contra Ecognia: sin `tenant_id` (una instalación por clínica), cola en PostgreSQL con BullMQ opcional
> (SmarterASP), editor propio de bloques + GrapesJS con MJML, Amazon SES principal con Resend y Brevo configurables y baja con `GET` + `POST`.
> Carlos respondió las 13 decisiones (§8); marco legal en `docs/legal/marco-email-marketing.md` (la Ley
> 310-14 obliga a poner «Publicidad» en el asunto). Empieza con em-0 después del Dashboard y de sl-4. No toca código.

> **28-nov (2) · Dashboard: plan APROBADO; se empieza en un chat nuevo.** Es `docs/plan-dashboard.md` (PR #223). Carlos
> aprobó las 10 decisiones tal como se proponen:
> - 3D en SVG isométrico propio;
> - las gráficas arrancan en 2D y recuerdan la elección;
> - la burbuja del pico aparece fijada;
> - la vista del panel es por rol, cambiable en Gestionar usuario;
> - «Mi panel» con permiso propio;
> - metas, en Configuraciones › Clínica;
> - la frase de estado sale de reglas;
> - modo privado apagado y a un toque;
> - modo TV con un enlace que vence.
>
> **Regla nueva para todo el CRM:** las gráficas de barras y de calor llevan su vista 3D y la burbuja de estado
> (`flujo-migracion.md` §1i).
>
> **Lo siguiente (chat nuevo): dash-0.**
> - Leer el dashboard del PHP: `dashboard.php`, `dashboard-data.php`, `assets/js/dashboard.js` e
>   `includes/dash-perfil.php`.
> - Armar la ficha de paridad `docs/modulos/dashboard.md`.
> - Hacer los bocetos para Carlos: vista general, Mi consulta, burbuja, 2D/3D, mapa de calor 3D y «Panel principal» en
>   Gestionar usuario.
>
> Rama `modulo/dashboard`. Después, dash-1 (piezas del kit en `kit/graficas/`). flu-3 y fin-10 esperan a que termine el
> Dashboard.
>
> **28-nov · Agenda y Seguros terminados (pedido de Carlos: «termina seguro y agenda»):**
> - **Agenda ag-5 R1–R3** (rama `modulo/ag-5r`, PR #221): «Pantalla TV» solo con «Cambiar estado» o «Configurar»; el ticket
>   de turno queda en la bitácora; permiso propio **«Corregir cobros»** (`puede_corregir_cobros`, hereda de «Anular facturas»;
>   el rol admin lo conserva). Arreglado el aviso «null está en la sala de espera».
> - **Seguros fin-9e** (rama `modulo/fin-9e`, migración **077**): antigüedad por ARS (0–30/31–60/61–90/+90), envío del lote
>   por correo (factura PDF + relación en el cuerpo y CSV) y tarifa por plan (tarifario y cita). Con esto fin-9 queda completo
>   (`docs/plan-seguros-ars.md` §9).
> - **Auditoría final D1–D5** (PR #220, solo documentos y agentes): `auditor-rendimiento` ampliado y nuevo `auditor-latencia`.
> - Los tres PR esperan la aprobación de Carlos para fusionarse.

> **27-nov (5) · cambio de cuenta:** Carlos sigue en la **otra cuenta** con el plan de la Agenda. Esta cuenta
> (`relaxed-keller`) dejó todo fusionado en `main`:
> - **ag-4** (#186, #187, migración **063**): camino A. La factura de un estudio crea su cita, con PACS, evaluación e
>   insumos, igual en Ventas y en el POS.
> - **ag-2 completo**, el cierre de caja (manda Ventas):
>   - **ag-2a** (#188, migración **064**): estados del turno, aprobación del supervisor, permiso «Supervisar caja».
>   - **ag-2b** (#189, migración **065**): cobros de la Agenda en el turno, caja física, quién recibe con su contraseña.
>   - **ag-2c** (#190, migración **066**): el efectivo de Ventas y del POS entra a la caja física; gastos y depósitos en
>     el turno; cierre ciego.
>   - **ag-2d** (#191, #192): producción por médico y estudio; el recibo de cierre completo con el mismo total
>     (`agenda/dinero.ts`).
>   - **ag-2e** (#193, migración **067**): moneda extranjera aparte, «PRELIMINAR», cierre en carta y quién aplicó el
>     descuento.
>
> Detalle y decisiones en `docs/auditoria/flujo-4-sin-cita.md` y `docs/auditoria/agenda-2-cierre.md`.
> **Sigue ag-1** (ver «En curso»).
> **CSS fase C (2-dic):** Agenda completa en Tailwind, TV incluida (C-ag6), y con su propio CSS fuera del inicial (73 de 90 KB). Paso 1 de homogeneidad fusionado (#273). Paso 2 (piezas comunes del kit en `/kit` › «Piezas comunes») y C-ag6 en el PR #274, esperando a Carlos. Luego: la Agenda pasa a usar las piezas comunes.

> **27-nov (4):** hechas las 3 propuestas de la DGII para la nota de crédito (migración **062**):
> - el ITBIS a más de 30 días va a una cuenta de gasto;
> - «Corregir y reenviar» un e-CF rechazado;
> - el envío se marca «enviando» y se consulta a la DGII antes de reenviar o anular, con aviso a las 48 h.
>
> Además se arregló la vista de un e-CF «anulado».
>
> **27-nov (3):** fusionado **#183** (nota de crédito B04/E34 y ANECF, migración **061**). Decisión de Carlos: la nota
> total de una factura de cita reabre la cita (pendiente, PACS cancelado e insumos de vuelta). Plan nuevo:
> `docs/plan-auditoria-agenda.md` (#184), que **toma la otra cuenta**; Carlos eligió el camino **A** para facturar estudios
> sin cita. Esta cuenta sigue con **flu-3** (inventario).
>
> **27-nov (2):** fusionado #182 (H8, H12, H14 y H15a). Hecha la ronda **H2 + H3** (rama `modulo/nota-credito`, migración
> **061**):
> - nota de crédito B04/E34, parcial o total, por unidades o por monto, con «Devolver al inventario»;
> - ANECF: los e-CF anulados antes de enviarse salen de la cola.
>
> Detalle en `docs/modulos/finanzas.md` «flu-2 · H2 + H3». Siguiente: **flu-3** (inventario). El 607/608 (fin-10) debe
> incluir las notas de crédito y los ANECF.
>
> **27-nov:** Carlos decidió lo pendiente de flu-2 y quedó arreglado (rama `claude/dreamy-johnson-dxx31y`, sin migración):
> - **H8:** un solo «Anular venta y cobros» (modal con los cobros que se revierten; todo en una transacción).
> - **H12:** al anular la factura de una cita, también se anula su cobro.
> - **H14:** anular un cobro en la Agenda pide «Anular facturas», igual que en Ventas.
> - **H15a:** una cita cobrada no sale de «completada» sin anular antes el cobro.
> - Decidido para la ronda **H2 + H3** (nota de crédito B04/E34 y ANECF): parcial o total, y «Devolver al inventario» en
>   cada nota. Es lo siguiente; después, flu-3 (inventario).
>

> **26-nov (9):** traspaso con el **arranque de cada chat en la otra cuenta** (§4, #178). Además:
> - **flu-2** (anulaciones y reversos) auditada. Arreglos:
>   - H1 urgente: «Emitir factura» daba 404;
>   - H4 a H7, H9 a H11, H13, H15b y H16 (migración **060**).
> - **Esperan a Carlos:** H2 + H3 (nota de crédito, E34 y ANECF), H8, H12, H14 y H15a.
> - Siguiente: esas decisiones, o flu-3 (inventario).
>
> **26-nov (8):** fusionados los ajustes de Carlos (#176: tarjeta del POS y vista previa de factura). Después:
> - **H7** (aprobado): el cierre de la Agenda cuenta solo lo cobrado; lo completado sin cobrar sale aparte como «Por cobrar».
> - **flu-1 cerrada** (migraciones **057–059**):
>   - H8: anular un cobro de un turno cerrado va como devolución en el turno abierto;
>   - H9a: lo vendido sin conexión entra al turno de la hora de la venta;
>   - H11: asiento único por factura y cobro;
>   - H12: alerta de citas cobradas sin asiento;
>   - H4: «Por revisar» en la Agenda, con «Completar facturas».
> - **pos-5 hecha:** la prueba de corte completa salió bien. De ella salieron tres arreglos:
>   - aviso de PIN que falta;
>   - «Volvió la conexión · Entrar para subir»;
>   - el inicio de sesión vuelve a la página de origen.
>
> Siguiente: lo que decida Carlos. La revisión responsive de todos los módulos queda para el final.
>
> **26-nov (7):** #174 (flu-1) fusionado y **pos-4 hecha** (migración **056**):
> - aviso de los equipos en la campanita;
> - Ventas › Equipos sin conexión, con lo subido en vivo, «Por revisar» y «Revocar».
>
> Siguiente: **pos-5** (prueba de corte) y lo pendiente de flu-1 (H4 completo, H7 para mostrar a Carlos, H8, H9a, H11, H12).
>
> **26-nov (6):** **flu-1 hecha** (migración **055**):
> - el POS deja la cita en la Agenda con su médico, o cobra la cita de hoy;
> - el cobro facturado cuenta en un solo cierre;
> - anular va en un solo sentido;
> - 14 hallazgos del agente arreglados.
>
> Ver `docs/auditoria/flujo-1-dinero.md` y `tools/cuadre.sql`. Siguiente: el **resto de pos-4** (aviso en el CRM y Finanzas ›
> Equipos sin conexión) y mostrarle a Carlos H7 (el cierre de la Agenda contaba citas completadas sin cobro).
>
> **26-nov (5):** #172 (ronda B) **fusionado**. Decisiones de Carlos anotadas:
> - pos-3: (a) por defecto y (b) si se configura.
> - Plan de flujos D1–D4: cita rápida de consumidor final, un solo cierre de caja (Ventas), el POS elige el médico, y al
>   anular la venta la cita vuelve a pendiente sin cobrar.
>
> **pos-3 hecha y la subida de pos-4** (migración **054**, ficha en `finanzas.md`). Ver «En curso» para el PR.
> Siguiente: el resto de pos-4 (aviso y «Equipos sin conexión» en el CRM), pos-5 y la ronda **flu-1** (POS ↔ Agenda).
>
> **26-nov (4):** PR #170 (pos-1 y pos-2) y #171 (auditoría ronda A + plan de flujos) **fusionados**. Ronda B de la
> auditoría (sesión que no se cierra con un corte de red, «Nueva cita» del encabezado, «Deshacer» y cargas que avisan, y
> los botones que abrían el CRM en Pacientes, Médicos, Historia y Certificados). Estado de cada hallazgo en `docs/auditoria/`.
> Plan nuevo: **auditoría del flujo lógico** (`docs/plan-auditoria-flujos.md`, agente `auditor-flujos`): Agenda ↔ POS ↔
> Finanzas sin cobros dobles ni facturas repetidas, y el POS que agenda solo la cita. Siguiente: **pos-3** y luego las
> rondas flu-N. Decisiones abiertas: pos-3 (a)/(b) y D1–D4 del plan de flujos.
>
> **26-nov (3):** **pos-2 hecha** (menú ⋯, pago mixto, teclado de billetes, caja desde el POS, atajos), en el mismo PR #170.
> Siguiente: **pos-3** (sin conexión), que espera la decisión de Carlos (a) modelo 3.2 o (b) serie B.
>
> **26-nov (2):** **pos-1 hecha** (`/pos`, ficha en `docs/modulos/finanzas.md`). Auditoría por agentes: **etapas 0 y 1** en
> `docs/auditoria/` (inventario de módulos y 30 hallazgos de código; lo más grave: errores de SQL convertidos en listas vacías,
> redondeo distinto entre módulos, transferencia sin asiento y botones que todavía abren el CRM en Pacientes, Médicos,
> Historia y Certificados). Todo es de lo ya migrado: **mostrar a Carlos** antes de arreglar. Siguiente: pos-2 y, según
> Carlos priorice, una ronda de arreglos de las etapas 0–1 o la etapa 2 (paridad; antes, `git pull` del CRM PHP).

> **26-nov:** fin-5c1 (emitir e-CF a la DGII con cola, TrackId, RFCE y timbre) y fin-6a (Certificación e-CF por
> pasos); imp-1 (ticket 58/80 de factura y cotización con vista previa en Config › Facturación, recibo de cobro y cierre
> de Caja, rótulos de los modelos de RI de la DGII); auditoría de los 6 fallos de carga aplicada (`docs/auditoria-carga.md`:
> tiempo máximo, `EstadoCarga`, CSS por módulo con presupuesto de peso, errores de la web a la API). Planes nuevos: POS
> (`docs/plan-pos.md`), impresoras (`docs/plan-impresoras.md`), auditoría final (`docs/plan-auditoria-final.md`).
> Agentes auditores en `.claude/agents/` (auditor-*) y plan por etapas en `docs/plan-auditoria-agentes.md` (sesión nueva).
> Siguiente: **pos-1** y la etapa 0–1 de la auditoría. Pendiente de Carlos: camino sin conexión del POS, (a) modelo 3.2 o (b) serie B.
>
> **24-nov:** Configuraciones terminada salvo Inteligencia (en espera): Servicios, Seguridad (con Bitácora), Communication
> Hub (hub-1…hub-3: SMS, WhatsApp y correo con hasta 3 proveedores y cambio automático al agotarse la cuota, aviso en la
> campanita), Personalizar en modal (pz-1/pz-2) y la paleta **Aurora** por defecto (pz-3). **Finanzas** arrancó con
> `docs/plan-finanzas.md` (rondas fin-1 … fin-12): fin-1 Perfil tributario e Impuestos y fin-2 Comprobantes NCF / e-NCF
> , fin-3 Contactos y fin-4a/4b Ventas (factura desde cero: emitir con NCF, cobrar, anular, PDF listo para e-CF, QR y envío; fin-5a padrón de RNC; fin-5b serie B de vuelta + asistente de Facturación electrónica para configurar, verificar y activar el e-CF; fin-4c1 Caja y secciones Facturación y Caja; fin-4c2 Cobrar cita con factura y facturas en Pacientes; fin-7a Tesorería (cuentas, movimientos, transferencias); fin-7b1 Gastos y Por pagar; fin-7b2 Gasto Express (foto, dictado o texto, con IA o lectura local); fin-7c1 Compras (facturas de proveedor, retenciones, pagos y el 606); fin-7c2 Por cobrar y estado de cuenta; fin-7d1 Conciliación (bancaria y contable); fin-7d2 Tasas de cambio; fin-8a Contabilidad (resumen, asientos, plan de cuentas con catálogo base RD, mayor, catálogos, ajustes) y menú de Finanzas reordenado; pulso financiero, vista previa de la factura y auditoría de seguridad (25-nov, ver `docs/pendientes-produccion.md` §4–5); fin-8b1 Períodos (cierre de meses y años, cierre anual); fin-8b2 Reportes contables (resultados, balance, balanza, flujo, ITBIS, centros); vista previa en vivo de facturas/cotizaciones con sello, Personalizar con la paleta y corriente de fondo con 4 estilos (PR #163); fin-8c asientos automáticos de Ventas y alertas contables; paso «Seleccionar / crear empresa» al entrar y plan de escritorio sin internet (`docs/plan-escritorio-offline.md`); fin-5c y fin-6 del e-CF quedan pendientes por decisión de Carlos; sigue fin-9 Seguros (ARS)) hechas (`docs/modulos/finanzas.md`). Decisiones propuestas a Carlos (sin respuesta, se siguen por defecto): facturas del
> CRM como históricas, corte cuando él diga, e-CF directo con la DGII. Siguiente: **fin-4 Ventas I** (facturas, cobros, Caja y cobrar la cita).
>
> **23-nov (3):** config-2 hecha: Mi empresa › Horarios y feriados igual a la pestaña Horarios del CRM (semana en barras con
> arrastre y pausa, agendamiento con «lo que ve quien agenda», feriados con el año y los oficiales Ley 139-97) y la pantalla de
> turnos (4 pestañas, ticket con vista previa en vivo). Carlos: «Deshacer» lo usa quien configura la sección. Siguiente:
> config-3 (Documentos clínicos: HC, Nota de evolución, Certificados, Evaluación médica, Legales).
>
> **23-nov (2):** Configuraciones config-1 hecha (`docs/modulos/configuracion.md`): menú «Configuración» con el centro y
> 6 áreas, centro (buscador, puesta a punto, últimos cambios con deshacer desde la bitácora), página de área con
> PestanasGoo por color y candado, Mi empresa › Datos y logos / Firma y sello igual a la pestaña Clínica (firma dibujada,
> sello legal al instante). Imágenes subidas en Ecognia: `ecognia:configuracion/…` privadas, incrustadas con `imgPara`
> en PDF, menú, pie y TV. Finanzas e Inteligencia en espera. Plan de actualizaciones: `docs/plan-actualizaciones.md`.
> Siguiente: config-2 (Horarios y feriados + pantalla de turnos).
>
> **23-nov:** Configuraciones versión 3 (mezcla): 6 áreas + Configuración en el Communication Hub, conservando las
> vistas del CRM que le gustan; ver `docs/plan-configuracion.md`.
> Mejoras solo opcionales. Esperando su visto bueno para arrancar config-1.
>
> **22-nov (noche, 2):** Ítems item-3 hecho: Cambios masivos (`/item/masivos`: tabla editable, «Aplicar a las filas de esta
> página», barra fija), Excel del filtro y su importación (por id o código ITM), ficha PDF (ver / descargar) y ZIP de fichas.
> **Ítems completo**, esperando que Carlos lo valide. Siguiente: el próximo módulo del plan cuando Carlos lo diga.
>
> **22-nov (noche):** Ítems item-2 hecho: arrastre en tabla y mosaico como el CRM (clon inclinado, hueco, destino «pasa a
> ITM-…», bandeja de categorías, «Deshacer», FLIP), hover con asa ⠿, «Cambiar código…», y «Clasificación y numeración»
> (salud del catálogo, árbol, unidades, preferencias). «Por página» pasó a la barra de arriba. Respuestas de Carlos en
> `plan-items.md` (ARS → `plan-modulos-nuevos.md` §12). Siguiente: item-3 (cambios masivos, Excel, fichas PDF/ZIP).
>
> **22-nov (noche, cuenta principal):** arreglos puntuales de Carlos. **Tareas:** círculo de «hecha» también en columnas
> estrechas (Semana) y en las pastillas de Mes, con rebote al llegar una tarea. **Agenda:** barra de tareas del CRM
> (`modulos/agenda/tareas/`: fila «Tareas» en Día y Semana, chips en Mes, «Tareas del período» en Lista; círculo que completa
> o reabre con «Deshacer»); KPIs en blanco sutil con degradado, fecha del título sin contenedor, fuera «Promedio por cita».
> **Kit:** el aviso (toast) se ajusta al texto (máx. 360 px). **Corriente de fondo** visible en modo claro. **Reporte anual
> offline:** se quedaba cargando porque la pestaña `blob:` hereda la CSP (sin JS en línea); ahora los datos van en un JSON
> que no se ejecuta, sin `onclick` en línea, y `next.config.ts` agrega el hash de sus 2 scripts **calculado al compilar desde
> la plantilla** (si se edita un script de `plantilla.html`, el hash se actualiza solo en el próximo build). Además la API
> pisaba el nombre del paciente con el del médico (alias en `reporteAnual.ts`).
>
> **22-nov (tarde):** Kit: 7 piezas de movimiento que eligió Carlos (`/kit` → «Movimiento»; campana en Notificaciones).
> **Ítems** empezado (Inventario terminado, esperando el visto bueno de Carlos): item-1 hecho (lista, pulso, pestañas,
> filtros, tabla/mosaico, ficha en panel, formulario con vista previa, papelera). Ficha `docs/modulos/item.md`; plan de
> mejoras `docs/plan-items.md` (esperando a Carlos). Siguiente: item-2 (clasificación, salud del catálogo, numeración ITM y
> arrastre) e item-3 (cambios masivos, Excel y fichas PDF/ZIP).
>
> **22-nov (mediodía):** Excel de existencias del Inventario igual al del CRM (`lib/xlsx-hoja.ts` + `lib/xlsx-libro.ts`,
> reutilizables). Personalizar: fuera los acentos fijos de 19 páginas y ~20 modales (ahora siguen la paleta); barra fija
> de guardar del kit (`.ck-barra-fija`, centrada y con la esquina derecha libre para «volver arriba» y Eco) en Evaluación y
> PACS; «volver arriba» ya no se estira en «Encajado». taste-skill 2.5.1 instalada (`.claude/skills/design-taste-frontend` y
> en ecovita-skills). Galería: sección **Animaciones** (12 de la guía validadas: 7 ya, 3 a medias, 2 faltan). Plan de
> Empresas en `docs/plan-empresas.md` **esperando a Carlos**. Siguiente: lo que Carlos elija de la galería y del plan.
>
> **22-nov (madrugada):** #122 fusionado (inventario-3). inventario-4 hecho (migración **038**: insumos por estudio, consumo
> automático al completar la cita y devolución al reabrir, aviso de faltantes en la Agenda): **Inventario completo**.
> Siguiente: mostrarle a Carlos dónde van las piezas nuevas del kit en cada módulo; luego el próximo módulo del plan.
>
> **22-nov (noche):** #121 fusionado (segunda tanda del kit: sello validado como el del cierre, mantener para confirmar,
> botón con avance, validación en vivo, hoja desde abajo en el celular). inventario-3 hecho (migración **037**: proveedores en
> `finanzas.contactos`, órdenes de compra en `compras`, recibir crea la entrada). Siguiente: inventario-4 (Agenda: insumos por
> estudio y consumo automático) y mostrarle a Carlos dónde van las piezas nuevas del kit en cada módulo.
>
> **22-nov (tarde):** lector calibrado con pasaporte dominicano y colombiano y cédula escaneada (marco automático,
> MRZ girando y enderezando, cédula del pasaporte dominicano); 9 piezas de la galería en el kit (`/kit` → «Piezas nuevas»)
> y avisos apilados; galería ampliada a 48 piezas. Falta: que Carlos apruebe dónde aplicar las piezas en cada módulo.
>
> **22-nov:** fusionados #114–#118 (kit de contenedores «hondo», tabla como el CRM, atenuación solo en oscuro, PACS
> distribuido como el CRM, scroll estable al filtrar). **PR #119 abierto:** Certificados (modal compacto con banderas SVG del
> kit, idiomas nuevos con traducción completa del PDF — migración **036** —, firma/sello por certificado). Galería de
> componentes para que Carlos elija: https://claude.ai/artifact/QEgDrvtbQKN3cvX6BZWDFH. Siguiente: lo que Carlos marque de
> la galería; luego inventario-3 (órdenes de compra, recepción, proveedores).

### 6.1 Estado del código — `main` (publicado) = hasta el **PR #113** (PACS completo; Notas de evolución completo; inventario-1)
- Antes del #89: kit y shell, login (falta Google), Mi perfil, Usuarios, Pacientes 1–4, Médicos, Historia clínica,
  Agenda 1–4a + Lista + Cierre de caja, Tareas, Certificados, Recetas y Órdenes, Vademécum, Médico-legales, Plantillas y
  Evaluación médica completa (evaluacion-1 a 4). Estado por módulo: `docs/modulos/README.md`.
- **PR #89:** pacientes-5 (alta en 3 pasos con lectura **local** de cédula y pasaporte; cargo y área, migración **029**),
  ajustes de Carlos (escaneo animado, «Registro rápido» en Nueva evaluación, sello «VALIDADO» dentro del recibo de cierre,
  barra de la Lista de la Agenda, método de pago, tachado al imprimir, `lib/portapapeles.ts`), **empresas-1** (migración
  **030**, `docs/modulos/empresas.md`) y el plan del Reporte de salud.
- **PR #90:** lector **calibrado con las cédulas reales** de Carlos (nueva y anterior, frente y reverso; MRZ del reverso
  con la cédula partida según ICAO y dígito de la JCE; segunda pasada de OCR; nombre del reverso completado con el frente).
  El QR del reverso es un identificador interno de la JCE, no la cédula. Escaneo de baja resolución: nombre dudoso.
- **PR #91:** el lector **llena todo el formulario** (sangre, estado civil, ocupación, dirección y nacionalidad según el
  sexo, `lector-cedula-datos.ts`); si se llena un dato clínico y quien registra puede crear HC, se crea el expediente al
  registrar (`pacientes/hcAlta.ts`).
- **PR #92:** plan del Reporte de salud **aprobado por Carlos** (D1 sí, D2 sí, D3 = 5, D4 = las tres rondas en orden,
  D5 = pesos 100/75/45/15) y **reporte-salud-1 hecho**: paridad completa en `/reporte-salud`, O1–O6, M3 (CIE-10), M4
  (estudios pendientes completos), M12 («Ver datos» y colores Okabe-Ito), PDF carta en el navegador y Empresas ya abre el
  reporte de Ecognia. Ficha: `docs/modulos/reporte_salud.md`.
- **PR #93 y #94 (solo planes, no se construyen todavía):** Recepcionista IA por WhatsApp (`docs/plan-recepcionista-ia.md`)
  y Eco «modo Jarvis», IA propia, local y autónoma (`docs/plan-eco-jarvis.md`); ambos van con Eco, al final.
- **PR #96:** **reporte-salud-2** (modo «Para la empresa», umbrales, emitir con firma y QR público, Excel, enviar a la
  empresa; migración **031**; arregla que los umbrales guardados de Reporte y de Evaluación no se aplicaban),
  **empresas-2** (plantillas de correo, logo subido, papelera con restaurar, reportes emitidos en la ficha) y
  **reporte-salud-3** (tendencia por trimestre y vs. período anterior, comparar empresas, prioritarios accionables con
  tarea/cita/atendido —migración **032**— y detalle de hábitos). Reporte de salud y Empresas quedan completos (M14 va con Eco).
- **PR #97–#113 (cuenta principal, PACS):** pacs-1 a pacs-4c y pacs-2c → **PACS terminado** salvo la Papelera (va con
  Configuraciones). Resumen por PR: #104 informe · #105 PDF propio con QR y `/validar/pacs` · #106 plantillas de informe ·
  #108 envíos al paciente, lote, ZIP, retención y recordatorio diario · #109 estética de tablas en todo el CRM (franja del
  encabezado, hover, `Alternar` como el CRM, `nombreLegible()`) · #110 IA del informe (Sugerir y Chat) · #111 plantillas
  como el CRM (tarjetas con arrastre, «Clasificar estudios» con tablero, filtro Normal/Patológica fijo, recarga sola tras
  publicar) · #112 zona de subida con abanico y caída al soltar, botones-enlace legibles en oscuro, ficha líquida (PACS,
  Certificados, Vademécum), plantillas rápidas con colores y vista previa en documento · #113 Layout libre del collage.
  Ficha completa: `docs/modulos/pacs.md`. PACS **no usó migraciones** (rango 040–049 libre).
- **Otra cuenta:** Notas de evolución completo (#101–#103), inventario-1 (#107, migración **034**).
- Migraciones: van por la **109** (ver «Dónde quedamos»). `npm run verificar` en verde en `main`.

### 6.2 Esperando a Carlos
- **PACS con los equipos (14-dic):** `docs/plan-pacs-equipos.md` espera D1–D8 y la lista de equipos (tipo, marca,
  modelo, si tienen DICOM/Worklist). No se construye antes.
- **Pasaporte para calibrar la lectura:** las cédulas ya están; falta una foto y un escaneo de la hoja de datos de un
  pasaporte. Usarlos **solo en local** (scratchpad), nunca en el repo; revisar `ZONA_MRZ` en
  `apps/web/src/modulos/pacientes/lector/leer.ts` y probar con Playwright («Leer documento» → subir → «Continuar»).
- **Revisión de diseño del kit:** el `ck-select` de 140 px de alto en celular quedó arreglado en todos lados (ui-2 fase 3:
  tope `max-h-9` en `puente-kit-4.css`; antes solo dentro de `ck-field`). Carlos lo ve en `/kit` › Controles a 390 px.
- **Espaciado de Legal (guardian-espaciado, 11-dic):** ESP-2 `.sp-doc` con relleno de hasta 28 px → `p-6 max-sm:p-4`;
  ESP-3 `.sp-derechos` con `.6rem`/`.8rem` → `gap-2` y `p-4`. Ya migrado: se aplica solo si Carlos lo aprueba.
- **T4 (radio exterior = interior + relleno):** la `Card` del kit mide 14 px de radio; con `p-6` y botones de 10 px
  tocarían 34 px y no hay token así. Decidir en `tokens-linea.css` para todo el kit (no pieza por pieza).
- **PACS, preguntas abiertas a Carlos:** (1) si la vista **Tabla** de Plantillas de informe también debe quitar los grupos
  por tipo y las flechas (en Tarjetas ya se ordena arrastrando, como el CRM); (2) si `nombreLegible()` (nombres en
  MAYÚSCULAS → nombre propio al mostrarlos) se aplica también en Pacientes, Agenda y el resto (hoy solo PACS).
- **IA de PACS en producción:** confirmar clave y modelo en Configuraciones › IA y APIs (el CRM traía `claude-sonnet-5`;
  Ecognia usa por defecto `claude-opus-5-5`) y probar «Verificar conexión» (PACS › ⋯ › Retención, recordatorios e IA).

### 6.3 Siguiente, en orden (regla: no se avanza de módulo hasta terminar el actual)
1. ~~reporte-salud-2, empresas-2 y reporte-salud-3~~ — hechos (PR #96).
2. ~~Notas de evolución~~ y ~~PACS~~ — hechos. La otra cuenta sigue con **Inventario médico** (inventario-2 a 4).
3. Finanzas en curso (`docs/plan-finanzas.md`) y POS (`docs/plan-pos.md`: pos-1 y pos-2 hechas, sigue **pos-3**), con rondas de
   arreglos de la auditoría por agentes (`docs/plan-auditoria-agentes.md`) según priorice Carlos.
4. **Después:** preguntarle a Carlos el próximo módulo. Orden previsto: Finanzas rehecha
   (`docs/plan-modulos-nuevos.md`), Configuraciones (incluye la Papelera de PACS y `listar_modelos_ia`/`guardar_config_ia`),
   y al final Eco IA (con Recepcionista, modo Jarvis y las herramientas de PACS `datos-pacs.php`) y Communication Hub.

### 6.4 Cómo probar en local
- **Arranque rápido (probado 26-nov):** `service postgresql start`; crear rol `eco` y base `ecodev`; aplicar
  `sql/pg/*.sql` en orden con `psql -v ON_ERROR_STOP=1 -f`. Para no pasar por «Seleccionar empresa» con el usuario de
  prueba: `UPDATE seguridad.usuarios SET creado_por = id` (queda como invitado); o crear la empresa desde `/empresa`.
  Para vender: secuencias en `finanzas.ncf_secuencias` (B01/B02) e ítems y familias ficticios; abrir caja en `/ventas/caja`.
- PostgreSQL 16 local: `service postgresql start`; base `ecodev` (rol `eco`) con `sql/pg/001…053` aplicadas; usuario
  `prueba` superadmin; empresas, pacientes, citas y evaluaciones **ficticias**. `apps/api/.env.local` con `PG*`,
  `DB_NAME/DB_USER/DB_PASSWORD` (el captcha del login los pide aunque se use PG), secretos JWT nuevos y `COOKIE_SECURE=false`.
- **Ojo:** `npm run dev` de la web da error 500 de CSS («Double colon» en `index.css`, ya existía). Para probar: API con
  `npm run dev -w @ecovita/api` y la web con `npx vite build && npx vite preview --port 5173` (usa el mismo proxy `/api`).
  Pendiente investigar ese error (solo modo desarrollo; el build pasa).
- El motor OCR se copia solo a `apps/web/public/ocr/` en `predev`/`prebuild` (`tools/copiar-ocr.mjs`); no se sube al repo.
- **Probar PACS en local** (lo que usó la cuenta principal; todo ficticio):
  - Empaquetado como producción: respaldar `deploy/sitio/archivos-privados`, `bash tools/empaquetar-smarterasp.sh`,
    restaurar el respaldo, copiar `.env.local` a `deploy/sitio/.env.production` y `PORT=4100 node server.js`. Tras
    `npm run build -w @ecovita/web` basta copiar `apps/web/dist` a `deploy/sitio/public` y **reiniciar** el servidor.
  - Correos: un SMTP de prueba (aiosmtpd en 127.0.0.1:1025 que guarda `.eml`) con `smtp_*` de la base apuntando ahí.
  - IA sin clave real: un servidor falso de `/v1/messages` en 127.0.0.1:4999 y el servidor con
    `ANTHROPIC_BASE_URL=http://127.0.0.1:4999 NO_PROXY=127.0.0.1` y `anthropic_api_key` de prueba en `sistema.configuracion`.
  - Playwright con `NODE_PATH=$(npm root -g)`; para arrastres, que el destino esté dentro de la ventana (si no,
    `elementFromPoint` da null).

### 6.5 Pendientes abiertos
- **Fondo y contenedores (Carlos, 7-dic):** quitar la mancha circular de todos los módulos y comparar el gris de fondo y
  el blanco de los contenedores con los CRM actuales; propuesta con capturas antes de tocar nada.
- Auditoría de seguridad (resto: H-06 dependencias, H-08 health, H-09 SameSite, H-10 contadores en BD, R-03 saneo, R-04
  logs, R-05 refresh atómico) en `docs/seguridad.md`; producción (`.env`, APP_URL del QR, firmas/sello en PDF, CSP con
  captcha, **migraciones 029 a 034**, IA de PACS, redirigir los QR viejos de `verificar-pacs.php`, comprobar `/ocr/*` y la
  cámara con HTTPS) en `docs/pendientes-produccion.md`.
- `auditar-kit`: Certificados y Vademécum tienen un ⚠ cada uno (ya estaban; revisar al readaptar lo migrado).
- Sitio en producción por `http` (sin HTTPS): la cámara del celular no abre y el portapapeles usa el respaldo; conviene
  activar HTTPS en SmarterASP.

## 6b. Si el límite de uso corta la sesión (en cualquiera de las dos cuentas)
La IA que retome no ve la conversación anterior: solo lo que esté **subido a GitHub**. Por eso, quien esté trabajando:
1. **Hace commit y push seguido** a su rama (aunque la ronda no esté terminada; con `npm run verificar` en verde), con
   mensajes que digan qué quedó hecho y qué falta. Nada importante se queda solo en la máquina o en el chat.
2. **Mantiene al día la sección «En curso»** de abajo en cada push: rama, PR, qué está hecho, qué falta, decisiones
   tomadas con Carlos y cualquier dato de prueba necesario (ficticio).
3. Al cerrar la ronda: fusiona el PR (CI en verde), vacía «En curso» y mueve el resumen a «Dónde quedamos».

Para retomar, decirle a la IA: «lee `docs/traspaso.md`, revisa `git log` de `main` y de las ramas `claude/*` y los PR
abiertos, y continúa donde quedó». Con eso basta: la rama y el PR guardan el código; este archivo, el contexto.

### En curso
- **Papelera general (1-ene-2027, hilo «Continuar módulo de papelera»):** pap-4 y pap-4b publicadas (PR 747 y 749); pap-5 en la rama
  `claude/project-thread-osglvr`, sin migración ni fusión automática: Carlos la ve antes de publicarla.
  Trampas: los tipos de la general llevan sufijo `General` porque `shared/usuarios.ts` ya usa `FilaPapelera`; las pruebas de la API
  importan con ruta relativa y mockean `@/lib/pg` y `@/lib/http`; una tabla nueva va en `tools/limpiar/tablas.mjs`; un tipo nuevo
  va en `TIPOS_PAPELERA`, `TIPOS_SQL`, `DEVOLVER` y `PARTES`; una tabla nueva que le apunte frena el borrado si no es parte.
- **CSS viejo a Tailwind (28-dic, hilo «Pasar el CSS viejo a Tailwind»):** rama `claude/project-thread-iyc9rj`.
  Medición en `docs/auditoria/informes/2026-12-28-css-viejo.md` (`tools/auditoria/css-viejo-medir.mjs`): ≈ 7.000 reglas
  escritas a mano, muchas movidas a `estilos/tokens-*.css` como `@utility` (el contador `css-tope` no las veía). Tandas
  T1–T6. Toca `kit/estilos/`, `components/ecognia/*.css`, `estilos/*.css`, `index.css` y los `.tsx` que usan esas clases.
  El hilo «Acelerar el CRM en el navegador» (S3) no toca CSS. Hecho: T1, T2a (gráficas) y T2b (piezas chicas), 6.995 → 5.677 reglas a mano (PR #627).
  T2c y T3–T6 fusionadas (PR #631 y #632): 754 reglas a mano. **2-ene-2027: medición nueva y plan `docs/plan-tailwind-cierre.md`**
  (rondas twc-*, Médico-legales primero). Anotar aquí la ronda twc-* que tome cada cuenta.
- **pon-5 · Enlace de la tableta de ponche y ubicación del teléfono (27-dic, hilo «ponche»):** rama
  `claude/project-thread-a0zep1`, migración 169. PR #614, espera el sí de Carlos.
- **PACS · visor avanzado en la nube (pacs-d6a, 26-dic, hilo «Construir el visor PACS avanzado»):** rama
  `claude/project-thread-oazwe4`, migración **167**. Servidor en `tools/pacs-nube/` (probado en local con cubeta y Ecognia
  de mentira y contra la API real) y en Ecognia la clave del visor y el validador. Falta d6-0, que hace Carlos (cuentas
  de Hetzner y Cloudflare, subdominio, HTTPS en Ecognia, revisión legal). **27-dic:** d6b (puente → nube, migración
  **168**), d6c (botón «Visor avanzado» y OHIF con la marca de Ecognia) y el aviso de cola de d6d, probados de punta a
  punta con datos ficticios; todo apagado mientras `VISOR_URL` esté vacío. Falta: instalar (tras d6-0), CSP del visor,
  revisión de `/salud` cada 5 min con aviso al administrador, gasto y retención (d6e). Solo estudios ficticios en la
  nube hasta cerrar seguridad y la revisión legal.
- **Parte B · PACS (módulo 11, 26-dic, hilo «Pasar PACS por las 8 fases»):** ✅ hecho, PR abierto con fusión automática; rama `claude/project-thread-uakslu`.
  M0–M7 en `modulos/pacs` **sin tocar el visor** (`modulos/pacs/estudio/visor/`), que Carlos trabaja desde su otra
  cuenta; tampoco toca el plan del visor en la nube (pacs-d6). Solo web, sin migraciones. Si la otra cuenta cambia
  archivos de `modulos/pacs` fuera del visor, avisar aquí.
- **Parte B · Configuración (módulo 12, 26-dic, hilo «Pasar Configuración por las 8 fases»):** rama
  `claude/project-thread-ibfqji`, M0–M7 hechas; PR con fusión automática (incluye los dos arreglos de Ventas).
- **Parte B · Evaluaciones, Reporte de salud y Empresas (26-dic, hilo «Pasar Evaluaciones, Reporte de salud y
  Empresas por las 8 fases»):** rama `claude/project-thread-llufzj`. M0 a M7 hechas; PR con fusión automática. Solo web
  (sin API ni migraciones). El PR #357 (portal de la empresa) toca `modulos/empresas`: al retomarlo, rebasar sobre esto.
- **Parte B · Contabilidad, Tesorería, Compras y Gasto Express (25-dic, hilo «Pasar Contabilidad y Compras por las 8
  fases»):** rama `claude/project-thread-uk9yv4`. M0 a M7 terminados; PR con fusión automática. Solo toca la API en una
  línea (GET mayor y catalogo de Contabilidad, que estaban comentados).
- **Eco, eco-1 (25-dic, hilo «Estructurar asistente de IA Eco Jarvis»):** rama `claude/project-thread-ecibxi`, migración 153.
  PR #582, fusionada. En la misma rama, eco-1b (esfera a pantalla completa) publicada el 25-dic, PR #584. eco-3 (recorridos por módulo, pedida por Carlos antes que eco-2) publicada en el PR #586, con el panel lateral que pidió. eco-2 (finanzas y e-CF) publicada, PR #587. eco-4 (guía de todos los demás módulos, cifras del negocio solo con permiso y el ITBIS por pagar que ya resta las notas de crédito) en el PR #589, publicada el 26-dic. Los totales de Ventas solo con permiso: PR #592, publicados el 26-dic. eco-5 (avisos y resúmenes por su cuenta, migración 158): publicada el 26-dic, PR #594. Por decidir: la Agenda enseña lo cobrado y facturado a todo el que ve la agenda. eco-6 (acciones con «Sí, hazlo»: tareas propias y citas): aprobada el 26-dic, PR #600. eco-7 (IA de pago opcional, con permiso por persona y tope; migración 159): aprobada el 26-dic, PR #602. eco-7b (la IA de pago conversa de cualquier tema, busca en internet, escribe documentos en PDF y crea imágenes; migración 160): publicada, PR #603; falta probarla con claves reales. eco-8 (recepcionista en `/reservar`, sin gasto, apagada de fábrica; migración 161): publicada el 26-dic, PR #605; falta probar «Que me llamen» con las claves del captcha. eco-8b (la recepcionista por WhatsApp e Instagram directo con Meta, apagada de fábrica, y la bandeja Conversaciones; migración 165): aprobada el 26-dic, PR #609; falta probarla con cuentas reales de Meta. eco-9 (voces y nombre: ElevenLabs, 13 gratuitas o la del equipo; migración 162): aprobada el 26-dic, PR #607; falta probar ElevenLabs con una clave real. eco-10 (globito con mensajes y ubicación de la esfera por equipo; migración 163): aprobada el 26-dic, PR #608. eco-11 (quién terminó cada recorrido, obligatorios y textos propios; migración 164): aprobada el 26-dic, PR #610. eco-12 (esfera, saludo y ajustes de cada persona; migración 166): aprobada el 26-dic, PR #611; con ella termina «Personalizar Eco». eco-13 (hablarle por voz con un modelo gratuito en el equipo y crear, mover y cancelar citas y registrar pacientes con «Sí, hazlo»; sin migración): aprobada el 26-dic, PR #612; falta probar el micrófono en un celular real. eco-14 (puntas y ecos que siguen la voz de Eco) aprobada por Carlos el 27-dic, PR #616; falta oírla en un celular real. eco-15 (saluda al abrirse, voz encendida, «¿Te sirvió?» con aviso al administrador y la esfera que guía los recorridos; migración 172) aprobada por Carlos el 28-dic, PR #626. Plan `docs/plan-eco-gratis.md`.
- **Parte B · Ventas, POS y Caja (25-dic, hilo «Pasar Ventas, POS y Caja por las 8 fases»):** rama
  `claude/project-thread-gdtdf2`. M0 a M7 de `modulos/ventas` (lista, documento, caja, equipos, validar) y `modulos/pos`.
  No toca la lógica de cobro ni la API; coordina en `index.css` y `estilos/modulos-propios.css`. M0–M7 hechas; PR con
  fusión automática.
- **Notas de evolución, Parte B M0-M7 (25-dic):** fallas de datos y guardado en el PR #566; el rediseño es el PR #569
  (rama `modulo/notas-evolucion-ui`) y espera la aprobación de Carlos (detalle en `docs/modulos/notas_evolucion.md`).
- **Historia clínica, Parte B M0-M7 (25-dic, otra cuenta):** publicada en el PR #568. Sigue fcu-1 sobre Historia, en el
  hilo de flujo clínico.
- **Consultorio, cierre del módulo (25-dic, hilo aparte):** rama `claude/project-thread-40yeq9`. con-1 a con-7 publicadas
  (PR #556, #562, #564, #570 y #571) y las ventanas de documentos con el kit (#572). El cierre corrige siete fallas de botones,
  lleva las reglas del certificado a la API y completa las pruebas (#580, sin migración; la siguiente es la 153). Sigue, en la misma rama, el reposo laboral que se llena solo. con-8 la lleva fcu-2. Evaluación médica va en otro hilo
  y Pacientes en la otra cuenta: este hilo no los toca.
- **Skills externas (20-dic, esta cuenta):** rama `modulo/skills-externas`: ponytail, obsidian-skills y ui-ux-pro-max
  como marketplaces en `.claude/settings.json`; spec-kit con `specify init` (skills `speckit-*` y `.specify/`). Notas y
  commits en `.claude/skills/FUENTES-EXTERNAS.md`. Los 14 documentos de base de la otra cuenta están en el PR #495 (abierto).
- **twm-pacs-b:** fusionada (#497).
- **Plan del informe de PACS:** aprobado (#498). inf-1 (#499) e inf-2 (#500, Carlos aprobó cómo se ve) fusionadas.
  inf-3 (#501), inf-4 (#502) e inf-3b (#503) fusionadas y aprobadas por Carlos: parte B cerrada. **ia-inf-1**
  (#504, IA y APIs; aprobada por Carlos). **ia-inf-2** (#505, aprobada). **ia-inf-3** (#506, aprobada). **ia-inf-4** (#507,
  aprobada; cierra la parte C). **map-0** (#508; M1–M4 aprobados).
  **map-1** (#509, aprobado). **map-2a** (#510, aprobado; pantalla `/pacs/:id/mapa`). **map-2b** en `modulo/map-2b`
  con PR y fusión automática: el mapa en la hoja impresa y el correo, y el mapeo agregado «Por facturar» (Caja, Agenda,
  entrega retenida hasta cobrarlo). Aprobado por Carlos (22-dic-2026).
  **map-3** (mapa del cuello, #512) aprobado por Carlos (22-dic-2026). 
  **map-4** (miembros superiores y mapeo para fístula, KDOQI 2019; #513, en `main`) aprobado por Carlos (22-dic-2026).
  El cuello (map-3) entró con map-4.
  **map-5** (abdomen y cierre del mapa con auditores) #514 en `main` (arreglos de cierre en #515), **aprobado por Carlos
  el 22-dic-2026**. Con map-5 queda completo el plan del mapa vascular (`docs/plan-informe-pacs.md` §5).
  Pendiente para Carlos: el radio de las cajas internas de PACS (T4). El PR #512 (map-3) se cerró sin fusionar.
  Pendiente: que un médico revise los resúmenes de la biblioteca (`pacs/ia-biblioteca.ts`). Pendiente de Carlos: el
  correo del informe todavía dice «informe radiológico» (`PACS_ASUNTO0`/`PACS_CUERPO0` y `envios/datos.ts`).
- **pl-pacs1** (estilo por pieza, #516, en `main`) aprobado por Carlos (22-dic-2026).
- **pl-pacs2** (hoja de imágenes, #517) aprobado por Carlos (22-dic-2026): de siempre es solo el collage («Solo la imagen»).
- **pl-pacs3** (paletas del centro, #518) aprobado por Carlos (22-dic-2026). `pacs_diseno_nuevo` sigue apagado: Carlos
  lo enciende él mismo.
- **pacs-m2** (hallazgo crítico con acuse y adenda firmada aparte, migración 142) en `modulo/pacs-m2` con PR y fusión
  automática (#519), aprobado por Carlos (22-dic-2026). El plan de PACS sigue en otro hilo de Carlos.
- **Plan de documentos y acceso (18-dic, esta cuenta):** D1–D5 aprobados. acc-1 (#474) y res-1 (#475) fusionados.
  **doc-1 hecho** en `modulo/doc-1` (PR al mostrárselo a Carlos): formato de bloques y dibujante único en shared
  (`documento-bloques.ts`, `documento-datos.ts`, `documento-dibujar.ts`), migración **124** `documentos.plantillas`, API
  `/api/documentos/*` (solo superadmin mientras está en prueba, bitácora), editor TipTap perezoso en `kit/documento/` y
  la pestaña «Editor nuevo · prueba» en Plantillas. Prueba e2e 16 compara vista previa y PDF (carta y media carta).
  El editor pesa 155 KB gzip aparte (el inicio sigue en 296 KB). Pendiente para doc-2: partir solo en hojas cuando el
  texto no cabe (hoy se usa «Salto de página»), logo y firma reales, y pasar Certificados al motor. doc-1 fusionado (#476). **doc-2 hecho** en `modulo/doc-2` (PR con fusión
  automática): F1–F6 y los cambios del 18-dic (`docs/propuesta-doc2.md` §Hecho); migración **125**, la siguiente es la
  **126**. doc-5a (#478), doc-5b (#479) y doc-5c (#480) fusionados; qr-1 fusionado (#481); qr-2a (#482) y qr-2b (#483) fusionados; doc-2b fusionado (#484); doc-3 fusionado (#485). **Sigue doc-4**.
- **Para la otra cuenta (17-dic, esta cuenta la deja libre):** no hay ramas ni PR abiertos de esta cuenta; `main` tiene
  todo hasta hon-4c1 (#466). Toca **hon-4c2** (ver «Dónde quedamos»): rama nueva `modulo/hon-4c2` desde `main`.
  Esperan respuesta de Carlos (no tocar sin su visto bueno):
  - Plan PACS D1–D8, espaciado del kit K-1…K-4, puntos abiertos de pon-4a y el `gap` global de `.ck-apilado`.
  - Lo que Carlos debe configurar: claves de Turnstile y HTTPS (reserva en línea), correo de salida y correos de los
    médicos (envíos), cuenta «ISR retenido» en Compras (pago del IR-17).
  - **PACS aprobado (17-dic):** `docs/propuesta-agente-pacs.md` (A1–A5 y R1–R4 con lo recomendado; ticket de
    resultados aparte de la factura y portal del paciente). Orden: pacs-ag1 → pacs-m1 → pacs-r1 → pacs-r2 → pacs-m2;
    después hon-4c2 o en paralelo según Carlos.
  - **Plan nuevo (17-dic):** `docs/plan-documentos-acceso.md` (login, solicitar acceso SaaS, reserva, editor de
    documentos por bloques, correos por módulo, QR). Espera D1–D5 de Carlos; se trabaja en la otra cuenta.
  - Pruebas locales: base `e2e` ficticia (usuario `e2e`, médico 9001 «Marta Prueba Ficticia» vinculado al usuario 1).
- **cfg-nom y hon-1a (16-dic, esta cuenta):** rama `modulo/cfg-nom` (sale de `modulo/hon-1`). hon-1a: Nómina › Honorarios ›
  Acuerdos (migración 116, permiso `puede_gestionar_honorarios`). cfg-nom (Carlos aprobó C1–C7): la configuración de Nómina
  y del ponche pasó a Configuraciones › Nómina y personal; en Nómina salen Parámetros y Estructura y entra «Configurar».
  **hon-1b** fusionada (#455). **hon-2a** en `modulo/hon-2` (Carlos aprobó A1–A6 de
  `docs/investigacion-honorarios-ars.md`): ARS y códigos por médico (migración 117), Honorarios › Quién factura con
  sugerencia y choques en la campana. **hon-2a** fusionada (#456). **hon-2b** en `modulo/hon-2b`: Honorarios › Producción (parte del paciente, parte de la ARS cuando paga, menos glosa e insumos, reglas vigentes por fecha). **hon-2b** fusionada (#457). **hon-3** aprobada (L1–L12). **hon-3a** en `modulo/hon-3`: Honorarios › Liquidaciones (migración 118, cálculo mensual, ajustes, objeciones, aprobar, anular, PDF). **hon-3a** fusionada (#458). **ui-marco-1** aprobada por Carlos (16-dic, maqueta): **ui-marco-1a** en `modulo/ui-marco-1` (aviso de privacidad sin enlace al CRM, reserva sin claves avisa desde el paso 1 y en Configuración, horario real «Cerrado ahora · abre…», Ítems › Clasificación en Configuraciones › Maestros › Ítems, paleta «Clínica» = ciruela y arena). **ui-marco-1a** fusionada (#459). **ui-marco-1b** en `modulo/ui-marco-1b` (#460): isla con margen parejo, raya activa con goo vertical (`marco/barra/railGoo.ts`), modos «Tinte suave», «Color de la paleta» y el nuevo «Degradado del botón» (`sb_activo: 'boton'`), espaciado ESP-1…5. Pendiente de Carlos: claves de Turnstile en el `.env` de la API y HTTPS para abrir la reserva en línea. **ui-marco-1b** fusionada (#460). **hon-3b1** en `modulo/hon-3b`: comprobante (NCF del médico o B11), compra con asiento al aprobar, pagar desde la liquidación con la tasa del día, «Pagada» sola, anular manda el B11 al 608 (migración 119). **hon-3b1** fusionada (#461). **hon-3b2** en `modulo/hon-3b2`: comprobante de pago con constancia de retención, envío al médico por enlace de un solo uso (`/honorario`, migración 120), Configuraciones › Honorarios. **hon-4** aprobada (P1–P10, 17-dic). **hon-4a1** en `modulo/hon-4`: IR-17 en Declaraciones (migración 121) y aviso del 606. **hon-4a1** fusionada (#463). **hon-4a2** en `modulo/hon-4a2`: constancia anual de retención (migración 122). **hon-4a2** fusionada (#464). **hon-4b** en `modulo/hon-4b`: portal «Mis honorarios» (`/mis-honorarios`, permiso `puede_ver_mis_honorarios` al vincular el usuario en la ficha, objetar y «Conforme», migración 123). **hon-4b** fusionada (#465). **hon-4c1** en `modulo/hon-4c`: reportes «Honorarios por médico / por estudio» (Nómina › Reportes y Reportes › RR. HH.) y margen y producción por médico con los honorarios liquidados o estimados. Sigue **hon-4c2** (cierre de Nómina).
- **pon-3b Ponche: eventos HTTP, reloj callado y mejoras (16-dic, esta cuenta):** Carlos aprobó las mejoras del probador
  («Apruebo las mejoras sigue pon-3»). Construida en `modulo/pon-3b`, sin migración: eventos HTTP (Hikvision, Dahua y
  webhooks) en `/api/reloj/eventos`, aviso de reloj callado en la campana y BTN-004 a BTN-009. Con esto queda completo
  pon-3. Esperan a Carlos los ajustes de espaciado del kit compartido (K-1…K-4) y los puntos abiertos de pon-4a.
- **pon-3a Ponche: relojes de cualquier marca (16-dic, esta cuenta):** Carlos pidió que el reloj sea genérico y aprobó §6
  R1–R10 («Apruebo lo recomendado pon-3»). Construida en `modulo/pon-3`, migración 115: Parámetros › Relojes (ADMS para
  ZKTeco y compatibles, API con llave, archivo con mapeo), códigos por persona, marcas sin dueño, probado simulando un
  ZKTeco. Incluye BTN-001/002/003 de la prueba completa del ponche. Fusionada en `main` (#451).
- **pon-4b Ponche: avisos, Agenda y reporte (16-dic, esta cuenta):** construida en `modulo/pon-4b` (sale de pon-4a, PR #449):
  avisos de tardanza, falta y jornada sin cerrar en la campana; «En el centro desde…» en Agenda › Médicos; reporte CSV de
  asistencia con bitácora. Con esto queda completo pon-4; falta pon-3 (reloj ZKTeco), que espera el modelo de Carlos.
- **pon-4a Ponche: asistencia y cierre (16-dic, esta cuenta):** Carlos aprobó §5 A1–A12 («Apruebo lo recomendado»).
  Construida en `modulo/pon-4a` (sale de `modulo/pon-4`, que trae la propuesta), migración 114: Ponche › Cierre por quincena,
  horas extra por semana, nocturno, feriado o descanso, faltas y tardanzas como propuestas pendientes; calcular la quincena
  se frena sin el cierre; aviso del tope trimestral en Hoy. Sigue pon-4b (campana, Agenda y reporte CSV).
- **nom-9 Reportes y cierre de Nómina (15-dic, esta cuenta):** construida en `modulo/nom-9` con la auditoría de cierre y lo
  que Carlos aprobó de ella (D5 en toda Nómina, frenos de cierre, INFOTEP de la bonificación, separación de funciones);
  Fusionada en `main` (#444).
- **pon-2b Ponche: kiosco (16-dic, esta cuenta):** Carlos eligió un permiso nuevo («Kiosco de ponche»). Construida en
  `modulo/pon-2b` (sale de pon-2), migración 113: `/kiosco-ponche` con nombre, PIN de 6 números y foto; PIN propio en
  «Ponchar», bloqueo a los 5 errados y «Borrar PIN» en Horarios. Sigue pon-4 (reglas, horas extra y cierre de la asistencia).
- **pon-2a Ponche: marcar (15-dic, esta cuenta):** construida en `modulo/pon-2` (sale de pon-1, PR #446), migración 112:
  `/ponchar` (botón en el Inicio) con un solo teléfono, geocerca, foto opcional, cola sin internet y correcciones;
  Nómina › Ponche con Hoy, Marcas y Horarios. PR #447.
- **pon-1 Ponche: horarios (15-dic, esta cuenta):** Carlos aprobó D1–D14 tras la investigación (`docs/propuesta-ponche.md`;
  orden pon-1 → pon-2 → pon-4 → pon-3). Construida en `modulo/pon-1` (PR #446), migración 111: pestaña «Ponche» › Horarios (turnos,
  quién trabaja cuándo, sedes con geocerca) y «Reglas del ponche» en Parámetros. Sigue pon-2 (marcar desde el teléfono y
  el kiosco). La ley (nocturno, recargos) está por confirmar en el texto oficial: el proxy bloquea mt.gob.do e ilo.org.
- **nom-9b Pendientes de la auditoría (15-dic, esta cuenta):** Carlos aprobó los seis; construida en `modulo/nom-9b`
  (sale de nom-9), migración 110 (`corrida_de`/`corrida_periodo_id` en `nomina.prestamo_cuotas`). Kit: pestañas en 3
  columnas bajo 360 px, `TarjetaCifra` con consulta de contenedor, zona táctil de 48 px en los nombres de fila y relleno
  igual en el encabezado de las listas; «Recalcular» con confirmación; bitácora con el documento impreso; «tú» en
  Nómina; FIN-6 y FIN-7. PR #445 con fusión automática. Espera a Carlos: alinear la barra de pestañas del kit con el
  margen del título (5–7 px; ESP-3 del guardián, ya existía).
- **Reserva en línea v2 (14-dic, esta cuenta):** Carlos aprobó R1–R11 y la maqueta `docs/maquetas/reservar-v2.html`, y pidió
  **pestañas por categoría** en el paso 1 (solo se ven los estudios de la pestaña; el buscador busca en todo).
  - **res-5 (visual y celular) fusionado en `main`:** una superficie con la clínica dentro, fondo sereno (`useHojaAcceso(t, sereno)`),
    «La clínica» en el paso 1 (horario de hoy: `ConfigReserva.horario`), botón apagado con lo que falta, precio a la derecha
    (`Opcion fin`), pestañas por categoría, hoja «Su cita» desde la barra de abajo, logo chico arriba, contactos en el celular,
    semana con desvanecido y trato de usted. Pruebas: `reservar-clinica`, `reserva-horario` (API) y e2e `12-reservar`.
  - **Para Carlos (piezas del kit, no tocadas):** la X de `ui/sheet` mide 16 px; `PestanasGoo` arranca 5–7 px corrida del margen
    y descarta un toque durante su animación; `Opcion` usa el mismo radio que la tarjeta; la semana se queda en esqueleto
    tras un 429 (límite 30/IP); `/api/auth/refresh` da 401 en cada página pública.
  - **res-6 (formulario) fusionado en `main`:** migración **103** (`agenda.citas`: `documento_tipo`, `telefono_whatsapp`,
    `reserva_para`, `reserva_por_nombre`, `reserva_parentesco`; tabla `agenda.cita_consentimientos` con versión, IP y navegador).
    La página manda `v: 2` (`ReservaV2Schema`, `erroresCruzados` en shared; la API elige el esquema con `leerReserva` y guarda
    con `guardarV2`); el formulario libre de la web de la clínica sigue con `ReservaWebSchema`. Campos: para quién (y quién
    reserva y parentesco), nombres, apellidos, nacimiento, sexo, cédula o pasaporte con máscara, teléfono con WhatsApp (sin
    WhatsApp el correo es obligatorio), seguro con la lista de ARS (`ConfigReserva.ars`), nota de 500, aviso de privacidad
    (Ley 172-13, obligatorio) y recordatorios por WhatsApp. Errores al salir del campo y todos a la vez al seguir, con el foco
    al primero. Nombres nuevos en shared: `PARENTESCOS_RESERVA` y `mascaraCedula` (ya existían `PARENTESCOS` y `formatoCedula`).
    Cierre: guardian-espaciado, probador-botones (BTN-1 teléfono tecleado con 1 delante, BTN-2 foco, BTN-3 y BTN-4
    arreglados) y escritor-pruebas-modulo (la API ahora avisa de todo a la vez y acepta `v:"2"`).
  - **Para Carlos (kit, no tocado):** campos de 36 px y `Alternar` de 28–32 px en escritorio (piden 48 en páginas públicas,
    ESP-5/6); `Envoltura` con `gap-1.5` y `Casilla` con `gap-2.5 mt-0.5` (ESP-4); filas de `Pares` de 33 px (ESP-7).
  - **res-7 (flujo) en `modulo/res-7`:** 3 pasos (Servicio → Día y hora → Sus datos, con el captcha y «Reservar cita» al
    final; `Confirmar.tsx` pasó a `EnvioReserva.tsx`), el paso 2 abre con el primer día con turnos, «turnos» en vez de
    «horas», y la cita de /reservar entra **confirmada** (con fila `crear` en `agenda.historial_citas`); el formulario
    libre de la web sigue pendiente. `RespuestaReserva.estado` y la pantalla final lo dicen. **Barra por tramos**
    (pieza nueva `components/ecognia/BarraTramos`, en `/kit`; Carlos pidió la «segment bar» del video): «Paso N de 3» con
    el número que rueda, un tramo por paso que se llena en vivo (`avance` de `useReserva`, `avanceDatos` en `datos.ts`) y
    «X % completado». Cierre: guardian (ESP-1/3/4/5 arreglados), probador-botones (BTN-1 foco al cerrar la hoja, BTN-2
    foco tras «Elegirlo», BTN-4 semana sin esqueleto eterno + «Reintentar», BTN-6 «Sin turnos libres» arreglados) y
    escritor-pruebas-modulo (API estado, pasos, e2e `13-reservar-pasos`).
  - **res-8 (Carlos 14-dic, «arregla los 4 puntos»):** BTN-3 `PestanasGoo` ya no ignora un toque durante la animación
    (la pastilla sale desde donde va); BTN-5 `refrescoInicial` no pide el refresh en /reservar ni /mi-cita (sin 401); el
    429 público dice «Espere… vuelva» (usted, también en aceptar cotización); el vidrio del boleto lleva `rounded-3xl`
    solo en `Listo.tsx` (el `VIDRIO` del kit no cambia).
  - **Estado del encargo «reserva v2» (Carlos 14-dic):** arranque §4.2 ✓ · propuesta y plan leídos ✓ · R1–R11 aprobadas
    ✓ · maqueta antes/después aprobada (con pestañas de categorías) ✓ · res-5 ✓ (PR #430) · res-6 ✓ (PR #431, migración
    103, Ley 172-13) · res-7 ✓ (PR #433, 3 pasos, cita confirmada, barra por tramos) · cierre de cada ronda con
    verificar, guardian, probador y escritor ✓ · traspaso al día ✓ · res-8 (los 4 puntos) en PR. **Nada pendiente de la
    reserva v2**; siguen esperando a Carlos: PACS D1–D8, ESP-6 de Empresas y FIN/SEG de nom-3 y nom-4.
- **Agentes de funcionalidad instalados (14-dic, Carlos):** `probador-botones` (BTN, clic en todo), `auditor-contratos`
  (CON, web ↔ API ↔ shared), `reparador-funciones` (prueba que falla → arreglo → verificar, rama `correccion/…`) y
  `escritor-pruebas-modulo`. Están en `.claude/agents/`, en `/auditar` (Fase 8) y en `/corregir`; plan
  `plan-auditores-crm-moderno.md` (Fase 8). **Al cerrar cada módulo:** `probador-botones` + `escritor-pruebas-modulo`.
  Primer uso sugerido: Nómina.
- **14-dic: nada a medias.** nom-3 cerrada y fusionada; la otra cuenta sigue con la lista «Para el chat nuevo (14-dic)» de §6 (pendientes FIN y nom-4).
- **nom-5 (14-dic, «seguimos con los pendientes de nom-3 y nom-4», rama `modulo/nom-5`):** FIN-3 hecho (`parametrosA`
  avisa `parametro_falta`, que bloquea, y `parametro_por_confirmar`, que no; la categoría se lee al cierre de la quincena,
  `parametros(aFecha)`), FIN-2b (concepto de sistema `bonificacion` y retención del 0,5 % del INFOTEP), FIN-6 (la línea de
  la cuota guarda el id de la cuota), FIN-8 (pruebas del motor y de la API) y `nomina.isr_escala` con `creado_por` y
  `deleted_by`. **Migración 104; la siguiente es la 105.** Quedan para Carlos: **SEG-7** (`registrarLog` se traga su
  error, en todo el CRM: ¿las exportaciones fallan si la bitácora no guarda?) y la **propuesta de nom-4**
  (`docs/propuesta-nom4.md`, D1–D8, con la pregunta del banco de la clínica). La prueba de integración con base real de
  aprobar y reabrir sigue pendiente (va con nom-4, que toca el mismo flujo).
- **Interfaz por módulo (9-dic), plan `docs/plan-ui-por-modulo.md` (manda en el orden):** une línea gráfica, Tailwind,
  rendimiento, homogeneidad, textos, marca e Impecable. **ui-1 fusionada (PR #359):** tokens en `estilos/tokens-linea.css`
  y pestaña «Base» en `/kit`. **Sigue lim-0** (Ecognia limpio, `docs/plan-ecognia-limpio.md`), lim-1, lim-2 y luego
  **ui-2** (Boton, Campo, Seleccion, Fecha y Opciones, Radix por dentro); lim-3 tras ui-4 y lim-4 al final. Después
  ui-3 … ui-6 y la pasada por módulo (fases M0–M7, piloto Nómina; nom-2 va después de su pasada). **11-dic: ui-2 y ui-3
  hechas; sigue ui-4.**
- **Rendimiento y afinado, plan `docs/plan-rendimiento.md` (al día el 9-dic):**
  - **Fusionado:** fases 0, 1 y 2 (#338) y fase 2b (#340): alertas de Contabilidad debajo, entrada sin desenfoque, saltos
    < 0,02 en todas las rutas medidas, sesión y datos en paralelo, mediciones de adorno después de pintar
    (`lib/trasPintar.ts`). Luego la plantilla de página y el «Resumen» como tablero (#342: Pacientes, Inventario; #344–#346:
    Médicos y Empresas).
  - **Pendiente:** el título en el perfil modesto sigue en 2,1–3,0 s (en el normal, 0,3–0,4 s); causas en el plan.
  - **Sigue:** decidir con Carlos partir el CSS por módulo y aligerar el marco; después, la **fase 3** (red neuronal en un
    worker, ajuste en equipos lentos, vidrio sin recálculo) y la **fase 4** (ajustes visuales). Nada se fusiona sin su «sube».
- **Finanzas fin-13 (esta cuenta, 7-dic), rama `claude/upbeat-ride-gb67if`:**
  - PR #303 fusionado: documentos ordenados (fin-13 → fin-14 → fin-10 → fin-11; fin-15 aprobada), flu-6, consulta legal
    y **13a** (migración **081**, `estadoCobro`, C80–C93).
  - PR #306 fusionado: **13b** (migración **082**, órdenes desde la factura y la ARS, «Factura primero» en la API) y
    graphify. Carlos aprobó D2–D5.
  - PR #307 fusionado: **13c** (anulaciones, `clinico/anular.ts`). Todo fin-13 sigue apagado (`fin13_desde` vacío).
  - PR #309 fusionado: **13d-1** (barrera de firmar y entregar en PACS y Evaluaciones, permiso «Entregar informes y
    documentos»). Carlos aprobó D6–D9 (plan fin-13).
  - PR #314 (8-dic, Carlos aprobó las capturas y pidió la pestaña «Borradores»): **13d-2**, Certificados en borrador con
    «Emitir» (D6, migración **083**), Notas y reporte de salud (D7). Detalle en `docs/modulos/finanzas.md`. 
  - PR #316 fusionado (8-dic): **13e**, urgencias sin factura (permiso nuevo, modal en la Agenda, «Por facturar» en Caja).
  - **13f (8-dic) en PR, sin fusionar hasta que Carlos vea las capturas:** crédito aprobado y límite (permiso nuevo «Aprobar
    crédito a clientes», ficha del contacto, control al emitir).
  - **13g (8-dic):** etiqueta «Cobro» en PACS, Evaluaciones y Certificados y «Servicios facturados sin informe» en la ficha.
  - **Cierre de fin-13 (8-dic):** auditores y cuadre C80–C96; arreglos en la API (migración **086**). fin-13 completo y apagado. JCE preparada (PR #322, `docs/plan-jce.md`). Antes de
    activar fin-13: `asesor-legal` (Ley 42-01, retener por deuda), 13f (crédito de empresas) y dar el permiso nuevo. Pendientes de Carlos: las capturas de los botones de la
    Agenda y del selector de Ítems. La otra cuenta no toca Finanzas.
- **Marco (barra, encabezado, cuenta, pie), rama `claude/focused-heisenberg-lwt4x8` · Carlos aprobó las 5 decisiones (5-dic):**
  - Hecho: sin pie (Ayuda y Privacidad en el menú de la cuenta, línea legal en la entrada, «Volver arriba»); «En línea»
    fijo → aviso «Sin conexión» solo sin red; mini ventana «Privacidad y cookies» (migración **080**,
    `seguridad.aceptaciones_legales`, `/api/marco/legal`, bitácora) y bloqueo hasta aceptar cuando sube
    `TERMINOS_VERSION` (`packages/shared/src/legal.ts`). El plan de finanzas pasa a 081/082.
  - Hecho (6-dic): barra lateral y barra inferior del celular aprobadas con capturas (detalle en
    `docs/auditoria/marco-barra-encabezado.md`).
  - Hecho (6-dic): encabezado aprobado con capturas. PR #286.
  - Hecho (6-dic): menú de la cuenta aprobado con capturas. Marco completo en el PR #286; falta que Carlos lo fusione.
- **Migración del CSS a Tailwind + shadcn (`docs/plan-css-propio.md`) · estado al 9-dic:**
  - Fases A (kit) y B (marco) completas; la fase C (módulos) avanza módulo a módulo, borrando su hoja vieja en el mismo PR.
  - **Ya sin CSS propio:** agenda, ayuda, empresas, historia, inicio, kit, legal, login, médicos, migración, pacientes,
    perfil, reportes y usuarios.
  - **Faltan (hojas `.css` en `modulos/`):** pacs 18, configuración 17, médico-legal 12, evaluaciones 9, certificados 4,
    docmed 4, ítems 4, tareas 4, contabilidad 3, inventario 3, notas 3, plantillas 3, ventas 3, pos 2, tesorería 2,
    vademécum 2, certificación 1, compras 1, contactos 1, gasto express 1, reporte de salud 1 y seguros 1.
  - Cada módulo nuevo que se toca se pasa a Tailwind + shadcn con el estilo de tarjetas y panel propio de Médicos y Empresas.
    `npm run css-tope` solo baja.
  - Historial detallado debajo.
- **Historial de la migración a Tailwind + shadcn (1–2 dic, rama `claude/fervent-bell-jgj9yd`):**
  - **tw-0 fusionado (#244)** · **tw-1 hecho (1-dic):** tokens en `apps/web/src/estilos/tokens.css`, `cn()`,
    `components.json`, `Movimiento`, ESLint + Prettier de Tailwind, y `css-tope` + `lint-css` en el CI y en
    `npm run verificar`. Detalle en el plan §9.
  - Carlos aprobó las 5 decisiones (plan §8): fuente del CRM; el candado ya corre en el CI, así que **la otra cuenta ya no
    puede sumar CSS viejo, `!important`, colores fijos ni `style={{…}}`**.
  - **tw-2a hecho:** 19 primitivas en `components/ui`, `/kit` › «Primitivas nuevas» y 45 choques de nombres con el CSS del
    PHP resueltos (candado `css-choques.mjs`). Detalle en el plan §10.
  - **tw-2b-1 hecho:** botón principal con degradado y relieve 3D (decisión de Carlos); `Boton`, `BotonEnlace` y
    `clasesBoton` del kit por dentro con el `Button` de shadcn, misma API.
  - **Carlos (1-dic): migración total desde cero a Tailwind + shadcn** (plan §11): fases A kit → B marco → C módulos →
    D cierre, borrando cada hoja vieja en el mismo PR.
  - **Fase A1 hecha:** campos, etiqueta, interruptor y botón de ícono rehechos en el puente
    `components/ecognia/puente-kit.css` (los módulos escriben esas clases a mano).
  - **Fase A2 hecha:** CSS de `Modal` y `Panel` en el puente, con la misma lógica.
  - **Fase A3 hecha:** avisos, menú, `Alternar` y paginación en `puente-kit-2.css`; `Modal` y `Panel` devuelven el foco.
  - **Fase A4 hecha:** `PestanasGoo` en `puente-kit-3.css`. Rellenos de acento profundos con letra clara (Carlos).
  - **Fase A5 hecha:** `confirmar` sin SweetAlert (`kit/confirmar/`, misma firma). **Fase A completa.**
  - **Fase B (marco) hecha, plan §12:** B1 pie, B2 cabecera, B3 menú lateral, B4 vidrio y B5 limpieza de `global/`.
    Lo vivo de `global/` y de las hojas de vidrio y paletas (variables por `data-*`, corriente de fondo, transiciones) se
    migra con los módulos que lo usan (fase C). Sigue la **fase C**: Agenda, Dashboard y luego `docs/modulos/README.md`.
  - **Carlos (2-dic): nada se fusiona sin su confirmación.** Los PR se abren sin fusión automática; se fusionan cuando
    Carlos dice «sube». Pendiente: un sitio de prueba en SmarterASP para probar antes (esperando sus respuestas).
  - **Carlos (1-dic): el aspecto del kit se queda** (las piezas de shadcn «se ven muy simples»). shadcn solo por dentro,
    con el estilo del kit (plan §12, «Decisión de Carlos»). Comparación en `/kit` › «Kit vs shadcn».
- **Revisión de arquitectura (Carlos, 30-nov):** un PDF hecho por otra IA, revisado en `docs/revision-arquitectura.md`.
  Es correcto en lo general, pero cita documentos que no existen. Pendientes en orden:
  - **A1 hecho (30-nov, rama `claude/practical-planck-fcuolj`):** Vitest (56 pruebas de dinero, caja, ITBIS y NCF) y
    Playwright (5 flujos contra PostgreSQL ficticio y el simulador DGII) en el check «revisar». Ver `docs/plan-pruebas.md`;
  - **A2:** `arquitectura.md` y `decisiones.md` reales;
  - **A3 (Carlos):** proteger `main` con el check «revisar»;
  - **A4:** riesgo del hosting.
- **Cuenta `stoic-ritchie` · Dashboard (28-nov):** rama `claude/stoic-ritchie-boau0v`.
  - **dash-0 hecho:** ficha `docs/modulos/dashboard.md` y bocetos con piezas reales del kit y datos ficticios en `/kit` ›
    «Boceto · Dashboard» (`modulos/kit/boceto-dash/`, prefijo CSS `bd-`): Vista general, Mi consulta, burbuja, barras
    2D/3D, mapa de calor 2D/3D y Gestionar usuario › Panel principal. Capturas con
    `capturar.cjs` (Playwright, sirve `apps/web/dist` y simula la API con un superadmin ficticio).
  - Carlos (28-nov): «cuando termines puedes proceder con la creación» → se siguió con la construcción.
  - **dash-1 hecho:** `kit/graficas/` (`TarjetaGrafica`, `BarrasEstado`, `MapaCalor`, `BurbujaEstado`, `ConmutadorVista`,
    `useVista3D`; `Grafica` de Chart.js subió de Reportes), estilos `20-graficas.css`, muestra en `/kit` › «Gráficas 2D · 3D»
    y criterio «Gráficas 3D» en `npm run auditar-kit` (los ✗ que marca son la lista de dash-7). El boceto ya usa estas piezas.
  - **dash-2 hecho:** `GET /api/dashboard/datos?rango=&desde=&hasta=&vista=` (`api/modulos/tablero/`, tipos en
    `shared/src/dashboard.ts`).
    - Cada bloque (Agenda, Dinero, Módulos) solo con su permiso (`PERMISOS_BLOQUE_DASH`).
    - Los bloques van en paralelo, con tope de 8 s y caché de 60 s (10 min si el período ya cerró). Si uno falla, sale
      `{ ok: false }` y los demás se ven. Server-Timing por bloque.
    - Reusa `bloqueCitas` y `bloqueFinanzas` de Reportes: misma cifra en los dos lados.
    - Lo nuevo: puntos de la gráfica con barra fantasma, desglose y médicos para la burbuja, días fuera de lo normal
      (más de 2 desviaciones contra las 12 semanas previas), hoy y próximas 8, inasistencia, cobrado hoy contra ayer,
      disponible y proyectado, los KPIs de los 10 módulos del PHP (una consulta agregada por módulo) y las alertas.
    - Permisos nuevos en `PERMISOS_ECOGNIA`: `puede_dashboard_ver_como` (hereda de «Configurar sistema») y
      `puede_personalizar_dashboard` (hereda de «Ver dashboard»).
    - Probado con usuarios simulados por rol (superadmin, recepción, médico, contabilidad, sin permisos): cada uno recibe
      solo lo suyo. Script de prueba con esbuild y datos ficticios, fuera del repo.
  - **dash-3 hecho (primera versión):** la pantalla `/` (`modulos/inicio/`, hoja `kit/estilos/modulos/dashboard*.css`,
    prefijo `dsh-`).
    - Cabecera fija: saludo, perfil, período (PestanasGoo; «Más» con mes anterior, trimestre y personalizado), modo privado,
      Nueva cita, menú ⋯ (actualizar, CSV con bitácora en `POST /api/dashboard/exportar`, imprimir) y «Ver como».
    - Frase de estado por reglas, lo urgente (las alertas), accesos del perfil (Dock), pulso, citas por día
      (`BarrasEstado`) + Hoy, mapa de calor (`MapaCalor`), Explorar y Tus módulos con su detalle.
    - El orden de las secciones sale del perfil. Sin «Ver dashboard» se ve solo el saludo y los accesos.
    - Esqueleto, fallo por bloque con «Reintentar» y aviso «No hay información».
    - Se retiró el boceto de `/kit`.
    - La Agenda acepta `?dia=AAAA-MM-DD` (el botón de la burbuja).
    - Probado con la respuesta real de la API (base local, datos ficticios) servida a la web compilada: superadmin,
      recepción y sin permisos, en 375/768/1280, claro y oscuro. Nada se sale y no hay errores de consola.
      `auditar-kit`: inicio 100 %.
  - **dash-3 · paridad y módulos de Ecognia** (Carlos, 28-nov: «el dashboard debe estar conectado a los módulos de
    Ecognia, por ejemplo ARS, contabilidad, inventario, PACS, evaluación médica, historia clínica»):
    - «Tus módulos» suma ARS, Ventas, Compras, Inventario, Contabilidad, Historia clínica y Tareas
      (`api/modulos/tablero/conectados.ts`), cada uno con el permiso con el que se entra al módulo. Cuando el módulo ya
      tiene su resumen, se usa ese mismo: `antiguedad` de ARS, `resumenInv`, `resumenCtb` y el resumen de Tareas.
    - Sus avisos entran a «Lo urgente»: insumos agotados, bajo el mínimo y vencidos; ARS con más de 90 días; facturas
      vencidas de clientes y de proveedores; consultas sin cerrar; tareas vencidas.
    - Gráficas: menú ⋯ de cada una (barras o líneas, ver como tabla, ampliar, descargar imagen). La principal alterna
      «Citas · Dinero» (el flujo de efectivo del PHP; el perfil Finanzas arranca en Dinero). Lectura rápida del mapa de
      calor.
    - En tablet y escritorio, «Tus módulos» es una cuadrícula.

    - dash-6 (resto): alertas por umbral (necesitan el Communication Hub) y envío programado (necesita el motor de rep-7).
  - **dash-8 hecho (28-nov):** auditorías en `docs/auditoria/dashboard-{codigo,paridad,ui,accesibilidad}.md` y sus arreglos;
    Explorar completo, «Tus módulos» con tendencia, e-CF en el panel, accesibilidad del kit (modal, contraste, menú),
    burbuja emergente en todos los módulos, gráficas de Nota de evolución. Decisiones de Carlos en la ficha.
    - Aprobado y hecho (dash-8b): Dock con nombres en táctil (#5), detalles a la vista (#7), cabecera fija con vidrio solo
      en escritorio y que se desplaza en celular y tablet (#8, Carlos), «Ver como» con PestanasGoo (#9), sin cajas dentro
      de cajas (#13), número de orden en Mi panel (#14), logo según el tema en la TV y la regla de la burbuja en CLAUDE.md.
    - Hecho en el mismo PR: scroll del sidebar (marcas que estiraban el área) y «Maestros» como título de sección.
    - **Rondas aprobadas por Carlos (28-nov), cada una en su chat:**
      - `cfg-maestros` **hecho (29-nov)**: área «Maestros» en el Centro de configuración (Contactos nueva; Ítems e
        Inventario se mudaron desde Servicios). Contactos: NCF por defecto con y sin RNC, crédito, límite y moneda
        propuestos al crear, RNC obligatorio a proveedores, padrón DGII y cédulas viejas (`cto_*`, aplicados en
        `maestros/contactosEscribir.ts` y el formulario). Ítems ya tenía su configuración (Clasificación y numeración).
        Antes decía: sección «Maestros» en el Centro de configuración. Contactos: NCF y condición de pago por
        defecto, días de crédito, validar RNC con el padrón DGII, avisar duplicados. Ítems: ITBIS por defecto,
        numeración y unidades. Inventario ya tiene la suya: se enlaza.
      - `cfg-indicaciones`: Configuración › Documentos clínicos › Indicación médica con lógica propia (hoy solo
        enlaza a Plantillas): **Receta** (papel, encabezado y firma, vigencia, QR de `validar-receta`, pie, diagnóstico,
        numeración), **Órdenes** (lab e imágenes: papel, estudios frecuentes, diagnóstico o justificación, prioridad,
        QR), **Referimiento** (especialidades y centros, motivo obligatorio, plantilla, papel y firma) y
        **Vademécum** (quién agrega o importa, fuentes, alertas de alergias e interacciones, presentación por defecto).
        Leer antes el PHP (`configuracion.php`, `vademecum*.php`, `validar-receta.php`) y lo que ya existe en
        `modulos/plantillas` y `modulos/vademecum`.
    - Validar con Carlos los 4 puntos del PDF de arquitectura (pruebas automáticas, kit propio, Next solo API por
      IIS, convivencia con el PHP).
    - Pendientes de dash-3: «Hay datos nuevos · Congelar», la lectura rápida del mapa de calor, el bullet chart con la meta
      (espera las metas de Configuraciones › Clínica) y la vista sin conexión con la última foto.
- **Cuenta `dreamy-johnson` (28-nov):**
  - **Agenda y Seguros cerrados:**
    - plan de la Agenda ag-1 … ag-6 y R1–R3 (#221);
    - Seguros fin-9a … fin-9e (#222, migraciones por la **077**);
    - auditoría final D1–D5 (#220).
  - **Sigue en un chat nuevo · Dashboard dash-0** (`docs/plan-dashboard.md`, aprobado con las 10 decisiones). Rama
    `modulo/dashboard`. Luego flu-3 y fin-10.
- **Cuenta `claude/relaxed-keller-yc5vcs` · Vendedor, sucursal e impresos (Carlos, 27-nov):**
  `docs/plan-facturacion-sucursales.md`.
  - fac-1, fac-2 y fac-3 hechas (migración **076**): sucursales, tipos de vendedor y vendedores en Configuraciones ›
    Finanzas; vendedor y sucursal en Ventas, POS y el cobro de la Agenda; el impreso e-CF como la DGII; el B01/B02 con
    firmas y sello «Recibo pagado»; el QR con FechaFirma en `%20`.
  - Esperando a Carlos: el arreglo de la pieza `Tarjeta` a 375 px.
  - Configuraciones acomodado en cada resolución (#213, aprobado por Carlos).
  - **rep-3 hecha** (Reportes › Inventario: conciliación almacén contra contabilidad, sin migración).
  - rep-3 fusionada (#214).
  - **Plan de editores, impresos, collages, firmas y escaneo** (`docs/plan-editores-impresos.md`) y 4 agentes nuevos en
    `.claude/agents/`. Esperando las decisiones de Carlos (§5); no se audita hasta que él lo diga.
  - **Plan de Soporte y Legal** (`docs/plan-soporte-legal.md`) y agente `asesor-legal`. Esperando las decisiones de Carlos (§5).
  - **rep-4 hecha** (Reportes › Producción y caja, sin migración).
  - **rep-5 hecha** (Reportes › Contables y fiscales; arreglado el error 500 del reporte ITBIS de Contabilidad).
  - **Sigue:** rep-6 (ARS y RR. HH., cuando existan) y rep-7 (envío programado), según diga Carlos.
- **Cuenta `claude/relaxed-keller-yc5vcs` · Reportes reestructurado** (Carlos, 27-nov: «sigue» con Reportes primero; después
  Nómina): `docs/plan-reportes.md`.
  - **Hecho:**
    - rep-1, la migración de los reportes del CRM: las 5 pestañas, el Excel y el PDF; ingresos = lo cobrado;
    - rep-2, los comerciales: ventas, compras, por cliente, por proveedor, productos y antigüedad.

    Ficha en `docs/modulos/reportes.md`.
  - **Sigue:** rep-3 (conciliación de inventario).
  - Solo lee Agenda, Ventas e Inventario: no choca con la otra cuenta.
  - **Nómina nom-0 (9-dic, esta cuenta, rama `claude/eloquent-bell-tm52vp`):** Carlos aprobó las decisiones (plan §8a; sin
    comisión por referir). Hechos: parámetros verificados (§2a), tamaño de empresa automático (§2b), ZKTeco ADMS (§3a),
    migración **091**, 6 permisos, menú Finanzas › Nómina y pantalla de parámetros; cerrado con auditores y PR.
    **nom-1 (9-dic, misma rama, aprobada por Carlos):** empleados con ficha en pestañas, historial de salario, departamentos,
    cargos con escala, centros de costo, dependientes, formación, documentos privados, importar Excel y tamaño de la empresa
    automático; migración **092**; cerrada con E2E, auditores y PR. **Sigue nom-2** (conceptos, novedades, préstamos y avances) con la aprobación de Carlos.
    Propuestas al kit pendientes en `docs/modulos/nomina.md`. La otra cuenta no toca Nómina. Siguiente migración libre: **093**.
- **Plan de auditoría de la Agenda y luego flu-3 — lo continúa la otra cuenta** (Carlos, 27-nov: «actualiza el traspaso;
  continúo en la otra cuenta»). Plan: `docs/plan-auditoria-agenda.md`, rondas ag-1 … ag-6; después **flu-3 · Inventario**.
  El plan del CRM completo por capas (`docs/plan-auditoria-crm-completo.md`) queda para el final de la migración.
  - **Hecho en `main`:** ag-4 y ag-2 completo (ver «Dónde quedamos», 27-nov (5)). Rama de trabajo de la cuenta anterior:
    `claude/relaxed-keller-yc5vcs`, al día con `main` y sin cambios pendientes.
  - **Orden que eligió Carlos:** ag-4 ✓ → ag-2 ✓ → **ag-1** → ag-3 → ag-5 → ag-6 → flu-3.
  - **Lo que sigue: ag-1, el modal «Nueva cita».** Carlos ya eligió qué funciones quiere (`docs/plan-auditoria-agenda.md`
    §3 y §7):
    - §3.1: paciente nuevo dentro del modal;
    - §3.4: ARS (seguro), con cobertura y autorización;
    - §3.7: recursos (sala o equipo);
    - §3.8: horario del médico, feriados y «primer hueco libre»;
    - §3.9: citas repetidas.
    Primero `auditor-flujos` y `auditor-ui` auditan el modal (solo leen) y el informe va en `docs/auditoria/agenda-1-*.md`.
    Lo visible de lo ya migrado se le muestra a Carlos con capturas antes de aplicarlo.
  - **Decisiones vigentes de Carlos (27-nov)**, detalle en `docs/auditoria/agenda-2-cierre.md` y
    `docs/auditoria/flujo-4-sin-cita.md`:
    - Manda el cierre de Ventas. El recibo de cierre de la Agenda usa el mismo total: Agenda, Ventas y POS, por
      movimiento y con la parte de cada médico.
    - El turno se abre sobre una caja física y todo el efectivo entra a ella. Caja obligatoria por defecto.
    - «Supervisar caja» es un permiso propio de Ecognia (hereda de «Anular facturas»). **No se toca el CRM PHP** (Carlos:
      «no tienes que agregar ni modificar nada del php»).
    - Los montos por médico piden «Ver facturas».
    - La cita se agenda sola al facturar un ítem con «Se agenda»: completada, y cancelada o pendiente si se anula la
      factura.
  - **Pendiente de H14:** al cobrar en la Agenda todavía se elige el tipo de pago de Contabilidad (`metodoDe` lo traduce).
    Unir los dos catálogos queda para cuando se rehaga Configuraciones › Finanzas.
  - **Cómo se trabaja** (como en flu-1, flu-2 y ag-2):
    1. el agente audita (solo lee) y su informe va en `docs/auditoria/`;
    2. lo visible se le muestra a Carlos con capturas en 375 y 1280 px, claro y oscuro;
    3. lo que toca dinero se prueba por la API con datos ficticios y `tools/cuadre.sql`:
       - van en 0 todas las consultas menos las informativas (C22, C24, C42, C64, C67);
       - C13 y C59 tienen datos viejos de prueba;
    4. un PR por ronda, fusionado en verde; después la rama se rehace desde `main` con
       `git merge -s ours origin/<rama>` (el force-push está bloqueado).
  - **Datos de prueba locales** (todos ficticios, solo en la base `ecodev`):
    - usuarios: `prueba` / `Prueba-2026!` (superadmin) y `supervisora` / `Recibe-2026!` (cajera sin «Supervisar caja»,
      para probar el cierre ciego y «quién recibe»);
    - cajas físicas: «Caja recepción» (id 1) y «Caja consultorio (prueba)».
    - La configuración se guarda en caché 60 s: después de cambiarla por SQL, esperar o reiniciar la API.
  - **Producción:** aplicar las migraciones **054 a 067** en orden (`docs/pendientes-produccion.md`). La 064 enciende
    «caja obligatoria»; con la 066 el efectivo entra al saldo de la caja chica: el contador revisa que cada caja tenga su
    cuenta contable y que su saldo incluya el fondo.
  - **Ojo al tocar Ventas:**
    - la nota de crédito y el ANECF ya están en `main` (#183);
    - el saldo de una factura es `total − acreditado − pagado`;
    - una nota total de una factura de cita reabre la cita (`ventas/notaCita.ts`);
    - el efectivo del turno pasa por `ventas/cajaFisica.ts`;
    - lo esperado se calcula con `esperadoCaja` (shared).
- **Cuenta `claude/dreamy-johnson-dxx31y`:** flu-2 terminada (#182 y #183). **flu-3 va después del plan de la Agenda** (Carlos,
  27-nov), en la cuenta que lo continúe. Lo que sigue es la referencia de flu-3:
  (`docs/plan-auditoria-flujos.md` §5, agente `auditor-flujos`, invariante I7):
  - consumo por cita, por POS y por salida, y su devolución (ya incluye la devolución por nota de crédito);
  - lotes FEFO;
  - órdenes de compra → recepción.

  El informe va en `docs/auditoria/flujo-3-inventario.md`. Mientras una cuenta trabaja Agenda e Inventario, la otra no los toca.
- **Nota de crédito y DGII:** completo. Las 3 propuestas de la investigación de la DGII se hicieron (migración **062**,
  `docs/auditoria/flujo-2-anulaciones.md`). El 607/608 (fin-10) debe incluir las notas de crédito y los ANECF.
- **Prueba local con e-CF:** certificado `.p12` ficticio hecho con `openssl` y `node tools/simulador-dgii.mjs 4500`
  (`RECHAZAR=1` rechaza todo; `CORTAR=1` recibe el e-CF y corta la conexión).
  Configuración: `ecf_url_base` = `ecf_url_fc` = `http://localhost:4500`, `clinic_rnc` = 131000002 (RNC ficticio válido) y
  `ecf_modo` = electronico. La API guarda `sistema.configuracion` en caché: después de cambiarla por SQL hay que
  reiniciar `next dev`.
- **Para el final (Carlos, 26-nov):** revisar el responsive de **todos** los módulos con el menú lateral abierto y cerrado
  (`tools/qa-responsive.cjs`, 240–1440 px). La Agenda a 300 px ya se salía unos 12 px; la tabla de Comprobantes se corta
  con el menú abierto.
- **Queda de la auditoría por etapas** (todo de lo ya migrado):
  - Necesita migrar archivos:
    - H3: firma, sello y foto del médico;
    - H8: papelera general;
    - H9: adjuntos viejos de Evaluación y Notas;
    - H10: receta adjunta a la cita.
  - Ronda de limpieza: etapa 1 #12–#22 y #25–#29.
  - H12: `auditar-kit`.
  - H13: README de módulos.
  - H17: permisos de Caja y NCF.

### Piezas comunes (referencia para cualquier cuenta)
- **POS (pos-1):** `modulos/pos/Cifras.tsx` (importe que rueda cifra a cifra; candidato al kit), `useVenta.ts` (líneas +
  `calcularTotales` de shared), `Recibo.tsx` (FLIP con `useFlip`, deslizar para quitar). Una página **fuera del marco**
  debe llamar `telonAbrir('<selector del título>')` o el telón de marca la tapa al entrar directo. Prefijo CSS: `pos-`.
- `apps/web/src/lib/quill.ts`: registro **único** de Quill 2 con **quill-table-better**. Todo editor nuevo llama a
  `registrarQuill()` y usa `...modTablas()`, `ponerHtml()` y `leerHtml()`.
- Editor tipo hoja `modulos/pacs/editor/EditorPacs.tsx`; vista previa `modulos/pacs/informe/VistaPrevia.tsx`; PDF en el
  navegador con `evaluaciones/pdf/hoja.ts` (`envolver`) + `paginar.ts`, y bytes con `docmed/pdf/bytes.ts` (`htmlABytes`).
- Reutilizables de PACS: arrastre con clon/FLIP (`pacs/plantillas/arrastre.ts`), `SegColor`, zona de subida
  (`pacs/estudio/ZonaDrop.tsx`), IA con Claude/Gemini (`api/.../pacs/ia/proveedor.ts`).
- **Prefijos de CSS** ocupados: `pl-` (Plantillas), PACS `px-`, `pxp-`, `pxe`, `pxr`, `pxia`, `pxz`, `pcc-`, `pcl-`, `vp-`;
  POS `pos-`. Antes de usar uno nuevo, buscarlo en `apps/web/src`.
- `registro.ts` está en **300 líneas**: una pantalla aparte (como `/pos`) va en `main.tsx`; si hay que registrar otra en
  `registro.ts`, primero dividirlo por área (auditoría etapa 1 #16).

## 7. ¿Graphify?
[Graphify](https://github.com/safishamsi/graphify) arma un grafo del código para que la IA lo consulte antes de buscar.
**No hace falta** para seguir: el repo ya está organizado por módulo y estos documentos dicen dónde está cada cosa. Si se
quiere probar: el código lo procesa en local, pero **los documentos los manda a la API de Anthropic** y su modo «siempre
activo» agrega un hook antes de cada búsqueda. Si se instala, que sea en la máquina de quien lo use (no en el repo) y sin
apuntarlo a carpetas con datos de pacientes.
