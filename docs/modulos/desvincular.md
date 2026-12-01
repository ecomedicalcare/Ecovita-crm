# Ficha · Desvincular del CRM viejo (des-0, 29-nov-2026)

Plan: [`../plan-desvincular-crm.md`](../plan-desvincular-crm.md).
- **Carpeta (Carlos, 29-nov):** `Ecognia`, la carpeta propia de los archivos. Es privada, está fuera de la web y no es
  `uploads/` del CRM. En el servidor la apunta `ARCHIVOS_DIR`.
- **Convención** que ya usan Configuraciones y Turnos: la ruta guardada en la base empieza con `ecognia:` (por ejemplo
  `ecognia:configuracion/logo.png`). Las rutas sin ese prefijo son del CRM (`uploads/…`, `images/…`) o una imagen
  incrustada (`data:image/…`), que no hay que copiar.

## 1. Columnas de la base con archivos (revisado en `sql/pg`, 29-nov)
| Subcarpeta de destino | Tabla · columna | Qué es |
|---|---|---|
| `usuarios/` | `seguridad.usuarios.foto` | Foto de perfil |
| `medicos/` | `clinico.medicos.foto` · `firma` · `sello` | Foto, firma y sello del médico (`sello_forma` es un ajuste, no un archivo) |
| `pacientes/` | `clinico.pacientes.foto` | Foto del paciente |
| `empresas/` | `ocupacional.empresas.logo` | Logo de la empresa (salud ocupacional) |
| `clinico/evaluaciones/` | `clinico.evaluacion_archivos.ruta` · `clinico.evaluaciones.firma_paciente_img` (y `firma_paciente`) | Estudios adjuntos y firma del paciente |
| `clinico/notas/` | `clinico.notas_evolucion_adjuntos.archivo_path` | Adjuntos de notas de evolución |
| `clinico/medico-legales/` | `documentos.medico_legales.pdf_path` · `firma_paciente` · `firma_medico` · `firma_testigo` | PDF firmado y firmas |
| `clinico/certificados/` | `documentos.certificados.pdf_ruta` · `apostilla_ruta` · `pdf_firma` · `pdf_sello` | PDF, apostilla, firma y sello usados |
| `pacs/` | `pacs.archivos.ruta_relativa` | Imágenes de los estudios (las subidas en Ecognia ya están en la carpeta privada) |
| `agenda/` | `agenda.citas.imagen_receta` | Foto de la receta o indicación traída por el paciente |
| `finanzas/` | `contabilidad.gastos.comprobante_path` · `contabilidad.caja_chica_movimientos.comprobante_path` · `contabilidad.conciliaciones.archivo` · `finanzas.items.imagen_path` | Comprobantes, estado de cuenta, imagen del ítem |
| `inventario/` | `inventario.documentos.firma_responsable` · `firma_receptor` · `inventario.movimientos.firma_*` | Firmas de entradas y salidas |
| — (no son archivos) | `finanzas.ecf_envios.xml` · `xml_resumen` · `finanzas.ncf_anulados.anecf_xml` | El XML va **dentro de la base**: no hay que copiarlo |
| — (no son archivos) | `sistema.notificaciones_usuarios.accion_url` | Enlace interno de la campanita: se revisa que no apunte al PHP |

Las firmas pueden estar guardadas como **ruta** (se copia) o como **imagen incrustada** `data:` (ya es independiente).
La herramienta de des-1 distingue las dos.

## 2. Ajustes con imágenes (`sistema.configuracion`)
- **Rutas que se copian a `clinica/`:** `clinic_logo_path`, `clinic_logo_white_path`, `clinic_sello_path`,
  `clinic_director_firma_path`, `tv_logo_path`. Las subidas desde Ecognia ya usan `ecognia:`.
- **Interruptores y medidas** (no son archivos): `*_mostrar`, `*_pdf_firma`, `*_pdf_sello*`, `fact_pdf_marca_*`,
  `firma_medico_*_mm`, etc.

## 3. Código que hoy pide al CRM (lo que cambia des-2)
- **`apps/web`:** 39 archivos con `urlCrm()`. Por módulo: Pacientes 8, Médico-legales 6, Médicos 4, Certificados 4,
  Agenda 4, Evaluaciones 3, Recetas y Órdenes 3, Configuración 3, Ventas 2, PACS 2, y 1 en Reporte de salud, POS, Notas,
  Ítems, Historia y Empresas.
- **`apps/api`:**
  - `pacientes/impresion/centro.ts`: el logo del carnet.
  - `docmed/archivo.ts`: las imágenes del CRM en los PDF; ya acepta `ecognia:`.
  - `evaluaciones/archivos.ts`: los estudios con `legacy_id` se abren en el CRM.
- **Variables:** `CRM_PUBLICO_URL` (API) y `VITE_CRM_PUBLICO_URL` (web): se borran en des-2.
- **Páginas PHP:** `papelera.php` en 5 pantallas (va con `plan-papelera.md`).

## 4. Lista de paridad de la ronda
- [x] des-0 · inventario de columnas, ajustes y código (este archivo); regla nueva en `CLAUDE.md`; carpeta `Ecognia`
- [x] des-1 · `/migracion` › **Archivos del CRM** (29-nov):
  - Copia los archivos de las 25 fuentes de §1–§2 (`api/modulos/migracion/archivos/`) a `Ecognia/<subcarpeta>/`.
  - Dos fuentes:
    - «Copiar desde la carpeta»: `uploads/` del CRM subida por FTP a `Ecognia/_crm/`; sirve para todo;
    - «Descargar del CRM»: solo lo público; las carpetas clínicas del PHP están cerradas con `web.config`.
  - Cada archivo se comprueba por su contenido (PDF, PNG, JPG, WEBP o GIF), su tamaño (hasta 50 MB) y su huella SHA-256.
    El mismo archivo en la misma subcarpeta se copia una sola vez.
  - Lo copiado queda en `sistema.archivos_copiados` (migración **079**) con `ruta_nueva = ecognia:<sub>/…`.
    **La columna original no se toca**: la cambia des-2, cuando las pantallas ya lean de Ecognia.
  - Por lotes de 20 s (cabe en iisnode), con avance, «Detener», «Reintentar faltantes» y «CSV de faltantes» (queda en la
    bitácora). Solo superadmin.
  - Las firmas guardadas como base64 ya viven en la base y no se cuentan. PACS arma la ruta como el PHP
    (`pacs_archivo_rel`).
  - **Probado** con PostgreSQL local y archivos ficticios:
    - copiados, repetidos, faltantes y rechazados (un archivo que no es imagen);
    - la segunda pasada no repite nada;
    - «Reintentar» toma el faltante subido después;
    - la columna original queda intacta;
    - las filas de PACS subidas en Ecognia no se tocan;
    - los botones probados en la pantalla.
  - `qa-responsive`: todo se ajusta de 240 a 1440 px; en celular se ven solo las fuentes con archivos.
- [x] des-2 · imágenes sin el CRM (29-nov):
  - **API `lib/imagenes.ts`:** una sola puerta para logos, fotos, firmas, sellos, imágenes de ítems y la receta de la cita.
    Lee `ecognia:<sub>/…`, las rutas viejas ya copiadas en des-1 y, solo en la transición, el CRM desde el servidor (si
    `CRM_PUBLICO_URL` tiene valor).
    - Las carpetas clínicas del CRM nunca salen por ahí.
    - `docmed/archivo.ts` y sus más de 20 usos pasan por ella; el carnet ya no descarga del CRM.
  - **`GET /api/archivos/img?r=`:** como un `<img>` no manda el token, la sesión llega en un **pase de imágenes**.
    - Es una cookie httpOnly, SameSite=Strict, que solo viaja a `/api/archivos`, con audiencia propia (no sirve como
      token) y solo usuario, rol y sesión (los permisos se consultan en el servidor, con caché de 60 s).
    - Deja de valer al cerrar o revocar la sesión.
    - Permiso por carpeta: `pacientes/` pide ver pacientes, citas, historia, evaluaciones, certificados o PACS; `agenda/`
      pide ver citas.
  - **`GET /api/publico/logo?r=`:** solo los logos configurados de la clínica, para las validaciones por QR. Firmas y
    sellos siguen viajando incrustados.
  - **Web:** `urlCrm()` y `lib/crm.ts` eliminados; 48 archivos usan `urlArchivo()` / `urlLogoPublico()`. Los PDF incrustan
    las imágenes nuevas (`docmed/pdf/bytes.ts`).
  - **Estudios de Evaluación e imágenes de PACS del CRM** se abren (y se envían) desde su copia (`copiaDe()`); sin copiar
    se marcan «Por copiar». Ya no hay «Ver en el CRM».
  - **CSP:** `connect-src` sin el dominio del CRM.
  - **Quedan en `lib/crm-pendiente.ts`** solo las páginas PHP sin versión aquí: `papelera.php` (pap-2), firma del médico
    (des-3), secciones de Configuración en espera y `PaginaPendiente`.
  - **Probado** con la API real, la base local y `CRM_PUBLICO_URL` vacío:
    - rutas viejas copiadas y propias: 200;
    - carpeta clínica: 403; salir de la carpeta: 400; sin cookie: 401;
    - usuario sin permiso de pacientes: 403 en la foto de un paciente y 200 en la de un usuario;
    - tras cerrar sesión: 401;
    - logo público configurado: 200; otra ruta: 404;
    - imagen de PACS del CRM servida desde su copia;
    - en el navegador, las fotos cargan y no hay ninguna petición a `ecomedicc.do`.
- [ ] des-3 · subir y quitar foto, firma y sello en Usuarios, Mi perfil, Médicos y Mi empresa
- [ ] des-4 · prueba con `ecomedicc.do` bloqueado: cero peticiones al CRM viejo

## 5. Antes de des-1, en el servidor del CRM
Los archivos clínicos del PHP pueden estar protegidos (no se descargan por la web, por ejemplo con un `.htaccess` que
lo niega). En ese caso no sirve la descarga directa y la copia se hace con el **zip de `uploads/` por FTP** (decisión D2
del plan). Se comprueba al empezar des-1 con un archivo de prueba.

## 1-dic-2026 · Lo que Carlos decidió y ya se quitó
- **No se migran:**
  - **Ver logs**: oculto en el menú. «Mis actividades» y el pie de Notificaciones van a Configuración › Seguridad ›
    Bitácora; más adelante, al Centro de seguridad.
  - **Panel financiero**: oculto. El Dashboard y Reportes ya no enlazan a `/finanzas`.
  - **Compatibilidad PHP**: oculto. Muere con el PHP; lo reemplaza el Centro de seguridad.
- **Papelera vieja:** oculta en el menú, y ya no se abre `papelera.php` desde Pacientes, Evaluación médica ni PACS. Lo
  borrado sigue en la base (`deleted_at`). La nueva se hace desde cero (`docs/plan-papelera.md`).
- **Corregido:** la puesta en marcha del Centro de configuración abría el PHP para SMTP y Notificaciones (`crm:smtp`), que
  ya están migrados (`centro.ts`).
- **Corregido:** la validación pública del certificado (QR) enlazaba fijo a `ecomedicc.do`; ahora muestra solo el nombre
  del centro.
- **`DB_*` del MySQL viejo:** ahora son opcionales (`env.ts`). La API arranca sin ellos; solo `/migracion` los pide y avisa
  si faltan.

**Queda (necesita un módulo antes):**
- des-3, la firma y el sello del médico (`medicos/api.ts:65`);
- Configuración › Inteligencia (`Paneles.tsx:37`, plan-inteligencia);
- el respaldo de imágenes desde el CRM (`imagenes.ts`, `CRM_PUBLICO_URL`) y los textos «sigue en el CRM» de PACS;
- después: borrar `crm-pendiente.ts`, `PaginaPendiente`, `VITE_CRM_PUBLICO_URL` y `CRM_PUBLICO_URL`, y correr des-4;
- **hasta el corte:** `/migracion` con `mysql2` y `tools/extraer-*.mjs`.
