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

## 6. Dónde quedamos (20-nov-2026, noche)

### 6.1 Estado del código
- **`main` (publicado) incluye hasta el PR #89** (lo de abajo ya está fusionado). Antes del #89: kit y shell, login (falta Google), Mi perfil, Usuarios, Pacientes 1–4, Médicos,
  Historia clínica, Agenda 1–4a + Lista + Cierre de caja, Tareas, Certificados, Recetas y Órdenes, Vademécum,
  Médico-legales, Plantillas y Evaluación médica completa (evaluacion-1 a 4). Estado por módulo: `docs/modulos/README.md`.
- **PR #89 (fusionado el 20-nov)** (https://github.com/ecomedicalcare/Ecovita-crm/pull/89). Contiene:
  1. `8621411` **pacientes-5:** alta en 3 pasos (Empresa → Documento → Datos) con lectura **local** de cédula y pasaporte
     (foto/PDF o cámara → recorte con aspecto fijo → MRZ / código de barras / OCR → verificar), «Leer documento» en el
     formulario completo, cargo y área del trabajador (migración **029**) que la evaluación toma como puesto y departamento.
  2. `682e5bc` **Ajustes de Carlos:** escaneo animado del documento (estilo Albarán · Moxen), «Registro rápido» en Nueva
     evaluación con puente animado hasta el formulario, filtros Nota/Consentimiento de Evaluación, sello «VALIDADO» dentro
     del recibo de cierre bajo el TOTAL (también impreso), barra de la Lista de la Agenda en dos filas + «Más filtros»,
     método de pago en la Lista, canceladas/inasistencias tachadas al imprimir, copiar al portapapeles sin HTTPS
     (`lib/portapapeles.ts`).
  3. `4efce05` **empresas-1:** directorio con pulso, filtros, tarjetas, ficha, alta/edición, activar y papelera
     (migración **030**). Ficha: `docs/modulos/empresas.md`.
  4. `c703e6e` **Plan del Reporte de salud** (`docs/modulos/reporte_salud.md`).
  5. Este traspaso.
- `npm run verificar` pasa en la rama. Migraciones: van por la **030**.
- **Calibración del lector con cédulas reales (21-nov, PR de esta sesión):** 6 fotos de Carlos (cédula nueva frente y
  reverso, en foto y escaneo en papel; cédula anterior frente y reverso), usadas solo en local. Hallazgos y cambios:
  la MRZ del reverso (nueva y anterior) trae la cédula partida según ICAO (número largo en los datos opcionales) y se lee
  validada con el dígito de la JCE; la línea 2 se busca por su forma (el OCR mete o quita letras); basta con 2 líneas;
  el nombre del reverso viene recortado («DAVID<ANT») y se completa con el frente; una fecha de la MRZ que no cuadra no
  se llena. Frente: segunda pasada de OCR en «texto disperso» si faltan datos, etiquetas tolerantes («Apeilido»),
  apellidos en 1 o 2 líneas, nombre sin etiqueta en la cédula anterior y nada de nombres tomados del reverso. El QR del
  reverso trae un identificador interno de la JCE (no la cédula). Resultado: la cédula sale bien en las 6; el escaneo en
  papel de baja resolución deja el nombre dudoso (mejor una foto nítida).
- **El lector llena todo el formulario (21-nov, pedido de Carlos):** además de cédula, nombre, apellido, fecha y sexo,
  ahora toma el tipo de sangre, el estado civil y la ocupación del frente y la dirección del reverso (dirección, sector y
  municipio), y pone la nacionalidad según el sexo («Dominicano/Dominicana»; `lector-cedula-datos.ts`). Esos tres datos
  clínicos viven en la historia clínica: el alta ahora los muestra y, si se llena alguno (no cuenta el estado civil solo) y
  quien registra puede crear historias clínicas, se crea su expediente al registrar (`pacientes/hcAlta.ts`).

### 6.2 Esperando a Carlos (no avanzar sin su respuesta)
- **Reporte de salud:** aprobar el plan `docs/modulos/reporte_salud.md` — decisiones **D1–D5** y qué mejoras **M1–M14**
  entran. Recomendado en el plan: D1 sí (solo finalizadas, una persona = su última evaluación), D2 sí (anonimizar a quien
  no autorizó en el reporte a la empresa), D3 = 5 personas mínimo, D5 mantener pesos 100/75/45/15.
- **Pasaporte para calibrar la lectura:** las cédulas ya están calibradas (21-nov, ver §6.1 «Calibración»); falta una
  foto y un escaneo de la hoja de datos de un pasaporte. Usarlos **solo en local** (scratchpad), nunca en el repo; revisar
  `ZONA_MRZ` en `apps/web/src/modulos/pacientes/lector/leer.ts` y probar con Playwright (botón «Leer documento» del
  formulario de Nuevo paciente → subir la imagen → «Continuar»).
- **Revisión de diseño del kit:** en `06-ck-animaciones-goo.css` se corrigió que un `ck-select` dentro de un `ck-field`
  midiera 140 px de alto en celular (afecta a todos los formularios migrados): Carlos debe verlo (regla de lo ya migrado).

### 6.3 Siguiente, en orden
1. **reporte-salud-1** (cuando Carlos apruebe): paridad + optimizaciones O1–O6 + M3, M4, M12 según el plan. Ya está leído
   todo el PHP; la lógica a portar está en `includes/reporte-salud-logica.php` del CRM y el resumen en el plan. Reglas en
   `packages/shared/src/reporte-salud.ts`, cálculo en SQL (`apps/api/src/modulos/reporte-salud/`), PDF en el navegador con
   el motor de Evaluación (`modulos/docmed/pdf/bytes.ts` · `htmlABytes`), gráficas con Chart.js (ya en la web). Firma del
   médico: reutilizar `firmaMedico()` de `apps/api/src/modulos/evaluaciones/form.ts`. Al terminar, cambiar los enlaces
   «Reporte de salud» de Empresas (hoy abren el CRM: `reporteCrm()` en `modulos/empresas/api.ts`) a la ruta nueva.
2. **empresas-2:** «Enviar a la empresa» completo (plantillas `plantillas_correo_empresa`, adjuntar el PDF del Reporte de
   salud), restaurar de la papelera cuando se migre la papelera general, subir el logo de la empresa.
3. **reporte-salud-2 / 3** según lo que apruebe Carlos.
4. **Después:** Notas de evolución, PACS, Finanzas rehecha (`docs/plan-modulos-nuevos.md`), Configuraciones, y al final
   Eco IA y Communication Hub.

### 6.4 Cómo probar en local (lo que se usó en esta sesión)
- PostgreSQL 16 local: `service postgresql start`; base `ecodev` (rol `eco`) con `sql/pg/001…030` aplicadas; usuario
  `prueba` superadmin; empresas, pacientes y citas **ficticias**. `apps/api/.env.local` con `PG*`, `DB_NAME/DB_USER/
  DB_PASSWORD` (el captcha del login los pide aunque se use PG), secretos JWT nuevos y `COOKIE_SECURE=false`.
- **Ojo:** `npm run dev` de la web da error 500 de CSS («Double colon» en `index.css`, ya existía antes de esta rama). Para
  probar: API con `npm run dev -w @ecovita/api` y la web con `npx vite build && npx vite preview --port 5173` (el preview
  usa el mismo proxy `/api`). Pendiente investigar ese error (solo modo desarrollo; el build pasa).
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
**reporte-salud-1** (rama `claude/exciting-johnson-vr4bsc`; empezó el 21-nov). Carlos aprobó el plan
`docs/modulos/reporte_salud.md` con lo recomendado (D1 sí, D2 sí, D3 = 5, D5 = 100/75/45/15, rondas 1→2→3). Pasaporte:
pendiente (Carlos lo deja para después). Alcance de esta ronda: paridad con el CRM + O1–O6 + M3 (CIE-10), M4 (estudios
pendientes completos) y M12 (gráficas con «Ver datos»), PDF carta en el navegador y enlaces de Empresas a la ruta nueva.
- Hecho: reglas en `packages/shared/src/reporte-salud.ts` y `reporte-salud-calc.ts`; API `apps/api/src/modulos/reporte-salud/`
  (`consulta.ts` SQL una por persona, `servicio.ts` caché 60 s, lista paginada, PDF con bitácora) y
  `/api/reporte-salud/:accion` (opciones, datos, lista, pdf); la caché se vacía al guardar/reabrir/borrar evaluaciones.
- Hecho también: pantalla `apps/web/src/modulos/reporte-salud/` (filtros en la URL, pulso con índice, 8 gráficas con
  «Ver datos», prioritarios, resumen con CIE-10, listado paginado), PDF carta en el navegador (`pdf/`), ruta
  `/reporte-salud` en `registro.ts` y los enlaces de Empresas (ficha, lista y menú) a la ruta nueva.
- Falta: probar en local con datos ficticios (pantalla, PDF, 240–1440 px, claro/oscuro), Impeccable (critique/audit/polish),
  `npm run auditar-kit`, ficha `docs/modulos/reporte_salud.md` (paridad) y `docs/modulos/README.md`.

## 7. ¿Graphify?
[Graphify](https://github.com/safishamsi/graphify) arma un grafo del código para que la IA lo consulte antes de buscar.
**No hace falta** para seguir: el repo ya está organizado por módulo y estos documentos dicen dónde está cada cosa. Si se
quiere probar: el código lo procesa en local, pero **los documentos los manda a la API de Anthropic** y su modo «siempre
activo» agrega un hook antes de cada búsqueda. Si se instala, que sea en la máquina de quien lo use (no en el repo) y sin
apuntarlo a carpetas con datos de pacientes.
