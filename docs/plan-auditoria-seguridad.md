# Auditoría de seguridad de Ecognia — de lo simple a lo complejo

> **Estado (1-ene-2027): EN CURSO.** Carlos pidió ejecutarlo. Niveles 0, 1 y 2 entregados y aprobados; sigue el Nivel 3. Los informes
> son privados y los guarda Carlos: aquí no van hallazgos.
>
> **Cómo usar este documento:** pégalo completo en Claude Code dentro del repo. Trabaja por **niveles**: el Nivel 0 son puertas abiertas que se cierran en horas; cada nivel siguiente es más profundo y costoso. No avances de nivel hasta aprobar el informe del anterior.
>
> **Aviso realista:** ningún sistema es "imposible de hackear". El objetivo es subir el costo del ataque, reducir lo que se puede perder y detectar rápido cuando algo ocurra.

---

## PROMPT

Actúa como auditor de seguridad senior (AppSec e infraestructura) del proyecto **Ecognia**, el CRM de un centro de diagnóstico por imágenes que maneja datos clínicos de pacientes en República Dominicana.

### Contexto del sistema

- **Actual (desde el corte del 30-dic-2026):** React 19 + Vite + TypeScript (`apps/web`), Next.js 15 solo como API (`apps/api`), PostgreSQL 18 detrás de PgBouncer (base `db_ab9605_ecognia`), JWT, monorepo npm workspaces (`packages/shared`), GitHub Actions, despliegue por FTP a SmarterASP (IIS + iisnode, `.env.production` subido a mano). Dominio **`https://ecognia.ecomedicc.do`** con Let's Encrypt; DNS en **Cloudflare** (todo «Solo DNS», sin proxy todavía). Ecognia arrancó limpia: del sistema anterior solo quedó la ficha de los pacientes y no hay ninguna conexión con él.
- **Módulos:** pacientes, agenda con formulario público de citas, certificados, recetas, órdenes, documentos médico-legales con firma digital y ZIP, PACS radiológico con asistente de IA (proxy a la API de Anthropic), configuración, perfil, usuarios y roles, contactos, inventario.
- **Ya construido además:** ventas/POS/caja, contabilidad, tesorería, compras, inventario, nómina y ponche, e-CF de la DGII, historia clínica, evaluación médica, reporte de salud y empresas, portal del paciente, asistente Eco con IA, avisos en tiempo real (push, correo, WhatsApp), TV de turnos, kiosco y tableta de ponche.
- **Superficies externas nuevas (revisar en todos los niveles):**
  - Reserva de la web de la clínica → `POST /api/publico/cita` (CORS `WEB_RESERVA_ORIGENES`, Turnstile, honeypot) y cancelación por enlace del correo.
  - Login con usuario/clave + 2FA, **Google**, **Microsoft** y llaves de acceso (passkeys); portal del paciente.
  - Tareas programadas: **cron-job.org** y `.github/workflows/tareas-programadas.yml` llaman `POST /api/cron/agenda` y `/api/cron/padron` con `X-Cron-Key`.
  - Correo saliente por **Brevo** y **Mailjet** (cambio automático), SPF/DKIM/DMARC `p=reject` en Cloudflare; SMS (Twilio) y WhatsApp (Meta) previstos.
  - Proveedores de IA (Claude, ChatGPT, Gemini) con claves guardadas en Configuración › IA y API.
  - PACS: puente en la clínica (Orthanc + Worklist, código de vinculación), visor en la nube (Orthanc + OHIF, Caddy) y enlaces al paciente.
  - Validación pública por QR (certificados, documentos, informes PACS, reporte de salud), TV de turnos, kiosco y tableta de ponche.
  - e-CF: recepción y envío a la DGII; padrón de RNC.
  - Página de pausa `app_offline.htm` (juego de Eco) durante mantenimientos.
- **Planeado:** posible venta a otros centros (multi-tenant); agentes de IA con más herramientas.
- **Ya hecho antes de esta auditoría (verificar, no rehacer):** HTTPS con `FORZAR_HTTPS` y `COOKIE_SECURE`; arreglos de la auditoría del 27-dic (`docs/auditoria/informes/2026-12-27-modales-velocidad-seguridad.md`, PR 622: login, sesión, caché, F12, bcrypt en hilos, Cache-Control); `npm run revisar-rutas` en el CI; 1.045 intentos de inyección sin hallazgos (`tools/probar-inyeccion.mjs`). Decisión pendiente de Carlos: SEG-C-010, enmascarar la cédula en la lista de pacientes.
- **Observado por el dueño:** IDs secuenciales en URLs (`/certificados/298`) que podrían dejar ver otros registros al cambiar el número.

### Reglas de trabajo

1. **Solo lectura.** No modifiques, borres ni ejecutes nada destructivo. Propón cambios; no los apliques.
2. **Un nivel a la vez.** Al terminar cada nivel entrega su informe y espera mi "continúa".
3. **Evidencia siempre:** `archivo:línea`, endpoint, configuración o captura. Si no puedes verificarlo, escribe **NO VERIFICADO** y dime qué necesitas (acceso, configuración del servidor, etc.). No inventes hallazgos.
4. **Pruebas dinámicas** (intentos de acceso cruzado, escaneos, fuerza bruta) **solo en staging** con datos de prueba, nunca en producción con pacientes reales.
5. **Formato de cada hallazgo:**

   `ID (N#-##) | Severidad (Crítica/Alta/Media/Baja) | Ubicación | Descripción | Impacto | Corrección recomendada (con código si aplica) | Esfuerzo (S/M/L) | Depende de`

6. **Estado de cada control del checklist:** Cumple / Parcial / No cumple / No verificado.
7. **Al final de cada nivel entrega:** (a) lo que ya está bien, (b) hallazgos, (c) las 5 acciones más rentables de ese nivel.
8. **Referencias:** indica el requisito de OWASP ASVS, OWASP Top 10 u OWASP API Security Top 10 que aplica.

---

## NIVEL 0 — Puertas abiertas (horas · riesgo crítico · esfuerzo bajo)

Lo que cualquier atacante prueba primero. Se resuelve el mismo día.

- [ ] **HTTPS en todo:** `ecognia.ecomedicc.do` ya va por https. Verifica la redirección desde http, la renovación automática del certificado de SmarterASP y HSTS. Revisa también `ecomedicc.do`, `www`, el subdominio del visor PACS y cualquier otro.
- [ ] **Archivos expuestos por URL:** `.env`, `.git/`, backups (`.zip`, `.bak`, `.old`), dumps `.sql` y `.dump`, `web.config`, `iisnode/` (logs), `reinicio.txt`, la carpeta `_respaldo-corte-30dic`, `archivos-privados/`, logs, `node_modules`, *source maps* de producción, listado de directorios (`/uploads`, `/storage`).
- [ ] **Secretos en los repos y en su historial git** (`ecomedicalcare/Ecovita-crm`, `ecovita-skills`): claves SMTP (Brevo, Mailjet), WhatsApp, IA (Anthropic, OpenAI, Gemini), Turnstile, Google/Microsoft, `JWT_*`, `CRON_SECRET`, `DOSFA_CLAVE`, `ECF_CLAVE_CIFRADO`, credenciales de BD, tokens FTP. Revisa también los secretos de GitHub Actions y quién los ve. Si aparece alguno: **rotarlo** (borrarlo del código no basta).
- [ ] **Credenciales por defecto, de prueba o compartidas;** cuentas de administración genéricas; usuarios de ex-empleados o inactivos que sigan activos.
- [ ] **Modo debug:** `display_errors`, `NODE_ENV`, stack traces visibles, endpoints `/debug`, `/test`, `/health` que revelen versiones o configuración.
- [ ] **Endpoints de mantenimiento y cron** accesibles sin token: `/api/cron/*` (responde 404 sin `X-Cron-Key`: comprobar comparación en tiempo constante y que la clave no salga en logs de cron-job.org ni de GitHub), `/migracion`, `/api/respaldos`, `/api/basedatos`, diagnóstico.
- [ ] **Sitios viejos del mismo hosting:** el sitio `crm` (medicrm, solo se usó para pruebas) sigue activo: es otra superficie en el mismo servidor. Decidir fecha para detenerlo; la base `ecotest` se borra desde el 6-ene-2027.
- [ ] **Backups:** ¿existe una copia reciente de BD y archivos **fuera** del servidor de producción? Hoy el único respaldo externo es `ecotest-30dic.dump` en la PC de Carlos (con datos de pacientes: ¿cifrado? ¿dónde más?).
- [ ] **2FA en las cuentas "llave maestra":** correo del dominio, registrador de dominio y DNS, panel de SmarterASP, **Cloudflare**, GitHub, Google Cloud y Microsoft Entra (login), **cron-job.org**, Brevo, Mailjet, Meta/WhatsApp, Twilio, proveedores de IA. Si alguna cae, cae todo.

---

## NIVEL 1 — Higiene básica (días · riesgo alto · esfuerzo bajo-medio)

- [ ] **Cabeceras de seguridad:** `Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options`, `frame-ancestors`/`X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`. Eliminar `Server` y `X-Powered-By`.
- [ ] **Cookies:** `HttpOnly`, `Secure`, `SameSite`, prefijo `__Host-` si aplica. Revisar la cookie de refresh (`/api/auth`), la del portal del paciente y la de los kioscos.
- [ ] **CORS:** orígenes explícitos; nunca `*` junto con credenciales.
- [ ] **Errores genéricos** hacia el cliente y detalle solo en logs del servidor.
- [ ] **Contraseñas:** hash con argon2id (o bcrypt de costo alto). Detecta hashes débiles que hayan llegado con los pacientes copiados o con usuarios viejos. Política según NIST 800-63B (longitud mínima, revisión contra contraseñas filtradas).
- [ ] **Rate limiting básico** en login, recuperación de contraseña y formularios públicos.
- [ ] **Dependencias:** `npm audit`, versión de Node y de Next.js con soporte vigente, lockfiles versionados, paquetes abandonados.
- [ ] **Carpeta de subidas:** sin ejecución de scripts (`.aspx`, `.js`, `.asp`), fuera de la raíz pública cuando se pueda.
- [ ] **Correo del dominio:** registros **SPF, DKIM y DMARC** de `ecomedicc.do` para que nadie pueda enviar correos falsos en tu nombre; registro **CAA** en DNS.
- [ ] **GitHub:** 2FA obligatorio, protección de la rama `main` (revisión obligatoria), tokens de acceso con permisos mínimos, `.gitignore` correcto.
- [ ] **FTP → SFTP/FTPS** (el FTP simple envía usuario y clave sin cifrar). Credenciales de despliegue en GitHub Secrets.
- [ ] **Archivo `security.txt`** con un contacto para reportar vulnerabilidades.
- [ ] **Versión desplegada:** confirmar que el código en el servidor es el de `main` (el FTP sube y `reinicio.txt` recicla; el `.env` solo se lee al reciclar).

---

## NIVEL 2 — Identidad y control de acceso (1–3 semanas · riesgo crítico)

Aquí está la mayor parte de las brechas reales en un CRM.

### 2A. Autenticación y normalización de identidad
- [ ] **Normalización del usuario** en UN solo lugar (`trim`, minúsculas, NFKC, solo ASCII, rechazo de invisibles y homoglifos) y usada en registro, login, reset, MFA, rate limit y logs. Índice `UNIQUE` sobre `username_normalizado`. Detectar colisiones en los usuarios existentes.
- [ ] **Login sin enumeración:** mismo mensaje, mismo código HTTP y tiempo parecido exista o no el usuario.
- [ ] **Bloqueo progresivo** por usuario normalizado y por IP.
- [ ] **Recuperación de contraseña:** token de un solo uso, hasheado en BD, expiración corta, invalidado al usarlo; el reset NO debe saltarse el MFA.

### 2B. MFA
- [ ] TOTP o WebAuthn (SMS solo como último recurso). Secreto cifrado en reposo. Código no reutilizable. Intentos limitados. Códigos de recuperación hasheados y de un solo uso.
- [ ] **Estado "MFA completado" validado en el servidor** (claim `amr`/`mfa_at` firmado), nunca enviado por el cliente. Verifica que no se pueda saltar el segundo paso llamando directo a la API.
- [ ] **Obligatorio** para administradores y personal con acceso a datos clínicos; *step-up* (reautenticación reciente) para acciones sensibles: cambiar permisos, exportar, borrar, usar firma del médico.
- [ ] Proceso de reinicio de MFA ante pérdida del dispositivo, sin crear puerta trasera.

### 2C. Sesiones y tokens
- [ ] JWT: algoritmo fijo (rechazar `none`), verificación de firma, secreto robusto y rotable, access token corto (≤15 min), refresh con rotación y detección de reutilización, logout y revocación reales, cierre por inactividad.
- [ ] Almacenamiento: cookies `HttpOnly` mejor que `localStorage`; protección CSRF si hay cookies.
- [ ] Un token de alcance limitado (`mfa_pendiente`) **no** debe servir en ningún otro endpoint.

### 2D. Autorización y objetos (BOLA/IDOR) — **bloque obligatorio**
- [ ] **Inventario de identificadores:** todas las rutas del frontend y endpoints de la API que reciban un ID (por URL, query o body): pacientes, certificados, recetas, órdenes, documentos, estudios/PACS, citas, archivos, ZIP, PDF, enlaces compartidos. Para cada una: tipo de ID (autoincrement, UUID, código correlativo) y dónde aparece (URL, API, PDF, QR, correo/WhatsApp).
- [ ] **Esquema de BD:** tipo de llave primaria de cada tabla (`serial`/`identity` vs `uuid`).
- [ ] **Matriz de endpoints:** endpoint × método × autenticación × permiso exigido × filtro por objeto. Marca los que solo hacen `WHERE id = $1`.
- [ ] **Verificar los 4 tipos de acceso:** lectura, modificación, eliminación y descarga (PDF, ZIP, imágenes, exportaciones). Revisa también listados, búsquedas y autocompletar de pacientes.
- [ ] **Endpoints relacionados:** crear un registro enviando el ID de un paciente, sede o médico ajeno.
- [ ] **Mass assignment:** ¿se puede cambiar dueño, rol, sede o paciente enviando esos campos en el body?
- [ ] **Respuestas uniformes:** 404 tanto si no existe como si no hay permiso (no confirmar existencia).
- [ ] **Códigos correlativos** (`CERT-2026-000066`, facturas): pueden identificar el documento pero **no** deben servir como llave de acceso.
- [ ] **Pruebas dinámicas (staging):** 3 usuarios de prueba con roles/sedes distintos; el usuario A solicita registros del usuario B en cada endpoint. Entrega la matriz resultado esperado vs. real.
- [ ] **Roles y permisos (RBAC):** modelo de roles, mínimo privilegio, separación de funciones, revisión de permisos por módulo, y qué pasa cuando un usuario cambia de rol o sale de la empresa.
- [ ] **Recomendaciones a proponer (sin aplicar):** capa central de acceso a datos que reciba el contexto del usuario; columna `public_id` (UUID v4 con `gen_random_uuid()`) con índice UNIQUE expuesta en URLs y API, manteniendo el `bigint` como llave interna (UUID v7 filtra la fecha de creación); plan de migración sin romper enlaces ya enviados; evaluar Row Level Security.

---

## NIVEL 3 — Seguridad de la aplicación y de los datos (semanas · riesgo alto)

### 3A. Entradas, salidas y API
- [ ] Validación de esquemas en servidor (Zod) en **todos** los endpoints: tipos, longitudes, formatos.
- [ ] **Inyección SQL:** consultas parametrizadas, `raw queries`, concatenaciones. Todo pasa por `sel`/`uno`/`ej` de `lib/pg.ts`: buscar consultas armadas con texto.
- [ ] **XSS** almacenado y reflejado; `dangerouslySetInnerHTML`; contenido de Quill y plantillas; HTML que entra a los PDF (pdf-lib, plantillas, impresos) y a los correos.
- [ ] **CSRF:** la cookie de refresh y los formularios públicos (reserva, portal) no deben permitir acciones desde otro sitio; `SameSite` y comprobación de origen.
- [ ] **Inyección de fórmulas en Excel/CSV** en exportaciones (celdas que empiezan con `=`, `+`, `-`, `@`).
- [ ] **Inyección de cabeceras en correos** (nodemailer y los proveedores SMTP) y saltos de línea en campos de asunto o destinatario.
- [ ] SSRF, redirecciones abiertas, *path traversal*, inyección de comandos, deserialización insegura.
- [ ] Límites de tamaño del body, paginación obligatoria, tiempo máximo de consulta.
- [ ] **Frontend:** variables `VITE_*` con secretos, datos clínicos en `localStorage`, en URLs, en la consola o en herramientas de analítica; CSP compatible; SRI en recursos externos; las rutas protegidas en React **no** son un control de seguridad.

### 3B. Subida de archivos
- [ ] Validar tipo real (magic bytes), tamaño y nombre; almacenar fuera de la raíz pública; servir mediante URL firmada con expiración o endpoint con control de acceso.
- [ ] **Eliminar metadatos EXIF/GPS** de imágenes subidas y de documentos generados.
- [ ] Antivirus o análisis de archivos si se aceptan PDFs o ZIP de terceros.
- [ ] Limpieza de temporales de PDF/ZIP.

### 3D. URLs externas, endpoints públicos e integraciones (nuevo, 1-ene-2027)
- [ ] **Inventario de todo lo que responde sin sesión:** `apps/api/src/app/api/publico/*` (cita, mi-cita, portal, certificado, medico-legal, pacs, factura, reporte-salud, evaluacion, og, logo, pagina…), `/api/tv`, `/api/kiosco-ponche`, `/api/ponche-tableta`, `/api/health`, `/api/cron/*`, el puente PACS. Para cada una: qué devuelve, con qué token, límite de intentos y bitácora.
- [ ] **CORS por ruta:** solo la reserva acepta otros orígenes (`WEB_RESERVA_ORIGENES`); el resto, el mismo origen.
- [ ] **Salidas del servidor (SSRF):** todo lo que Ecognia llama hacia afuera (DGII, padrón de RNC, Brevo/Mailjet, Twilio, Meta, IA, Google/Microsoft, Turnstile, push, visor PACS). Lista cerrada de destinos; nunca una URL que escriba el usuario (logo por URL, webhooks, puente).
- [ ] **Webhooks entrantes** (WhatsApp, e-CF de la DGII, proveedores de correo si se activan): firma verificada, reintentos idempotentes.
- [ ] **Redirecciones y enlaces:** login con Google/Microsoft (`redirect_uri` fijo), «volver a» tras el login, enlaces de los correos; sin redirección abierta.
- [ ] **Scripts de terceros en el navegador:** Turnstile y lo que cargue el portal o la reserva; CSP sin `unsafe-inline`, SRI donde se pueda.
- [ ] **Enlaces que salen en correos, QR y PDF:** token aleatorio, expiración, sin ID secuencial ni datos clínicos en la URL.

### 3C. Datos y base de datos
- [ ] Usuario de BD de la aplicación con **mínimo privilegio** (sin superusuario, sin DDL en runtime), no accesible desde internet, conexión con TLS.
- [ ] **Cifrado:** en tránsito (HTTPS) y en reposo; evaluar cifrado por columna para cédula, pasaporte y diagnósticos.
- [ ] **Minimización:** qué campos devuelven listados y exportaciones; enmascaramiento de datos sensibles.
- [ ] **Retención y borrado:** soft-delete vs. eliminación definitiva (papelera con purga real), datos huérfanos, mensajes enviados por correo/WhatsApp, política de cuánto se conserva cada dato.
- [ ] **Logs sin datos clínicos** ni contraseñas ni tokens.
- [ ] **Datos del corte:** lo que sobrevivió al vaciado (pacientes, médicos, plantillas, usuarios) y la bitácora vieja borrada; confirmar que no quedan tablas temporales ni copias en la base.

---

## NIVEL 4 — Seguridad específica por módulo (semanas · riesgo alto)

### 4A. Agenda y formulario público de citas
- [ ] Captcha (Cloudflare Turnstile o similar), honeypot y rate limit por IP.
- [ ] El formulario no debe revelar si un paciente existe (por cédula o correo) ni la disponibilidad interna de médicos más allá de lo necesario.
- [ ] Confirmación y cancelación de citas mediante **token aleatorio** con expiración, no por ID.
- [ ] Validación estricta del servidor (la validación relajada del cliente no cuenta).
- [ ] `WEB_RESERVA_ORIGENES` solo con los dominios de la web; `GET /api/publico/cita/horas` sin datos de pacientes; la imagen adjunta (orden médica) con tipo, tamaño y guardado privado.

### 4B. Notificaciones (correo y WhatsApp)
- [ ] Credenciales SMTP y de WhatsApp en secretos; plantillas **sin datos clínicos** innecesarios.
- [ ] Verificación de firma de los *webhooks* entrantes de WhatsApp.
- [ ] Enlaces enviados con token aleatorio y expiración; opt-out; límite de envíos por destinatario.
- [ ] Cron protegido (token, red interna o bloqueo por IP) y idempotente: dos llamadores (cron-job.org y GitHub) no deben mandar doble el mismo recordatorio.
- [ ] Proveedores de correo: claves guardadas cifradas, nunca devueltas a la pantalla; cambio automático sin filtrar el contenido; SPF único, DKIM de cada proveedor y DMARC `p=reject` vigentes.
- [ ] Avisos al celular (push y WhatsApp): sin paciente, estudio ni motivo; suscripciones push solo a servicios conocidos (SSRF).

### 4C. Documentos médicos, certificados y firmas
- [ ] Control de **quién puede usar firma y sello de cada médico** (la configuración "Firma/Sello en el PDF" y el uso de la firma deben requerir permiso y quedar auditados).
- [ ] **Verificación por QR:** token aleatorio de alta entropía, expiración, datos mínimos devueltos, registro de cada consulta; nunca el ID secuencial.
- [ ] Integridad del documento: versionado, no poder modificar un certificado emitido sin dejar rastro, sello de tiempo.
- [ ] Descargas masivas (ZIP): permiso específico, límite y auditoría.

### 4D. PACS e imágenes médicas
- [ ] Acceso a estudios por permiso y por objeto, nunca por URL adivinable; miniaturas y visores incluidos.
- [ ] Almacenamiento de imágenes fuera de la raíz pública; URLs firmadas con expiración.
- [ ] Enlaces compartidos con pacientes o médicos externos: token, expiración y revocación.
- [ ] **Puente PACS de la clínica:** código de vinculación de un solo uso, clave del puente guardada como hash, qué expone Orthanc en la red local, actualizaciones del equipo.
- [ ] **Visor en la nube** (Orthanc + OHIF detrás de Caddy/Cloudflare): sin acceso directo a Orthanc, tokens cortos desde Ecognia, subdominio con HSTS.

### 4E. Asistente de IA y agentes
- [ ] **Proxy de la API de IA:** autenticación obligatoria, rate limit, límite de costo por usuario/día, la API key nunca llega al navegador.
- [ ] **Anonimizar antes de enviar:** nombre, cédula, teléfono y demás identificadores; registrar qué se envía.
- [ ] **Prompt injection:** el texto de pacientes, documentos o informes puede contener instrucciones maliciosas; el modelo no debe poder disparar acciones por eso.
- [ ] **Agentes con mínimo privilegio:** permisos de herramientas acotados, sin acceso de escritura a datos críticos sin **confirmación humana**, sin acceso a secretos, con registro de cada acción.
- [ ] Política de retención de datos del proveedor de IA y base legal para enviar datos de salud. Gemini gratis puede usar los datos para entrenar: no usarlo con datos clínicos.
- [ ] Claves de IA guardadas en Configuración: cifradas en la base, solo superadmin, nunca en la respuesta de la API; tope diario y de costo por uso (PACS, evaluaciones, Gasto Express, Eco).

### 4F. Módulos financieros (contabilidad, ventas, CxC, CxP) — antes de construirlos
- [ ] **Integridad contable:** asientos inmutables (se corrige con contra-asiento, no editando), cierres de periodo, trazabilidad de cada cambio.
- [ ] **Separación de funciones:** quien registra no aprueba; aprobaciones por monto; permisos distintos para crear, aprobar, pagar y conciliar.
- [ ] **Antifraude:** alerta ante cambios de datos bancarios de proveedores, pagos duplicados, anulaciones frecuentes.
- [ ] **Numeración fiscal** consecutiva y sin huecos (comprobantes NCF/e-CF según DGII): validar los requisitos exactos con tu contador.
- [ ] Exportaciones financieras con permiso y auditoría; conciliaciones bancarias con acceso restringido.
- [ ] Las mismas reglas de IDOR y *step-up* del Nivel 2 aplican desde el primer endpoint.

### 4F-bis. Kioscos, TV y validación pública
- [ ] TV de turnos, kiosco y tableta de ponche: qué muestran sin sesión, cómo se vinculan y cómo se revoca un equipo perdido.
- [ ] Páginas de validación por QR: solo lo mínimo (sin diagnóstico), límite de consultas y bitácora.

### 4G. Usuarios, configuración y perfil
- [ ] Solo administradores acceden a configuración global; cambios de rol o de permisos con *step-up* y auditoría.
- [ ] Cambio de correo o teléfono del usuario con verificación y notificación al valor anterior.

---

## NIVEL 5 — Infraestructura, despliegue y cadena de suministro (semanas · riesgo medio-alto)

- [ ] **IIS / SmarterASP:** `web.config` con *request filtering*, métodos HTTP no usados bloqueados, páginas de error personalizadas, TLS 1.2+ únicamente, permisos de carpetas mínimos.
- [ ] **Proxy/WAF delante:** Cloudflare ya tiene los DNS pero en «Solo DNS». Evaluar encender el proxy (modo Full strict, `PROXIES_CONFIANZA` con los rangos de Cloudflare para que `lib/ip.ts` vea la IP real), reglas contra bots y fuerza bruta.
- [ ] **Página `app_offline.htm`:** todo en línea, sin datos; que no quede olvidada en el servidor.
- [ ] **Entornos separados:** desarrollo, staging y producción; datos reales solo en producción; datos anonimizados en staging.
- [ ] **GitHub Actions:** permisos mínimos del `GITHUB_TOKEN`, acciones fijadas por versión o SHA, secretos solo en GitHub Secrets, protección de ramas y revisión obligatoria.
- [ ] **Escaneo automático en CI:** secretos (gitleaks), SAST (CodeQL o similar), `npm audit`, Dependabot o Renovate.
- [ ] **Cadena de suministro:** revisar paquetes nuevos, *lockfiles*, evitar scripts de instalación sospechosos, SBOM.
- [ ] **Despliegue por artefactos** verificados y con *rollback* probado.
- [ ] **Gestión de secretos:** gestor de secretos o, como mínimo, variables de entorno fuera del repo, con rotación periódica (JWT, SMTP, API keys).
- [ ] **DNS:** acceso restringido al registrador (midominio.do) y a Cloudflare, registros SPF/DKIM/DMARC/CAA, evaluar DNSSEC (pedirlo a NIC.DO).

---

## NIVEL 6 — Detección, respuesta y continuidad (semanas · riesgo alto cuando algo falla)

- [ ] **Auditoría de accesos a pacientes:** quién, qué, cuándo y desde dónde vio, editó, descargó o exportó; también cambios de permisos, logins, fallos y bloqueos.
- [ ] **Logs protegidos** contra alteración, con retención definida y sin datos sensibles.
- [ ] **Alertas:** fuerza bruta, accesos fuera de horario, picos de exportación o descargas, **recorridos secuenciales de IDs**, errores 5xx, nuevos dispositivos de administradores.
- [ ] **Monitoreo de disponibilidad** y de vencimiento de certificados.
- [ ] **Backups cifrados** y fuera del servidor principal, con **prueba de restauración documentada**; definir RPO (cuánto dato puedes perder) y RTO (cuánto puedes estar caído).
- [ ] **Plan de respuesta a incidentes:** qué se hace ante fuga de credenciales, acceso indebido a datos de pacientes o ransomware; quién decide, a quién se notifica, cómo se rotan secretos y cómo se comunica a los afectados.
- [ ] **Simulacro** anual de restauración y de incidente.
- [ ] **Cumplimiento (Ley 172-13 de República Dominicana):** consentimiento, finalidad, derechos de acceso/rectificación/supresión, medidas de seguridad, transferencias a terceros (proveedores de IA, correo, WhatsApp). Marca lo que requiera validación de un abogado; no emitas conclusiones legales definitivas.

---

## NIVEL 7 — Avanzado y a futuro (meses · madurez alta)

- [ ] **Row Level Security** de PostgreSQL para que la base de datos misma imponga el aislamiento.
- [ ] **Multi-tenant (si se vende a otros centros):** `tenant_id` en todas las tablas y consultas, pruebas de acceso cruzado entre inquilinos, límites de uso por inquilino, claves de cifrado por inquilino, procedimiento de baja y exportación de datos de un cliente.
- [ ] **Cifrado de campos con gestión de claves (KMS)** y rotación de claves.
- [ ] **Passkeys / WebAuthn** como método principal para administradores y personal clínico.
- [ ] **Acceso administrativo restringido:** lista de IP permitidas o VPN para el panel de administración, dispositivos de confianza.
- [ ] **SSO** para clientes que lo pidan.
- [ ] **Registros de auditoría inmutables** (cadena de hashes o almacenamiento de solo escritura).
- [ ] **Detección de anomalías:** patrones de acceso inusuales por usuario, registros trampa (*honeytokens*) que disparan alerta si alguien los consulta.
- [ ] **Modelado de amenazas (STRIDE)** por módulo, con revisión en cada nueva funcionalidad.
- [ ] **Pruebas de penetración externas** (anuales y tras cambios grandes) y política de divulgación responsable.
- [ ] **Verificación ASVS nivel 2** completa y, para módulos críticos, nivel 3.
- [ ] **Certificaciones o marcos de referencia** (ISO 27001, o HIPAA como guía) si el negocio crece o se comercializa.
- [ ] **Contratos con proveedores** (acuerdos de tratamiento de datos con el hosting, SMTP, WhatsApp y el proveedor de IA).

---

## NIVEL 8 — Informe final y plan de remediación

Entrega:

1. **Resumen ejecutivo** (máximo una página) con el riesgo global y los 5 riesgos principales.
2. **Tabla consolidada** de todos los hallazgos ordenada por severidad y por nivel.
3. **Plan de remediación en 4 olas:**
   - **Ola 1 (días):** Niveles 0 y 1 completos.
   - **Ola 2 (semanas 1–3):** Nivel 2 (identidad, MFA, autorización por objeto, `public_id`).
   - **Ola 3 (meses 1–2):** Niveles 3, 4 y 5.
   - **Ola 4 (continuo):** Niveles 6 y 7.
4. **Tablero de madurez** por nivel con el porcentaje de controles que Cumplen / Parcial / No cumplen / No verificados.
5. **Checklist ASVS nivel 2** con el estado de cada requisito.
6. **Pruebas pendientes** que requieran staging, acceso al servidor o pentest externo.
7. **Lista de decisiones** que debo tomar yo (por ejemplo, detener el sitio viejo, encender el proxy de Cloudflare, cambiar de hosting, definir roles).

---

**Empieza por el Nivel 0.** Antes de auditar, dime qué archivos, accesos o información te faltan para hacerlo con certeza (por ejemplo, el `web.config` real, la configuración de SmarterASP, los roles actuales y un esquema de la BD).

---

## Equivalencia con la versión anterior (por fases)

| Versión anterior | Ahora |
|---|---|
| Fase 0 (reconocimiento) | Contexto + Nivel 0 |
| Fase 1 (autenticación) y Fase 2 (MFA) | Nivel 2A y 2B |
| Fase 3 (sesiones/JWT) | Nivel 2C |
| Fase 4 y 4B (autorización, IDs) | Nivel 2D |
| Fase 5 (entradas y API) y Fase 6 (frontend) | Nivel 3A |
| Fase 7 (base de datos) | Nivel 3C |
| Fase 8 (archivos, PACS, IA) | Niveles 3B, 4D y 4E |
| Fase 9 (servidor) y Fase 10 (CI/CD) | Niveles 1 y 5 |
| (nuevo 1-ene-2027) URLs externas e integraciones | Nivel 3D |

**Herramientas que ya existen para correrlo:** `npm run revisar-rutas`, `tools/probar-inyeccion.mjs`, el agente `auditor-seguridad` (con `auditor-privacidad-ui` y `auditor-roles`), `docs/seguridad.md` y el plan de 15 puntos de `docs/plan-auditoria-final.md` §A.
| Fase 11 (logs) y Fase 12 (continuidad) | Nivel 6 |
| Fase 13 (cumplimiento) | Nivel 6 y Nivel 7 |
| Fase 14 (informe) | Nivel 8 |
| **Nuevo** | Niveles 4A, 4B, 4C, 4F, 4G y la mayor parte del Nivel 7 |
