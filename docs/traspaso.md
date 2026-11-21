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

## 6. Dónde quedamos (21-nov-2026)

### 6.1 Estado del código — `main` (publicado) = hasta el **PR #106** (PACS pacs-1 a pacs-3c; Notas de evolución completo)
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
- Migraciones: van por la **032**. `npm run verificar` en verde en `main`.

### 6.2 Esperando a Carlos
- **Pasaporte para calibrar la lectura:** las cédulas ya están; falta una foto y un escaneo de la hoja de datos de un
  pasaporte. Usarlos **solo en local** (scratchpad), nunca en el repo; revisar `ZONA_MRZ` en
  `apps/web/src/modulos/pacientes/lector/leer.ts` y probar con Playwright («Leer documento» → subir → «Continuar»).
- **Revisión de diseño del kit:** en `06-ck-animaciones-goo.css` se corrigió que un `ck-select` dentro de un `ck-field`
  midiera 140 px de alto en celular (afecta a todos los formularios migrados): Carlos debe verlo (regla de lo ya migrado).

### 6.3 Siguiente, en orden (regla: no se avanza de módulo hasta terminar el actual)
1. ~~reporte-salud-2, empresas-2 y reporte-salud-3~~ — hechos (PR #96).
2. **Siguiente:** Notas de evolución, PACS, Finanzas rehecha (`docs/plan-modulos-nuevos.md`), Configuraciones, y al final
   Eco IA (con Recepcionista y modo Jarvis) y Communication Hub.

### 6.4 Cómo probar en local
- PostgreSQL 16 local: `service postgresql start`; base `ecodev` (rol `eco`) con `sql/pg/001…030` aplicadas; usuario
  `prueba` superadmin; empresas, pacientes, citas y evaluaciones **ficticias**. `apps/api/.env.local` con `PG*`,
  `DB_NAME/DB_USER/DB_PASSWORD` (el captcha del login los pide aunque se use PG), secretos JWT nuevos y `COOKIE_SECURE=false`.
- **Ojo:** `npm run dev` de la web da error 500 de CSS («Double colon» en `index.css`, ya existía). Para probar: API con
  `npm run dev -w @ecovita/api` y la web con `npx vite build && npx vite preview --port 5173` (usa el mismo proxy `/api`).
  Pendiente investigar ese error (solo modo desarrollo; el build pasa).
- El motor OCR se copia solo a `apps/web/public/ocr/` en `predev`/`prebuild` (`tools/copiar-ocr.mjs`); no se sube al repo.

### 6.5 Pendientes abiertos
- Auditoría de seguridad (resto) en `docs/seguridad.md`; producción (`.env`, APP_URL del QR, firmas/sello en PDF, CSP con
  captcha, **migraciones 029 y 030**, comprobar `/ocr/*` y la cámara con HTTPS) en `docs/pendientes-produccion.md`.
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
- **Cuenta principal → PACS** (rama `claude/exciting-johnson-vr4bsc`): ficha y rondas en `docs/modulos/pacs.md`
  (pacs-1 lista/nuevo/estados · pacs-2 visor e imágenes · pacs-3 informe, PDF y QR · pacs-4 envíos, retención e IA).
  **Migraciones de PACS: 040–049** (para no chocar con la otra cuenta).
  - **pacs-1 hecho** (lista, historia, estadísticas, CSV, nuevo estudio, estados; ficha `docs/modulos/pacs.md`). **pacs-2a hecho** (visor `/pacs/:id`). **pacs-2b hecho** (collage). **pacs-3a hecho** (informe `/pacs/:id/informe`; editor Quill común en `apps/web/src/lib/quill.ts` con quill-table-better, también en Médico-legales). **pacs-3b hecho** (PDF propio con QR, vista previa, verificación pública `/validar/pacs`). **pacs-3c hecho** (plantillas
    `/pacs/plantillas`, vista Tarjetas o Tabla). **PACS ya no abre el CRM** salvo la Papelera.
    **pacs-4a hecho** (envíos: todos los estudios firmados del mismo día en un correo, collages a calidad nativa, lote por
    paciente, ZIP, «al firmar, enviar»; `modulos/pacs/envio/`, API `envios/`). **pacs-4b hecho** (retención a la papelera
    con vista previa, recordatorio diario; API `retencion/`). **pacs-4c hecho** (IA del informe: Sugerir con IA y Chat con
    IA guardado por estudio, tope diario; API `ia/`, web `modulos/pacs/ia/`). **pacs-2c hecho** (Layout libre del collage: `estudio/collage/libre/`,
    receta `libre` en fracciones de la hoja). **PACS terminado** salvo la Papelera, que va con Configuraciones.
    - **Estética de tablas (PR #109, en todo el CRM):** encabezado de `.ck-fila` con franja, hover con el acento, `Alternar`
      con el estilo del selector del CRM y `nombreLegible()` del kit (nombres en MAYÚSCULAS → nombre propio al mostrarlos).
  - **Para la otra cuenta (piezas comunes que dejó PACS):**
    - `apps/web/src/lib/quill.ts`: registro **único** de Quill 2 con **quill-table-better** (cuadros tipo Word). Todo
      editor nuevo llama a `registrarQuill()` y usa `...modTablas()`, `ponerHtml()` y `leerHtml()`; el cuadro de fábrica
      de Quill ya no se usa (chocaba). Médico-legales ya lo usa.
    - Editor tipo hoja reutilizable: `modulos/pacs/editor/EditorPacs.tsx`; vista previa de documentos en un marco:
      `modulos/pacs/informe/VistaPrevia.tsx` (recibe `obtener()` que devuelve el HTML); PDF en el navegador con
      `evaluaciones/pdf/hoja.ts` (`envolver`) + `paginar.ts`, y bytes con `docmed/pdf/bytes.ts` (`htmlABytes`).
    - **Prefijos de CSS**: `pl-` es del módulo Plantillas y es global; PACS usa `px-`, `pxp-` (plantillas) y `vp-`
      (verificación). Antes de usar un prefijo nuevo, buscarlo en `apps/web/src`.
    - `registro.ts` está en **300 líneas**: las rutas de PACS se agruparon en un bloque; agrupar igual si hace falta.
    - Ruta pública nueva `/api/publico/pacs` (en `tools/revisar-rutas.mjs`) y página `/validar/pacs` (en `main.tsx`).
    - Migraciones de PACS: todavía no se usó ninguna del rango 040–049.
- **Otra cuenta → Notas de evolución** (rama `claude/festive-hopper-80haki`). **Migraciones 033–039.** Ficha y rondas en
  `docs/modulos/notas_evolucion.md`; flujo clínico según la norma dominicana en `docs/plan-flujo-clinico.md` (F1–F5
  aprobadas por Carlos). **Notas de evolución completo**: notas-1 (PR #101), notas-2 (PR #102) y notas-3 (PDF carta propio, ZIP, notas en la
  línea de tiempo de Historia clínica, Impeccable). Siguiente (pedido de Carlos): **Inventario médico**; análisis y plan de mejoras en `docs/modulos/inventario.md`,
  decisiones I1–I6 **aprobadas** (lotes FEFO, almacenes central + áreas, orden de compra en Inventario,
  insumos por estudio en Inventario, sin stock negativo). **inventario-1 hecho** (servidor con migración 034, pantalla `/inventario`, PDF, CSV y Excel; ficha `docs/modulos/inventario.md` §5b). Siguiente: **inventario-2** (lotes FEFO y almacenes), luego 3 (órdenes de compra) y 4 (Agenda). Luego Configuraciones y Finanzas.

## 7. ¿Graphify?
[Graphify](https://github.com/safishamsi/graphify) arma un grafo del código para que la IA lo consulte antes de buscar.
**No hace falta** para seguir: el repo ya está organizado por módulo y estos documentos dicen dónde está cada cosa. Si se
quiere probar: el código lo procesa en local, pero **los documentos los manda a la API de Anthropic** y su modo «siempre
activo» agrega un hook antes de cada búsqueda. Si se instala, que sea en la máquina de quien lo use (no en el repo) y sin
apuntarlo a carpetas con datos de pacientes.
