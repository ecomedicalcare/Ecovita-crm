# Traspaso · empieza aquí (otra cuenta, otra sesión o una IA nueva)

Este archivo es la **memoria del proyecto**: qué es, con qué está hecho, dónde quedamos y cómo seguir. Se actualiza al
cerrar cada ronda (sección «Dónde quedamos»). Las reglas de trabajo están en [`../CLAUDE.md`](../CLAUDE.md) y mandan.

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
| Web (frontend) | **React 19 + Vite 6 + React Router 7**, SPA. CSS propio del **kit** (sin Tailwind ni librerías de componentes) | `apps/web/` · kit en `apps/web/src/kit/` · módulos en `apps/web/src/modulos/<clave>/` |
| API (backend) | **Next.js 15** solo como API (route handlers `app/api/<modulo>/[accion]/route.ts`), JWT con `jose` (access en memoria + refresh en cookie httpOnly), `zod`, `nodemailer`, `bcryptjs` (hash compatible con PHP) | `apps/api/` · lógica en `apps/api/src/modulos/<clave>/` |
| Base de datos | **PostgreSQL 16** (esquemas por área: `seguridad`, `sistema`, `clinico`, `agenda`, `finanzas`, `documentos`, `ocupacional`, `pacs`…). Consultas con `sel`/`uno`/`ej`/`tx` de `apps/api/src/lib/pg.ts` (SQL con parámetros `:nombre`). El MySQL del CRM solo se **lee** para copiar datos en `/migracion` | `sql/pg/NNN-*.sql` (migraciones numeradas; van por la **030**) · plan en `docs/postgres/plan.md` |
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
7. Al cerrar: actualizar la ficha del módulo, `docs/modulos/README.md` y la sección «Dónde quedamos» de este archivo.

## 4. Configurar la otra cuenta de Claude Code
- **GitHub:** la cuenta debe ver los 3 repos (`Ecovita-crm`, `ecovita-skills`, `carcopilator`). En Claude Code web:
  conectar GitHub e instalar la GitHub App de Claude en la organización `ecomedicalcare` (o pedirlo al dueño).
- **Plugins:** no hace falta instalarlos a mano. `.claude/settings.json` de este repo ya declara el marketplace
  `ecomedicalcare/ecovita-skills` y activa `ecovita` (ECC), `ecovita-diseno` (Impeccable), `ecovita-frontend`
  (Frontend Stack) y `ecovita-uiux` (UI UX Pro Max). Al abrir el repo, **aceptar** el aviso de confiar en la carpeta / el
  marketplace. Si no aparecen: `/plugin marketplace add ecomedicalcare/ecovita-skills` y `/plugin install <nombre>@ecovita-skills`.
- **Entorno en la nube** (si se usa claude.ai/code): agregar los 3 repos a la sesión; red con los registros de paquetes
  (npm, PyPI) permitidos; Chromium/Playwright ya viene. Variables y claves: **ninguna** en el repo; el `.env.local` de la
  API se crea a mano a partir de `apps/api/.env.example` con datos de prueba.
- **Conectores:** ninguno es obligatorio. Útiles: GitHub (ya viene con la sesión). No conectar nada que lea datos de pacientes.
- **Memoria:** este archivo + las fichas `docs/modulos/*.md` + `CLAUDE.md` son la memoria. Graphify (grafo del código)
  es opcional; ver §7.

## 5. Entorno local de prueba (datos ficticios)
1. `npm ci` y `npm run build -w packages/shared`.
2. PostgreSQL 16 en local; crear una base vacía y aplicar en orden `sql/pg/001…028` con `psql -f` (o desde la pantalla
   `/migracion`).
3. `apps/api/.env.local` desde `.env.example`: `PG*` hacia esa base, secretos JWT nuevos (`openssl rand -base64 48`),
   `COOKIE_SECURE=false`, SMTP de prueba si se prueban correos.
4. Usuario de prueba: insertar en `seguridad.usuarios` uno con `rol = 'superadmin'` y `password_hash` generado con
   `node -e "console.log(require('bcryptjs').hashSync('TU-CLAVE', 12))"` (desde `apps/api`). Pacientes y demás: **ficticios**.
5. `npm run dev` (API + web) o empaquetar como producción: `bash tools/empaquetar-smarterasp.sh`, copiar
   `apps/api/.env.local` a `deploy/sitio/.env.production` y `PORT=4100 node deploy/sitio/server.js`.
6. Pruebas visuales con Playwright (`tools/qa-responsive.cjs`, capturas a 240/280/320/375/768/1024/1440 px).

## 6. Dónde quedamos (20-nov-2026)
- **Hecho y fusionado hasta el PR #87:** kit y shell, login (falta Google), Mi perfil, Usuarios, Pacientes 1–4, Médicos,
  Historia clínica, Agenda 1–4a + Lista + Cierre de caja en modal con sello «VALIDADO», Tareas, Certificados,
  Recetas y Órdenes, Vademécum, Médico-legales, Plantillas y **Evaluación médica completa** (evaluacion-1 a 4: lista,
  formulario, pruebas, hallazgos, CIE-10, aptitud, firma, PDF/QR, correo, WhatsApp, empresas, ZIP, Agenda → «Solicitada» y
  firmada → prellena la historia clínica). Estado por módulo: `docs/modulos/README.md`.
- **pacientes-5 (rama `claude/festive-hopper-80haki`, PR pendiente):** nuevo paciente en 3 pasos (Empresa → Documento → Datos) con lectura **local**
  de cédula y pasaporte (subir foto/PDF o cámara → recorte con aspecto fijo → MRZ / código de barras / OCR → verificar),
  «Leer documento» en el formulario completo, cargo y área (migración **029**) que la evaluación toma como puesto y
  departamento. Motor OCR en `apps/web/public/ocr/` (lo copia `tools/copiar-ocr.mjs`, no va al repo). Falta **calibrar con
  documentos reales** de Carlos (ficha `docs/modulos/pacientes.md`).
- **Ajustes de Carlos (20-nov):** escaneo animado del documento, «Registro rápido» en Nueva evaluación, filtros de
  Evaluación, sello «VALIDADO» dentro del recibo de cierre (también impreso), barra de la Lista de la Agenda, método de pago
  y tachado en la lista impresa, copiar al portapapeles sin HTTPS.
- **empresas-1 (misma rama):** directorio, ficha, alta/edición, activar y papelera (migración **030**). Ficha:
  `docs/modulos/empresas.md`.
- **Reporte de salud:** plan de migración y mejoras en `docs/modulos/reporte_salud.md`, **esperando la aprobación de Carlos** (D1–D5).
- **Siguiente:** reporte-salud-1 (cuando Carlos apruebe el plan), empresas-2 y calibrar la lectura con sus cédulas.
- **Después:** Reporte de salud (incluido el adjunto «Reporte de Salud»), Notas de
  evolución, PACS, Finanzas rehecha (`docs/plan-modulos-nuevos.md`), Configuraciones, y al final Eco IA y Communication Hub.
- **Pendientes abiertos:** auditoría de seguridad (resto: dependencias, health, SameSite, contadores en BD, saneo, logs,
  refresh atómico, límites de cuerpo) en `docs/seguridad.md`; producción (`.env`, APP_URL del QR, firmas/sello en PDF, CSP
  con captcha, migraciones hasta la 030) en `docs/pendientes-produccion.md`.

## 7. ¿Graphify?
[Graphify](https://github.com/safishamsi/graphify) arma un grafo del código para que la IA lo consulte antes de buscar.
**No hace falta** para seguir: el repo ya está organizado por módulo y estos documentos dicen dónde está cada cosa. Si se
quiere probar: el código lo procesa en local, pero **los documentos los manda a la API de Anthropic** y su modo «siempre
activo» agrega un hook antes de cada búsqueda. Si se instala, que sea en la máquina de quien lo use (no en el repo) y sin
apuntarlo a carpetas con datos de pacientes.
