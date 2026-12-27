# Anexo · Auditoría de modales, formularios, velocidad y seguridad · 27-dic-2026

Todos los hallazgos, por auditor. Informe principal: `2026-12-27-modales-velocidad-seguridad.md`. Solo local, datos ficticios.

## B · Formularios (`auditor-formularios-validacion`, FRM)

Cifras: 27 de ~128 modales con guardar usan `useErrores` (21 %); 33 de 128 preguntan al cerrar con cambios (26 %); 118 de 129 botones de guardar con `ocupado` (91 %; doble clic = 1 POST en Contactos, Inventario y Tareas); 28/82 `type=number` sin `inputMode`; 11/15 correos y 13/16 teléfonos sin `autoComplete`; 9/21 cédulas sin `inputMode`; borrador automático solo en lo clínico; 38 `<input>` crudos fuera del kit.

| ID | Sev. | Qué | Dónde | Arreglo | Talla |
|---|---|---|---|---|---|
| FRM-001 | Imp. | Pacientes: la API acepta cédula «abc-123» y teléfono «x» (solo se valida en pantalla) | `packages/shared/src/pacientes-form.ts:21-25` | `refine` con `cedulaValida` (+`confirmarCedula`) y regla de teléfono en el esquema; la web valida con él | M |
| FRM-002 | Imp. | 95 de 128 modales cierran con cambios sin preguntar (Contactos y Usuarios reproducidos con Esc) | `contactos/FormContacto.tsx:45`, `usuarios/ModalUsuario.tsx`, Compras, Médicos, ARS, Impuesto, Cobro, Cierre, Envío, PACS nuevo | `useCambios` + `antesDeCerrar` | M |
| FRM-003 | Imp. | «Guardar» deshabilitado sin decir qué falta (Compras: 5 condiciones) | `compras/ModalCompra.tsx:47`, `contactos/FormContacto.tsx:47`, `seguros/FormArs.tsx:31`, `FormImpuesto.tsx:22`, `ModalCobro.tsx:20`, `ModalCierre.tsx:35`, `pos/ModalLinea.tsx:20`, `historia/ModalCrear.tsx:77` | Botón activo (solo `ocupado`) y `useErrores().validar` con foco al primero | M |
| FRM-004 | Imp. | Contactos: reglas distintas web/API (tel «12» entra; «a@b.c» lo rechaza solo la API) | `api/modulos/maestros/contactosEscribir.ts:28-29` | `contactoSchema` Zod en shared, en ambos lados | M |
| FRM-005 | Imp. | Compras y Gasto Express aceptan RNC solo por largo | `compras/ModalCompra.tsx:29`, `gastoexpress/HojaGasto.tsx:30`, `api/.../gastoexpress/guardar.ts:25` | `documentoFiscal()` en ambos lados | M |
| FRM-006 | Imp. | Médico-legal: «Firmar y guardar» sin `ocupado`: posible doble consentimiento | `medicolegal/firma/Panel.tsx:110`, `firma/guardar.ts:23-53` | Estado `firmando` | S |
| FRM-007 | Imp. | Alta de paciente: obligatorios solo con toast | `pacientes/form/ModalNuevoPaciente.tsx:50`, `PaginaFormPaciente.tsx:63` | `useErrores` + `pacienteSchema` | S |
| FRM-008 | Imp. | Sin borrador en formularios administrativos largos | alta de paciente, ficha de empleado, compra, ítem | `useBorrador` del kit en sessionStorage por usuario | L |
| FRM-009 | Imp. | Mensajes vagos; `validarTelefono` acepta «((((((((((» | `packages/shared/src/validaciones.ts:9,41-45` | Mensajes con ejemplo; contar dígitos | S |
| FRM-010 | Imp. | Teclado del celular y autocompletado incompletos | `components/ecognia/Campos.tsx` y módulos | `Campo` pone `inputMode`/`autoComplete` según `type` | M |
| FRM-011 | Mej. | API de usuarios: «Required» en inglés y HTTP 200 | `api/app/api/usuarios/route.ts:27` | Mensaje propio, 400 | S |
| FRM-012 | Mej. | Inventario: negativos pasados a 0 sin avisar | `api/modulos/inventario/articulos.ts:30-32` | `min(0)` con mensaje | S |
| FRM-013 | Mej. | Usuarios: «Ya está registrado o no es válido» junta dos causas | `usuarios/ModalUsuario.tsx` | Separar | S |
| FRM-014 | Mej. | 38 `<input>` crudos | `medicolegal/ModalCorreo.tsx:21`, `plantillas/Formulario.tsx:44-53` | Piezas del kit | M |
| FRM-015 | Mej. | Errores de validación con 200/400/422 según el módulo | pacientes, usuarios, médicos | 400/422 con `campo` | M |
| FRM-016 | Mej. | Comentario que remite al CRM PHP | `packages/shared/src/validaciones.ts:1-5` | Reescribir | S |

## A · Accesibilidad de modales y formularios (`auditor-accesibilidad`, ACC)

Cifras: axe 0 violaciones en 15 modales × 3 modos; `role=dialog` 15/15; `aria-labelledby` 15/15; `aria-modal` 0/15; `aria-describedby` 0/15; foco atrapado 15/15 y devuelto 15/15; toasts con `aria-live` y errores con `role=alert`; zoom 200 % sin cortes; botones ≥48 px salvo uno.

| ID | Sev. | Qué | Dónde | Arreglo | Talla |
|---|---|---|---|---|---|
| ACC-001 | Imp. | Confirmación y subtítulos no se anuncian (sin `aria-describedby`) | `kit/Modal.tsx:126,174`, `kit/Panel.tsx:57`, `kit/confirmar/Confirmacion.tsx:118` | `D.Description` | S |
| ACC-002 | Imp. | Foco inicial de la confirmación en el contenedor; `autoFocus` de React ignorado (se pierde `focusCancel`) | `kit/Modal.tsx:131-136`, `Confirmacion.tsx:96,106,136` | `data-autofocus` o respetar `activeElement` | S |
| ACC-003 | Mej. | `aria-modal` ausente | `kit/Modal.tsx:125`, `kit/Panel.tsx:56` | `aria-modal="true"` | S |
| ACC-004 | Imp. | Guardar deshabilitado: el teclado no lo alcanza (= FRM-003) | Contactos, Compras | Ver FRM-003 | M |
| ACC-005 | Imp. | `/pacientes/nuevo`: error solo en toast (= FRM-007) | `PaginaFormPaciente.tsx:64` | Ver FRM-007 | S |
| ACC-006 | Imp. | Chips de categoría de Tareas sin foco visible ni flechas | `tareas/ModalTarea.tsx:24,98-99` | `Alternar`/ToggleGroup del kit | S |
| ACC-007 | Mej. | Nombre del diálogo «Nuevo documento» incluye los pasos | `medicolegal/Asistente.tsx:67-68` | Sacar el `<ol>` del título | S |
| ACC-008 | Mej. | Botón de 40 px en Nueva cita táctil | `agenda/cita/Paciente.tsx:199` | `pointer-coarse:min-h-12` | S |
| ACC-009 | Imp. | Visor de /validar: diálogo a mano sin foco atrapado; imagen sin alt | `pacs/validar/Imagenes.tsx:42-48` | `Modal` del kit | M |
| ACC-010 | Mej. | Principal `type=button` en 13/15 modales: Enter no envía | pies de modales; `kit/Modal.tsx:93-97` | `onSubmit` + `type=submit` | S |

## C7/C2 · Latencia y guardado optimista (`auditor-latencia`, LAT)

Sin carga todo responde en 5–80 ms en el servidor. Con carga: Agenda completa (8 peticiones), pool de 4 → p50 67 ms con 1 usuario, 533 ms con 10, 2,8 s con 50 (espera del pool 95–100 %). 3 logins simultáneos llevan una lectura de 6 ms a 606 ms (p50). JSON de la API sin comprimir (dashboard 24,3 → 4,7 KB con gzip). Assets con caché de 1 año e `immutable` y API `no-store`: bien.

| ID | Sev. | Qué | Dónde | Arreglo | Talla |
|---|---|---|---|---|---|
| LAT-001 | Crít. | bcryptjs bloquea el hilo de Node durante cada login (376 ms) | `api/lib/auth/password.ts:7-18` | bcrypt nativo, mismo costo y prefijo | S |
| LAT-002 | Crít. | Pool de 4 conexiones contra pantallas de 8 peticiones | `api/lib/env.ts:68`, `lib/pg.ts:27` | 10–20 según PgBouncer | S |
| LAT-003 | Imp. | `query_timeout` de 120 s | `api/lib/env.ts:69` | 10–15 s; largo solo en reportes | S |
| LAT-004 | Imp. | Conteos de Pacientes: 9 consultas en serie (302–438 ms con 60 000) | `api/modulos/pacientes/lista.ts:19-25` | Una consulta con `FILTER` + uniones (99 ms) | M |
| LAT-005 | Imp. | Agenda: 8 peticiones + 2 encadenadas | `modulos/agenda`, `api/agenda/[accion]` | Endpoint de pantalla o tareas en paralelo | M |
| LAT-006 | Imp. | JSON sin comprimir | `apps/api/server.js`, `apps/api/web.config` | `urlCompression` dinámica | S |
| LAT-007 | Imp. | El telón se espera antes de iniciar sesión (1,7–2,4 s sin peticiones) | `login/PaginaLogin.tsx:102-107`, `PaginaEmpresa.tsx:44`, `lib/telon.ts` | Precargar mientras corre la animación, sin acortarla | S |
| LAT-008 | Mej. | Inicio sin precarga de datos (+224–254 ms) | `modulos/registro.ts:29` | `datos: conApi` | S |
| LAT-009 | Mej. | Un GET de Inventario escribe (`sembrar_lotes`) | `api/modulos/inventario/leer.ts:11` | Solo en migración o tarea | S |
| LAT-010 | Mej. | Pestañas de Inventario: 6 conteos en serie | `inventario/leer.ts:73-78` | `count(*) FILTER` | S |
| LAT-011 | Mej. | Médicos consultados 3 veces por pantalla de Historia | `api/modulos/historia/comun.ts:23` | Caché 60 s | S |
| LAT-012 | Mej. | Búsqueda por expediente sin índice | `api/modulos/pacientes/buscar.ts:24` | Índice trigram (migración) | S |
| LAT-013 | Mej. | Página de 10 pacientes agrupa todas las historias | `pacientes/filtros.ts:15` | `LATERAL ... LIMIT 1` | M |
| LAT-014 | Mej. | Server-Timing solo en el dashboard | `api/lib/auth/guard.ts` | En `conAuth` para todo | M |
| LAT-015 | Mej. | Sesión: 3 consultas en serie al caducar la caché | `api/lib/auth/estado.ts:166-186` | Una consulta, una en vuelo | S |
| LAT-016 | Mej. | Pool reconecta cada 10 s de inactividad | `api/lib/pg.ts:27-32` | 30–60 s | S |
| LAT-017 | Mej. | Caja y Contabilidad encadenan peticiones (+63 y +182 ms) | `ventas/caja`, `contabilidad` | En paralelo | S |
| LAT-018 | Imp. | Ningún guardado es optimista; cada guardado vuelve a pedir toda la pantalla | `agenda/api.ts:32-36`, `agenda/acciones.ts`, `tareas/*` | Optimista solo en lo reversible (mover cita, completar tarea, llegó); nunca cobros, e-CF ni lo clínico | M |
| LAT-019 | Mej. | La precarga baja 563 pantallas sin filtrar por permisos | `modulos/cargarPantalla.ts:43-60` | Solo las del menú del usuario | S |

## S1 · Llave de caché y lo que se ve con F12 (`auditor-seguridad`, SEG-C)

Ecognia no usa Nginx: IIS + iisnode en SmarterASP; el visor PACS planea Caddy detrás de Cloudflare. No hay llaves de caché armadas sin separador (API con `:`, `|`, `JSON.stringify` o sha256; web con `/`). Sin hallazgo: cabeceras `Host`/`X-Forwarded-*`/`X-Original-URL` no se reflejan; variantes de ruta sin redirección abierta; Next 15.5.29 no afectado por CVE-2025-29927; sin source maps ni secretos en el bundle; token de acceso solo en memoria y refresh `HttpOnly; SameSite=strict`; secretos de Configuración devueltos vacíos; IDOR con usuario médico da 403; errores genéricos; SW del POS no guarda `/api/`.

| ID | Sev. | Qué | Dónde | Arreglo | Talla |
|---|---|---|---|---|---|
| SEG-C-001 | Imp. | `/assets/` o `/marca/` inexistente devuelve index.html con caché pública de 1 año: un CDN lo guarda como JS (DoS por caché envenenada) | `apps/api/next.config.ts:69-76,90` | Excluir del fallback (404 `no-store`); subir index.html al final | S |
| SEG-C-002 | Imp. | Sin `Cache-Control` por defecto en `/api`: login, refresh, 2fa (con token), `auth/me`, marco, historial | `apps/api/src/middleware.ts` | `no-store, private` por defecto en el middleware | S |
| SEG-C-003 | Crít.* | Visor PACS: búsquedas de series/instancias podrían pasar sin clave (*no probado: no hay Orthanc local) | `tools/pacs-nube/orthanc.json:58-62`, `Caddyfile` | Solo `/dicom-web/studies/{UID}/…`; probar antes de abrir el túnel | S |
| SEG-C-004 | Imp. | Caddy arma `Forwarded` pegando `Host` y `X-Forwarded-Proto` del cliente (el patrón que describió Carlos); DICOMweb sin `Cache-Control`; clave también por `?token=` | `tools/pacs-nube/Caddyfile`, `orthanc.json` | Valores fijos; `private, no-store`; Bypass cache en CF; quitar token de la URL | S |
| SEG-C-005 | Mej. | IP sacada de `X-Forwarded-For`; con Cloudflare delante los límites del login serían por IP de CF; health da detalle sin IP | `api/lib/http.ts:41-44`, `api/health/route.ts:13` | `IP_CONFIABLE` + `CF-Connecting-IP` | S |
| SEG-C-006 | Mej. | Cachés de Eco revisan el permiso solo al calcular | `api/modulos/eco/tarjetas-finanzas.ts:14`, `eco/tarjetas.ts:49,102` | Permiso antes de `enCache` | S |
| SEG-C-007 | Mej. | `Vary: Origin` solo con origen permitido | `api/src/middleware.ts:31-37` | Siempre | S |
| SEG-C-008 | Mej. | IIS no quita `Server`/`X-Powered-By` ni apaga su caché | `tools/iisnode-web.config`, `apps/api/web.config` | `removeServerHeader`, `<caching enabled="false">` | S |
| SEG-C-009 | Mej. | `/api/marco` da contadores de todos los módulos a cualquier sesión | `api/modulos/marco/contadores.ts` | Filtrar por permisos | S |
| SEG-C-010 | Mej. | Lista de pacientes manda cédula completa, contacto, sangre y alertas | `GET /api/pacientes` | Solo columnas visibles; cédula enmascarada | M |
| SEG-C-011 | Mej. | Fotos/firmas 1 h en caché del navegador; firmas visibles para cualquier sesión | `api/lib/imagenes.ts:13-16,45` | `no-store`; permiso para firmas | S |
| SEG-C-012 | Mej. | `COOKIE_SECURE` falso por defecto | `api/lib/env.ts:85-88` | `Secure` por defecto en producción | S |
| SEG-C-013 | Mej. | CSP amplia (`www.google.com` entero, `img-src https:`) | `apps/api/next.config.ts:38,41` | Acotar; COOP | S |
| SEG-C-014 | Mej. | Ids fuera de rango → 500 y aviso por correo | `pacientes/[id]`, `bitacora_detalle`, `lib/http.ts:32` | `Number.isSafeInteger`; tope a avisos | S |
| SEG-C-015 | Mej. | Llave de tableta en localStorage; llave del POS offline en la misma IndexedDB | `ponchar/kiosco/api.ts:26-32`, `pos/offline/db.ts:28-36` | Cookie `HttpOnly` con path | M |

## A · Modales, hojas y avisos (`auditor-componentes`, CMP)

Inventario: 220 usos de `Modal` del kit en 200 archivos (40 módulos), 27 de `Panel`, 4 archivos con shadcn directo, 4 ventanas a mano (`Atajos`, `VistaPrevia`, visor de `/validar`, `Kiosco`, este último correcto por diseño). 146 modales con campos; solo 36 con `antesDeCerrar`.

Prueba en vivo (16 modales, 390/768/1366 px): foco atrapado 16/16 del kit (0/1 a mano); Esc cierra 16/16; foco devuelto 14/14; modal sobre modal 5/5 con Esc solo arriba y fondo fijo; hoja desde abajo con pie visible a 390×500 5/5; avisos fuera de la X y del pie en 3/3 tamaños, `aria-live`, 4,2 s (7 s el error). **Cerrar con lo escrito: solo 5 de 12 preguntan** (Contacto, ARS, Compra, Empresa, Usuario y Editar médico lo pierden, también tocando fuera en el celular).

| ID | Sev. | Qué | Dónde | Arreglo | Talla |
|---|---|---|---|---|---|
| CMP-001 | Imp. | El `Modal` del kit cierra y pierde lo escrito si el módulo no pasa `antesDeCerrar` (110 de 146) | `kit/Modal.tsx:83-87` | El kit detecta cambios en el cuerpo y pregunta solo; `sinAvisoCambios` para buscadores; regla en `auditar-kit` | M |
| CMP-002 | Imp. | Formularios largos y clínicos sin aviso (= FRM-002) | Contacto, ARS, Compra, Empresa, Usuario, Médico, Gasto, Asiento, Medicación, Vacunas, Cobro | `useCambios` (si no se hace CMP-001) | M |
| CMP-003 | Imp. | `Panel` no tiene `antesDeCerrar`: asistente médico-legal y chat de IA se cierran sin preguntar | `kit/Panel.tsx:12-24,55-57` | Misma lógica que `Modal` | S |
| CMP-004 | Imp. | Ventana de atajos a mano: el foco se escapa (12/12 Tab) y el fondo se mueve | `marco/barra/Atajos.tsx:42-56` | `Modal` del kit | S |
| CMP-005 | Imp. | Visor de `/validar` a mano (= ACC-009) | `pacs/validar/Imagenes.tsx:21-22,42-44` | Radix Dialog a pantalla completa | M |
| CMP-006 | Mej. | Vista previa de módulos a mano | `marco/barra/VistaPrevia.tsx:79-92` | `Modal` del kit | S |
| CMP-007 | Mej. | Avisos iguales se apilan (4 clics = 4 avisos) | `kit/avisos.tsx:14-28` | `id` por tipo y texto en Sonner | S |
| CMP-008 | Mej. | Preguntas de descarte con textos distintos; Certificado solo marca cambios con `poner()` | `certificados/modal/ModalCert.tsx:87`, `agenda/cita/ModalCita.tsx:160` | Todo con `useCambios` | S |
| CMP-009 | Mej. | Dos sistemas de Esc (`capas.ts` y Radix) | `kit/capas.ts:14-22`, `agenda/Tarjeta.tsx:25` | Tarjeta como Popover de Radix | S |

## S2 · Login, telón, selector de empresa y sesión (`auditor-seguridad`, SEG-L)

Usuarios ficticios creados y luego enviados a la papelera con sesiones revocadas. Bien: mismo mensaje y tiempo para usuario inexistente y clave mala; bcrypt 12; SQL parametrizado; JWT HS256 con `iss`/`aud` (`alg:none` → 401); refresh rotado con detección de reutilización; cookie `eco_rt` HttpOnly, Strict, `Path=/api/auth`; logout revoca la familia; 2FA de un solo uso con límite; enlaces de 256 bits, hash, un uso; OIDC con state+nonce+PKCE; llaves con verificación; CORS cerrado; el telón no deja ver datos sin sesión; al salir se vacía la caché de la web y Atrás no muestra datos.

| ID | Sev. | Qué | Dónde | Arreglo | Talla |
|---|---|---|---|---|---|
| SEG-L-001 | Imp. | IP de `X-Forwarded-For` sin validar: se evade el freno por red, la bitácora guarda IP falsas; sin XFF todos serían 0.0.0.0 (freno global) | `api/lib/http.ts:41-45`, `apps/api/web.config:29` | `enableXFF="true"` + proxies de confianza | S |
| SEG-L-002 | Imp. | Login CSRF: `/api/auth/*` acepta `text/plain` desde otro sitio (probado en navegador) | `api/auth/login/route.ts:19`, `api/src/middleware.ts` | Exigir JSON y `Origin` permitido | S |
| SEG-L-003 | Imp. | Si falla el logout, la pantalla dice «cerrada» y la sesión sigue | `web/src/auth/AuthContext.tsx:62-66` | Reintentar/avisar; `sendBeacon` | S |
| SEG-L-004 | Imp. | Cualquiera bloquea cualquier cuenta (incluido superadmin); el contador no vence | `api/modulos/acceso/bloqueo.ts:15-20`, `login.ts:72-83` | Retardo o captcha; usuario+IP; ventana 24 h | M |
| SEG-L-005 | Imp. | «Recuperar» delata si el usuario existe por el tiempo (20–66 ms vs 400–900) | `api/modulos/acceso/recuperacion.ts:64-69` | Responder ya y enviar en segundo plano | S |
| SEG-L-006 | Mej. | «Solicitar acceso» dice qué usuarios existen | `acceso/solicitud.ts:59-61` | Respuesta única | S |
| SEG-L-007 | Imp. | La inactividad nunca cierra la sesión (renueva cada 14 min) | `AuthContext.tsx:56`, `auth/refresh/route.ts:40-42` | Renovar solo con actividad; aviso y cierre | M |
| SEG-L-008 | Mej. | `max_sesiones` no se aplica | `perfil/sesiones.ts:35-41`, `lib/auth/sesion.ts` | Contar familias vivas | M |
| SEG-L-009 | Mej. | Dos renovaciones a la vez cierran la sesión (varias pestañas) | `auth/refresh/route.ts:58-66`, `web/src/lib/api.ts:86-100` | `navigator.locks` + margen de gracia | M |
| SEG-L-010 | Mej. | Bitácora sin reutilización de refresh, cierre por inactividad ni cambio de empresa | `auth/refresh/route.ts`, `login/empresaSesion.ts` | `segLog` | S |
| SEG-L-011 | Imp. | Google/Microsoft se salta el 2FA en roles no admin (decisión A3) | `acceso/externo/cuenta.ts:97` | Pedir 2FA a quien lo tenga activo (decide Carlos) | S |
| SEG-L-012 | Mej. | Vincular cuenta externa por enlace GET compartible | `acceso/externo/rutas.ts:19-21` | Iniciar con POST con Bearer | M |
| SEG-L-013 | Mej. | Sin claves, el captcha se deja pasar en producción | `acceso/captcha.ts:31` | Fallar o alertar | S |
| SEG-L-014 | Mej. | `COOKIE_SECURE=false` y `APP_URL` vacío por defecto (= SEG-C-012) | `api/lib/env.ts:17,85-88` | Exigirlos en producción | S |
| SEG-L-015 | Mej. | login/refresh/me sin `no-store` (= SEG-C-002) | `apps/api/next.config.ts` | Ver SEG-C-002 | S |
| SEG-L-016 | Mej. | Quedan claves de la persona en localStorage al salir; POS offline manipulable con F12 | `AuthContext.tsx:28-31`, `pos/offline/db.ts`, `pin.ts` | Borrar al salir; PIN más largo | M |
| SEG-L-017 | Mej. | El token muestra rol y todos los permisos | `api/lib/auth/jwt.ts:10-16` | Solo `sub`, `fam` y pasos | S |
| SEG-L-018 | Mej. | Aceptar términos solo se exige en la web | `marco/legal/AvisoPrivacidad.tsx:55` | Exigirlo en `conAuth` | S |
| SEG-L-019 | Mej. | Selector de empresa solo visual; nada ata los datos a la empresa (preparar antes del multiempresa) | `auth/RequireAuth.tsx:26`, `acceso/pasos.ts:25` | Claim `emp` validado en `conAuth` | L |
| SEG-L-020 | Mej. | Revocar tarda hasta 10 s por proceso; «cambiar clave» se lee del token | `lib/auth/estado.ts:12`, `guard.ts:42-43` | Leer de la base | S |
| SEG-L-021 | Mej. | `img-src https:` y HSTS sin preload | `apps/api/next.config.ts:57-73` | Acotar | S |

## C · Velocidad real: INP, peso, celular y listas (`auditor-rendimiento`, REN)

Cifras (sin GPU y con CPU compartida: ±50 % entre corridas; vale el orden de magnitud). INP a CPU 1×: Nueva cita 392 ms, pestaña Semana 312–440, escribir en Buscar de Pacientes 288–384 por tecla, buscador global 448–720, abrir ficha 120–360; en la traza el tiempo se va en **recálculo de estilos** (276–448 ms por ventana de 1,5 s), no en React (<25 ms). Celular (Slow 4G, CPU 4×, 390 px): campos del login a 7,0 s; contenido útil en Inicio 8,2 s, Agenda 9,8, Pacientes 10,5, POS 9,6. Trozo inicial 296 KB gzip de JS y 86 KB de CSS. Precarga: 341 archivos y 6,4 MB al abrir Inicio. Listas: todas paginan en el servidor (11 filas en el DOM con 10.000 pacientes). Sin peticiones duplicadas al abrir. Fuentes: 0 B (letra del sistema). JWT de 5 KB en cada petición.

| ID | Sev. | Qué | Dónde | Arreglo | Talla |
|---|---|---|---|---|---|
| REN-301 | Imp. | INP alto por recálculo de estilos: 1,15 MB de CSS, ~14.500 reglas, 170 `:has()` | `index-*.css`, `estilos/modulos-propios.css` | Terminar `twm-*`; `:has()` amplios → `data-*` en `<html>` | L |
| REN-302 | Imp. | Red neuronal, orbe y animaciones que no paran mientras se escribe o desplaza (Pacientes a 30 fps) | `marco/corriente-neuronal.ts:73,75`, `estilos/tokens-eco.css:9`, `kit/estilos/15-piezas-accion.css:73` | Pausar al escribir/desplazar; ~20 fps; limpiar `ckRise` | M |
| REN-303 | Imp. | Celular modesto: contenido útil a 8–10,5 s; login a 7 s | `apps/web/index.html`, `marco/arranque.ts:17-25` | Arranque mínimo que lanza el refresh antes del marco; CSS crítico | L |
| REN-304 | Imp. | Diccionario de 435 íconos (21,9 KB gzip) en el arranque | `kit/Icono.tsx:2`, `kit/modernos.tsx:2` | Mapa del marco en el build; resto por grupo | M |
| REN-305 | Imp. | La precarga baja todas las pantallas en cualquier red (= LAT-019) | `modulos/cargarPantalla.ts:43-58` | Solo frecuentes y con permiso; solo en 4g; sin PDF/OCR/editores | S |
| REN-306 | Imp. | JSON sin comprimir (= LAT-006) | `tools/iisnode-server.js:52`, `apps/api/server.js:14` | gzip/br en el servidor o IIS | S |
| REN-307 | Imp. | Conteos y búsqueda de Pacientes crecen con la tabla (= LAT-004) | `pacientes/lista.ts:19-25`, `buscar.ts:16-24` | Un `count FILTER`; sin recontar al paginar; `EXISTS/UNION` | M |
| REN-308 | Mej. | Datos del módulo esperan sesión y su trozo `api` | `marco/arranque.ts:21-25`, `registro.ts` | Importar el `api` junto con la pantalla | S |
| REN-309 | Mej. | JWT de 5 KB con 142 permisos en cada petición (ver SEG-L-017) | `api/lib/auth/jwt.ts:10-12` | Token corto | M |
| REN-310 | Mej. | Buscador global filtra y precarga en cada tecla | `marco/encabezado/Buscador.tsx:68-82,101-106` | `useDeferredValue`; precarga tras pausa | S |
| REN-311 | Mej. | html2canvas ×2, jspdf + pdfmake, TipTap en «colores», zod en el arranque | `kit/documento/colores.ts`, `@ecovita/shared` | Una librería por función; subrutas | M |
| REN-312 | Mej. | Nueva cita y Semana tardan 1,2–2,6 s en verse | `modulos/agenda` | Armazón primero; precargar `ModalCita` | M |
| REN-313 | Mej. | Listas con `OFFSET` (bien hoy) | `pacientes/lista.ts:62` | Nada por ahora | S |
