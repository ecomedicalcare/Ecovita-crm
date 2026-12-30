# Pendientes para producción (configurar al final)

Carlos configurará el `.env.production` del servidor completo al final de la migración. Esta es la lista de lo que hay que
poner y comprobar. **Nunca se sube el `.env` real al repositorio**; la referencia de cada variable está en
`apps/api/.env.example` y en `apps/api/src/lib/env.ts`.

## 1 · Variables del `.env.production`
- [ ] `APP_URL`: dirección pública **real** de Ecognia, con `https://` si ya tiene certificado. Sale en el **enlace del QR**
      de los PDF (validación), en los correos y en los enlaces de descarga. Si queda mal, el QR lleva a otro sitio.
- [ ] `CRM_PUBLICO_URL`: dirección del CRM PHP mientras convivan (de ahí salen el logo y las fotos de los PDF).
- [ ] `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`, `PGSSL`: PostgreSQL de producción.
- [ ] `DB_*`: MySQL del CRM (solo lectura, para la copia en /migracion).
- [ ] `JWT_ACCESS_SECRET` y `JWT_REFRESH_SECRET`: dos claves largas y **distintas** (`openssl rand -base64 48`).
- [ ] `DOSFA_CLAVE` (`openssl rand -base64 48`): cifra en la base el secreto del 2FA. Una vez puesta, no se cambia ni se borra.
- [ ] Google y Microsoft (acc-2/acc-3): crear las claves con `docs/guia-google-microsoft.md` y ponerlas en el `.env` (`GOOGLE_*`, `MICROSOFT_*`). Anotar cuándo vence el secreto de Microsoft.
- [ ] Correr las migraciones 084 (llaves de acceso) y 085 (Microsoft) al publicar.
- [ ] `COOKIE_SECURE=true` en cuanto el dominio tenga HTTPS; `COOKIE_SAMESITE=strict`.
- [ ] `CORS_ORIGINS`: el dominio de Ecognia.
- [ ] `TURNSTILE_*` o `RECAPTCHA_*`: las mismas claves del `config.php`, **con el dominio de Ecognia agregado** en
      Cloudflare / Google.
- [ ] `MAIL_*`: solo si Configuraciones › Correo no tiene el SMTP.
- [ ] `CRON_SECRET`: clave al azar. Las llamadas a `/api/cron/*` las hace `.github/workflows/tareas-programadas.yml` (agenda cada 30 min, padrón los lunes): poner la MISMA clave en el secreto `CRON_SECRET` del repositorio en GitHub.
- [ ] `ARCHIVOS_DIR`: carpeta PRIVADA para los estudios que sube Ecognia, **fuera de wwwroot** (p. ej. `h:\root\home\…\archivos-ecognia`),
  con permiso de escritura para el sitio y en la copia de respaldo. Nunca dentro de la carpeta publicada.
- [ ] IA externa opcional (Evaluación médica › «Extraer con IA», decisión de Carlos 19-nov-2026): la clave del proveedor
  (Anthropic o Gemini) va solo en el servidor; confirmar que el dominio del proveedor está permitido en la salida y que el
  interruptor queda apagado hasta que Carlos lo encienda en Configuraciones.
- [ ] IA del informe de PACS (pacs-4c): usa la misma clave y modelo de Configuraciones › IA y APIs. Revisar `claude_modelo`
  (el CRM traía `claude-sonnet-5`; Ecognia por defecto usa `claude-opus-5-5`), `pacs_ia_activa` y `pacs_ia_limite_diario`, y
  probar «Verificar conexión» en PACS › ⋯ › Retención, recordatorios e IA. El chat usa búsqueda web del proveedor.
- [ ] `WEB_RESERVA_ORIGENES` y `WEB_RESERVA_EXITO`: si la página web envía reservas.

- **Certificados (036):** correr la migración `036-certificados-idiomas` (idiomas nuevos y firma/sello por certificado) y
  comprobar que la clave `google_translate_api_key` esté en Configuraciones para que «Agregar idioma» traduzca solo.

- **Inventario-3 (037):** correr `037-inventario-compras` (contactos/proveedores y órdenes de compra); revisar en «Proveedores» que
  los nombres del CRM no hayan quedado duplicados por errores de escritura.

- **Inventario-4 (038):** correr `038-inventario-agenda`. Cargar los insumos de cada estudio en Inventario → «Insumos por estudio» antes
  de que la Agenda empiece a descontar (sin lista, el estudio no descuenta nada). Clave `inv_consumo_auto` (por defecto sí).

## 2 · Comprobaciones después de configurarlo
- [ ] `/api/health` responde `{"ok":true,"db":"ok"}`.
- [ ] Emitir una receta y una orden de prueba: en el PDF salen el **logo**, la **firma** y el **sello** del médico, y el
      **QR** abre la página de validación en el dominio correcto.
- [ ] Lo mismo en Certificados y Médico-legales (firma, sello y QR).
- [ ] **PACS (pacs-3b):** el PDF del informe sale con el QR a `APP_URL`/`location.origin` + `/validar/pacs?token=`. Los informes ya
      impresos por el CRM llevan `…/verificar-pacs.php?token=` (y `pacs-pdf.php?token=`): al apagar el CRM, redirigir esas
      direcciones a `/validar/pacs?token=` con el mismo token (lo mismo para `validar-certificado.php`, `validar-indicacion.php`
      y `documentos_legales_verificar.php`). Comprobar firma, sellos y `pacs_verificar_firma_sello`.
- [ ] **PACS (pacs-3c):** la Papelera de Ecognia debe listar y restaurar las plantillas de informe borradas
      (`pacs.plantillas_informe.deleted_at`), igual que los estudios.
- [ ] Iniciar sesión con el captcha real (Turnstile o reCAPTCHA) y revisar la **consola del navegador**: sin errores de
      CSP (Content-Security-Policy) ni del captcha.
- [ ] Enviar un documento por correo y comprobar que el enlace de descarga funciona.

- [ ] **Evaluación médica (evaluacion-3):** aplicar la migración `027` (QR); comprobar en producción un correo al
  paciente con los dos PDF, un envío a una empresa (ZIP) y que el peso del correo no pase de 18 MB con el SMTP real
  (Microsoft 365 rechaza más de ~25 MB). El enlace de WhatsApp y del QR usan `APP_URL`.

- [ ] **Empresas (empresas-1):** aplicar la migración `030`.
- [ ] **Pacientes (pacientes-5):** aplicar la migración `029` (cargo y área). Comprobar en el servidor que `/ocr/worker.min.js`,
  `/ocr/spa.traineddata.gz` y el `.wasm` de ZXing responden 200 (no 404 por tipo MIME) y que la consola no muestra avisos
  de CSP al leer un documento. **Calibrar con documentos reales** (Carlos enviará fotos de cédulas, versión anterior y nueva
  con chip, frente y reverso, y un pasaporte; se usan solo en local y nunca se suben al repositorio): ajustar
  `ZONA_NUM_CEDULA`/`ZONA_MRZ` (`apps/web/src/modulos/pacientes/lector/leer.ts`) y confirmar el formato del código de barras
  del reverso (`leerBarrasCedula`, `packages/shared/src/lector-cedula.ts`). La cámara exige HTTPS.

- [ ] Reporte de salud y Empresas: aplicar las migraciones **031** (reportes emitidos) y **032** (seguimiento de
      prioritarios). El QR del reporte emitido apunta a `location.origin` + `/validar/reporte-salud`: comprobar que abra en
      el dominio de Ecognia. Los logos de empresas subidos van a la carpeta privada `empresas/logos` (incluirla en la copia
      de seguridad).
- [ ] Notas de evolución: aplicar la migración **033** (origen, hora y firma de la nota, adendas).
- [ ] Inventario: aplicar la migración **034** (secuencias con candado, costo con 4 decimales, valores por defecto).
- [ ] Inventario: aplicar la migración **035** (almacenes, lotes y transferencias). Después de copiar los datos del CRM desde /migracion, abrir Inventario una vez: los artículos con existencias pasan solos como un lote en el almacén central.

## Archivos del CRM → carpeta `Ecognia` (des-1, 29-nov-2026)
- [ ] `ARCHIVOS_DIR` en `.env.production` apuntando a la carpeta **`Ecognia`**, en la carpeta madre del sitio y **fuera de la web**
      pública (nunca dentro de `wwwroot`).
- [ ] Aplicar la migración **079** (`/migracion` › Esquema).
- [ ] Copiar por FTP (o con el administrador de archivos de SmarterASP) la carpeta `uploads/` del CRM, **completa**, dentro
      de `Ecognia/_crm/` (queda `Ecognia/_crm/uploads/…`). Si hay logos en `images/` del CRM, también: `Ecognia/_crm/images/`.
- [ ] En `/migracion` › **Archivos del CRM**: «Copiar desde la carpeta» hasta que «Por copiar» quede en 0. Revisar el
      «CSV de faltantes»: buscar cada uno en el servidor del CRM, subirlo a `_crm` y «Reintentar faltantes».
- [ ] Cuando «Por copiar» quede en 0: dejar **vacío** `CRM_PUBLICO_URL` en `.env.production` (corta el último lazo: la API
      ya no pide nada al CRM) y borrar `Ecognia/_crm/` (tiene datos clínicos y no hace falta más). Probar fotos, logos y PDF.
- [ ] `VITE_CRM_PUBLICO_URL` solo lo usa `lib/crm-pendiente.ts` (páginas PHP aún sin versión); se quita en des-4.

## 3 · Revisión final: ninguna conexión con el CRM PHP (al terminar TODAS las migraciones)
Pedido de Carlos: antes de apagar el CRM PHP, revisar todo Ecognia, módulo por módulo, para que nada siga apuntando al CRM viejo.
- [ ] **Botones y enlaces**: ningún `urlCrm(…)` que abra páginas `.php` (`grep -rn "\.php" apps/web/src`), ni enlaces del menú con `crm:`.
- [ ] **Correos**: enlaces de los mensajes (descarga, validación, recordatorios) con `APP_URL` de Ecognia, no con el dominio del CRM.
- [ ] **Archivos e imágenes**: logos, fotos, firmas, sellos, estudios y adjuntos copiados a la carpeta de Ecognia; `CRM_PUBLICO_URL`,
      `VITE_CRM_PUBLICO_URL` y `urlCrm()` (`apps/web/src/lib/crm.ts`) sin uso; `archivoCrm` de la API leyendo de la carpeta nueva.
- [ ] **PDF** (los que reemplazan a mPDF): logo, firma, sello y QR leídos de Ecognia; el QR valida en el dominio de Ecognia.
- [ ] **API**: ninguna llamada a `*-actions.php` ni a otro endpoint del CRM; el MySQL del CRM solo en /migracion (y fuera después del corte).
- [ ] **CDN y recursos externos**: ningún `<script>`/CSS/fuente cargado desde el dominio del CRM; la CSP (`next.config.ts`) sin ese dominio.
- [ ] Búsqueda global en el repo de `ecomedicc.do`, `.php`, `crm-kit`, `uploads/` y del nombre de la carpeta del CRM; anotar y corregir cada hallazgo.

## Communication Hub · momentos nuevos del viaje (hub-1, 24-nov-2026)
- Preparación, Resultados listos, Encuesta de satisfacción y Cumpleaños ya se configuran (interruptor y plantilla) en
  Configuraciones › Communication Hub › Notificaciones, pero su envío automático se programa junto con los envíos automáticos
  de Ecognia (el día del corte, cuando el CRM PHP deje de enviar). Hasta entonces quedan apagados por defecto.


- **Ventas (fin-4b):** el PDF y el correo de las facturas usan `fact_pdf_formato`, `fact_pdf_pie`, `fact_pdf_terminos`, `fact_pdf_marca_agua`, `fact_pdf_sello` y las plantillas `fact_envio_*` con sus valores por defecto hasta que exista la sección Configuraciones › Finanzas › Facturación (fin-4c). Comprobar con el SMTP real que el PDF llega adjunto y que el enlace usa APP_URL.
- **Avisos al celular (av-1…av-8):** salen solo con (1) `CRON_SECRET` en el `.env` y `POST /api/cron/agenda` programado cada 30 min con `X-Cron-Key` (despacha la cola, el resumen de cada hora y el cierre a la hora de «Ajustes de los avisos»), (2) `ecognia_envios_automaticos` encendido el día del corte, (3) SMTP real para el correo, (4) la clave VAPID generada para el push (se crea sola la primera vez) y (5) para WhatsApp, el proveedor de Configuración › Notificaciones; con Meta, el texto libre solo llega si la persona escribió en las últimas 24 h: para el resto hace falta una plantilla aprobada. Probar con «Enviarme el cierre de hoy».
- **Padrón de RNC (fin-5a):** programar en el servidor `POST /api/cron/padron` una vez por semana (cabecera `X-Cron-Key: <CRON_SECRET>`, tarda 1–2 min) y comprobar que el servidor llega a dgii.gov.do; si no, subir el DGII_RNC.zip a mano en Configuraciones › Finanzas › Comprobantes.
- **e-CF (fin-5b):** poner `ECF_CLAVE_CIFRADO` (32+ caracteres al azar) en el `.env` del servidor ANTES de subir el certificado (ponerlo por primera vez más tarde no daña nada; si se cambia por otro, hay que volver a subirlo y a escribir las claves de Configuraciones). Comprobar que el servidor llega a ecf.dgii.gov.do y statusecf.dgii.gov.do; correr «Verificar» en Pruebas con el certificado real y revisar con la documentación técnica de la DGII las rutas de autenticación.
- **Gasto Express (fin-7b2):** copiar `uploads/gastos/` del CRM a la carpeta privada (`ARCHIVOS_DIR/gastos/`) y reescribir `contabilidad.gastos.comprobante` a la ruta nueva; confirmar que `ARCHIVOS_DIR` no se sirve por la web. Probar con la clave de IA real una foto y un dictado, y en un teléfono que la cámara y el micrófono pidan permiso (HTTPS).
- **Compras y 606 (fin-7c1):** elegir en Configuraciones › Finanzas › Compras las cuentas reales (Proveedores, ITBIS e ISR retenidos) y el diario; pasar el primer TXT del 606 por la herramienta de pre-validación de la DGII y revisarlo con el contador (formato de fechas y casillas) antes de enviarlo.
- **Tasas de cambio (fin-7d2):** registrar la tasa del dólar del día antes de facturar en USD. Si se quiere traerla sola del Banco Central, confirmar el servicio oficial que publica y que el servidor llega a bancentral.gov.do.

## 4 · Auditoría de seguridad y operación (25-nov-2026)

Hecho en el código (rama `claude/festive-hopper-80haki`): inyección SQL probada (revisión de las ~150 interpolaciones +
1 045 ataques a los 209 endpoints GET y al login, sin hallazgos); tiempo límite del correo SMTP; tope de 50 traducciones
de Google por persona al día y de 30 correos de facturas por persona y hora; redirección a HTTPS con interruptor;
comprobación opcional del certificado de la base; tamaño del pool y tope de consultas configurables; aviso de errores
por correo; registro de peticiones lentas (más de 800 ms, en el log de iisnode); etiqueta `publicado-AAAAMMDD-HHMM` en
cada despliegue; skills de seguridad en `ecovita-skills` (plugin `ecovita-seguridad`).

Falta hacer en el servidor (solo Carlos):

- [ ] **HTTPS en `ecognia.ecomedicc.do`:** panel de SmarterASP → SSL gratis (Let's Encrypt) para el subdominio. Después,
      en `.env.production`: `FORZAR_HTTPS=true`, `COOKIE_SECURE=true`, `CORS_ORIGINS` y `APP_URL` con `https://`.
      Comprobar: `http://ecognia.ecomedicc.do` debe saltar solo a `https://` y el navegador mostrar el candado.
- [ ] **Certificado de PostgreSQL:** pedir a SmarterASP el certificado (CA) de `pg1001.site4now.net`, subirlo por FTP
      fuera de la web y poner su ruta en `PGSSL_CA`. Si la conexión falla, dejar `PGSSL_CA` vacío y avisar.
- [ ] **Aviso de errores:** `ALERTA_ERRORES_A=<correo de soporte>` en `.env.production` (usa el SMTP de la clínica).
- [ ] **Vigilancia de caída (UptimeRobot, gratis):** crear cuenta, monitor HTTP(s) a `…/api/health` cada 5 min, aviso por
      correo. Opcional más adelante: Sentry (gratis hasta 5 000 errores/mes); habría que permitir su dominio en la CSP.
- [ ] **Llaves de captcha** (`RECAPTCHA_*` o `TURNSTILE_*`): sin ellas el login, el registro y «olvidé mi contraseña»
      no piden «no soy un robot» (los frenos por red y por cuenta sí funcionan igual).
- [ ] **Plan de SmarterASP:** anotar aquí el nombre del plan, sus límites (CPU, memoria, conexiones a PostgreSQL) y la
      política de respaldos (cada cuánto y cuántos días). Con eso se ajustan `PG_POOL_MAX` y los procesos de iisnode
      (`nodeProcessCountPerApplication`, hoy 1) para muchos usuarios a la vez.
- [ ] **Respaldos automáticos (res-1):** entrar a `/base-datos` › Respaldos, crear la clave de recuperación y guardarla
      fuera de Ecognia (sin ella no se hace ningún respaldo). Crear uno, descargarlo y comprobar que abre. Poner
      `ALERTA_ERRORES_A` en `.env.production` para recibir el aviso si falla. Cuando el sitio tenga HTTPS, cambiar la clave.
- [ ] **Respaldo propio y prueba de restauración** (en la Mac de Carlos, nunca en el repo ni en el chat; la copia tiene
      datos de pacientes, guardarla cifrada):
      `brew install postgresql@18`, luego
      `pg_dump -h pg1001.site4now.net -p 6432 -U <usuario> -d <base> -Fc -f ecognia-AAAA-MM-DD.dump`
      (si PgBouncer lo rechaza, pedir el puerto directo, normalmente 5432); restaurar en una base de prueba:
      `createdb prueba_restauracion` y `pg_restore --no-owner --no-acl -d prueba_restauracion ecognia-AAAA-MM-DD.dump`.
- [ ] **Volver atrás si un despliegue rompe algo:** GitHub → el PR que lo causó → «Revert» → fusionar. O Actions →
      «Desplegar en SmarterASP» → «Run workflow» sobre la etiqueta `publicado-…` buena.
- [ ] **Caché:** con el registro de lentas en producción (una o dos semanas de uso), elegir qué cachear. Candidatos:
      catálogos 5 min, padrón DGII 24 h, pulsos 60 s. Nunca: historia clínica, pacientes, PDF clínicos, firmas, sesiones.

## 5 · Al final de todo: prueba de ataque con IA (después de la revisión UI/UX y antes del corte)

- [ ] **Strix** (agentes de IA que atacan el CRM para encontrar y probar vulnerabilidades): instalar su CLI (Python +
      Docker) en una máquina con Docker y una llave de IA propia, apuntar **a una copia de prueba con datos ficticios**
      (nunca a producción con pacientes), correr la prueba completa (OWASP Top 10, API, accesos entre usuarios) y
      corregir cada hallazgo con su prueba de concepto. Guías en el plugin `ecovita-seguridad` (`strix-*`).
- [ ] Repetir la prueba de inyección SQL (`node tools/probar-inyeccion.mjs`, API local con datos ficticios) y sumarle los POST.

## e-CF (fin-5c1, 25-nov-2026)
- [ ] Desde el servidor (que sí llega a ecf.dgii.gov.do): subir el certificado real, «Probar conexión con la DGII» en
      **Pruebas (TesteCF)**, activar y emitir 1 factura E32 chica (RFCE), 1 E32 de más de RD$250,000 y 1 E31; confirmar
      «Aceptado» y el QR del PDF en la consulta de timbre de la DGII.
- [ ] Revisar que la dirección de Mi empresa tenga 100 caracteres o menos (la DGII la corta) y que el correo y el
      teléfono (809-000-0000) estén bien escritos: salen en cada e-CF.

## Carga (auditoría de los 6 fallos, 26-nov-2026; `docs/auditoria-carga.md`)
- [ ] **Prueba de carga** antes del corte (fallo #3): autocannon o k6 contra una copia con datos ficticios, sobre lo más
      usado (login, Agenda del día, lista de Pacientes, lista de Ventas, emitir factura) con 20–50 usuarios a la vez.
      Meta: p95 < 2 s; si algo pasa, índice o caché. Ver también el log `[lenta]` (> 800 ms) en el servidor.
- [ ] Con `ALERTA_ERRORES_A` puesto, romper a propósito una pantalla en Pruebas y confirmar que llega el correo
      «Error en web …» (fallo #5; `POST /api/marco/error`, máx. 10 por usuario cada 10 min).
- [ ] Si el servidor queda detrás de un proxy con su propio tiempo máximo, que sea **mayor de 120 s** (exportar, PDF y
      e-CF usan ese tope en la web; fallo #1).

## POS sin conexión (pos-3, 26-nov-2026)
- **HTTPS obligatorio** para cobrar sin internet. Con http no funcionan:
  - el cifrado del equipo (`crypto.subtle`);
  - el service worker (`/sw-pos.js`);
  - la app instalable.

  El POS en línea sí funciona con http.
- Comprobar que `/sw-pos.js` y `/marca/pos.webmanifest` se sirven con el tipo correcto. `web.config` ya mapea `.webmanifest`.
- Al publicar un cambio grande del POS, subir `CACHE` en `sw-pos.js` (`ecognia-pos-vN`) para que los equipos borren la copia vieja.

## Flujo del dinero (flu-1, 26-nov-2026)
- Aplicar la migración **076** (fac-1: sucursales, tipos de vendedor y vendedores; deja «Sucursal principal» y el catálogo de tipos). Comprobar el QR del e-CF con un comprobante real de certificación (`certecf`): FechaFirma con `%20` y el código de seguridad (`docs/plan-facturacion-sucursales.md`).
- Aplicar las migraciones **054 a 067** (la 064 enciende «caja obligatoria» si no estaba configurada; con ella, cobrar en la Agenda pide un turno abierto) (`/migracion` o `psql`). Después de la 066, el efectivo de cada turno con caja física entra al saldo de esa caja: el contador revisa que cada caja chica tenga su cuenta contable (Tesorería) y que su saldo inicial incluya el fondo. Las 055 y 058 no crean su índice único si en la copia ya
  hubiera duplicados (citas con dos facturas vigentes, o una factura o cobro con dos asientos): revisar el aviso
  (`RAISE WARNING`), cancelar el sobrante y volver a correrlas.
- Después de la copia, correr `tools/cuadre.sql`: todas sus consultas deben dar 0 filas.
- **Repetir pos-5 en producción** (con HTTPS, el certificado del e-CF y las cuentas contables):
  1. activar un equipo y crear el PIN;
  2. cortar la red, recargar y vender;
  3. volver y entrar para subir;
  4. revisar el e-CF diferido enviado a la DGII, los asientos de la factura y del cobro, el turno y el cuadre.

## Dashboard (dash-2 … dash-5, 28-nov-2026)
- [ ] Aplicar la migración **078** (`seguridad.usuario_panel`: la vista del panel que fija Gestionar usuario, si puede
  personalizar y su «Mi panel»). Sin ella, el panel funciona con la vista automática por rol.
- [ ] Ligar cada médico con su usuario (`clinico.medicos.usuario_id`, en la ficha del médico) para que «Mi consulta» muestre
  sus citas («Mías · Todas»).
