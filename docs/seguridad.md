# Seguridad de Ecognia

Resultado de la auditoría de ciberseguridad (noviembre 2026) y de su fase 2 de corrección, **solo Ecognia** (el CRM PHP se
apaga al terminar la migración). El informe completo de la auditoría no está en el repositorio: describe cómo explotar
cada fallo y lo guarda Carlos.

## Corregido en `seguridad-1`

| ID | Qué pasaba | Qué se hizo | Dónde |
|---|---|---|---|
| H-03 | El access token (15 min) seguía valiendo tras cerrar sesión, quitar permisos o desactivar la cuenta | `conAuth` lee de la base, con caché de 10 s, si la cuenta está activa, si su sesión (familia de refresh) sigue viva y sus permisos y rol actuales | `lib/auth/estado.ts`, `lib/auth/guard.ts` |
| R-05 | Leer y revocar el refresh eran dos pasos: dos rotaciones a la vez podían ganar las dos | Rotación atómica en una transacción (`reclamarSesion` + nueva sesión) | `app/api/auth/refresh/route.ts`, `lib/auth/cuenta.ts` |
| H-04 | Sin cabeceras de seguridad (clickjacking, sin CSP ni HSTS) | CSP sin JavaScript en línea, HSTS, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`. Los documentos que se abren aparte (PDF, recibos, cierres) conectan sus botones con `lib/ventanaDoc.ts` (`data-accion="imprimir|cerrar"`) | `apps/api/next.config.ts`, `apps/web/src/lib/ventanaDoc.ts` |
| R-01 | La validación pública del QR mostraba la ruta de la firma y del sello del médico | Firma y sellos viajan incrustados (data URI), como hacía el PHP | `modulos/docmed/archivo.ts` (`comoDataUri`), `docmed/pdf.ts`, `certificados/validar.ts` |
| H-05 | El CSV de pacientes, el CSV de certificados, la exportación y el ZIP de médico-legales no quedaban en la bitácora | `registrarLog` con el número de filas y los filtros | rutas de exportación |
| H-08 | `/api/health` decía qué variables faltaban y los archivos `.env` de la carpeta | Ese detalle solo desde el propio servidor o con `X-Cron-Key` | `app/api/health/route.ts` |
| H-09 | Cookie del refresh con `SameSite=None` en producción | `COOKIE_SAMESITE` (por defecto `strict`); `none` solo si la web y la API llegan a estar en dominios distintos | `lib/env.ts`, `lib/auth/sesion.ts` |
| H-10 | Intentos de 2FA, validaciones públicas y reservas web contados en la memoria del proceso | `seguridad.limites` y `seguridad.tokens_gastados` (migración **018**); sin la tabla, sigue en memoria | `lib/limites.ts` |
| R-03 | El HTML de médico-legales copiado del CRM se mostraba sin pasar por el saneador de Ecognia | Se sanea también al mostrar; lo guardado y su huella no cambian | `medicolegal/firma.ts`, `pdf.ts`, `plantillas.ts` |
| R-04 | Los errores de PostgreSQL se escribían enteros en el registro del servidor (con valores de columnas) | `resumenError`: código, tabla, columna, restricción y pila, sin valores | `lib/http.ts` |
| H-11 | Sin tope de tamaño de las peticiones | 15 MB en el proxy de Next (413) | `src/proxy.ts` |
| H-06 | `sanitize-html` 2.13 y `nodemailer` 6 con avisos | `sanitize-html` 2.18.2 y `nodemailer` 10.6 (probado: el correo con PDF adjunto se arma igual) | `apps/api/package.json` |

## Cambios de la CSP y de los permisos del navegador
- **pacientes-5 (lectura local de cédula y pasaporte):** `script-src` lleva `'wasm-unsafe-eval'`, que solo permite compilar
  WebAssembly (no habilita `eval` de JavaScript): lo necesitan Tesseract (OCR) y ZXing (código de barras). Los motores se
  sirven desde el propio sitio (`/ocr/` y el bundle), sin CDN. `Permissions-Policy` pasa de `camera=()` a `camera=(self)`
  para tomar la foto del documento con el celular; el micrófono sigue bloqueado. La imagen del documento **no sale del
  navegador** (no se sube ni se guarda) y nada se registra hasta que la persona pulsa «Registrar paciente».

## Avisos de dependencias que quedan (y por qué)
- `zod` 3: el aviso es por agotamiento de memoria con colecciones enormes. Pasar a zod 4 es un cambio mayor (rama aparte). Mientras tanto queda mitigado por el tope de 15 MB.
- `quill` 2.0.3: es la última versión. El aviso es de su exportación HTML. El HTML del editor se sanea en el servidor antes de guardarlo y al mostrarlo.
- `next`/`postcss`: `postcss` solo se usa al compilar.
- `fflate`: el aviso es al **descomprimir**; Ecognia solo comprime (ZIP).
- `sweetalert2`: el aviso no aplica (solo afecta a ciertos dominios).

## Prevención (en cada PR)
- `npm run revisar-rutas` (`tools/revisar-rutas.mjs`): toda ruta de `app/api` usa `conAuth`/`rutaPerfil`/`rutaAdmin`/`soloSuperadmin` o está en la lista de públicas. Si no, el PR queda en rojo.
- `npm audit --omit=dev --audit-level=high` en el CI, de forma informativa.
- Acciones de GitHub fijadas por SHA.

## Al desplegar
1. La migración **018** se aplica sola al arrancar la API (como las anteriores). Si fallara, los límites siguen funcionando en memoria.
2. `.env.production`: `COOKIE_SECURE=true` (con HTTPS). `COOKIE_SAMESITE` no hace falta: por defecto `strict`.
3. Revisar que la consola del navegador no muestre «Content Security Policy» en el login con reCAPTCHA/Turnstile real. En local no se pudo probar porque no hay claves.

## Cinco preguntas antes de construir algo nuevo
Se responden en la ficha del módulo o en el PR, en una línea cada una (auditoría de seguridad, Nivel 7):
1. **¿Quién entra?** Qué permiso pide cada acción y qué ve quien no lo tiene.
2. **¿De quién es el dato?** Si alguien cambia el número en la dirección o en la petición, ¿qué le impide ver o tocar lo ajeno?
3. **¿Qué sale de Ecognia?** Correo, WhatsApp, IA, enlace público o exportación: qué datos lleva, a quién y cuánto dura.
4. **¿Qué queda anotado?** Quién lo hizo, cuándo y sobre qué, sin poner datos del paciente en el registro del servidor.
5. **¿Cómo se abusa?** Repetirlo mil veces, mandarlo dos veces a la vez o mandar un archivo raro: qué lo frena.

## Lista de seguridad de cada módulo nuevo
- Cada ruta con `conAuth('puede_…')` y cada acción con su permiso en el servicio (no solo en la pantalla).
- Exportaciones (CSV, Excel, ZIP, PDF masivo) con `registrarLog` (cuántos y con qué filtros).
- Nada de JavaScript en línea en el HTML que se genera (`data-accion` + `activarDoc`).
- Archivos clínicos y firmas nunca por una URL pública: por una ruta con sesión, o incrustados en las páginas públicas.
- Validación pública del Reporte de salud (`/api/publico/reporte-salud?token=`, reporte-salud-2): token de 32 hex, límite de
  20 consultas cada 10 min por IP; solo muestra estado, código, fecha, empresa, evaluados, índice, médico y centro (nada de
  pacientes). Comparar empresas y el seguimiento de prioritarios (reporte-salud-3) solo existen en el modo interno.
- Verificación pública del informe PACS (`/api/publico/pacs?token=`, pacs-3b): token hexadecimal de 16–64, 30 consultas cada
  10 min por IP (400 para las imágenes); cédula enmascarada; el PDF (`&doc=1`) y las imágenes (`&img=`) solo con el informe
  firmado y vigente —las imágenes, además, sin vencer— y siempre por la API (archivo del mismo estudio, nunca una ruta).
  Firma y sello del médico solo con `pacs_verificar_firma_sello` (apagado por defecto), incrustados.
- Reserva pública de citas (`/api/publico/cita`, `/api/publico/cita/horas` y `/api/publico/cita/semana` —solo cuántas horas libres hay por día—, lim-3 y res-2): sin sesión; la verificación humana
  usa las claves del login (sin claves, en producción no acepta reservas), solo Ecognia y los dominios de
  `WEB_RESERVA_ORIGENES`, 5 envíos y 60 consultas de horas cada 10 min por IP y un campo trampa. Las horas solo dicen la
  hora y si está libre: nunca nombres, médicos ni estudios de otras citas. El GET solo da servicios, días y el contacto
  de la clínica. El script `reservar.js` de la web no usa JS en línea.
- «Mi cita» (`/api/publico/mi-cita` y `/api/publico/mi-cita/horas`, lim-3b): sin sesión, solo con el código del enlace
  del correo (número de la cita + HMAC-SHA256 de 128 bits con `MI_CITA_SECRET` o su clave de `lib/claves.ts`, comparado en tiempo constante; un
  código malo da 404 sin decir por qué). Solo muestra el primer nombre, el servicio, el día, la hora y el estado; las
  horas solo dicen libre u ocupada. 30 consultas, 60 de horas y 10 cambios cada 10 min por IP; el POST revisa el origen.
  Respuestas `no-store`, `noindex` y `Referrer-Policy: no-referrer`. Cada cambio queda en el historial y la bitácora.
- Foto, firma y sello de personas (lim-5): `PUT /api/perfil/foto` (la propia), `/api/usuarios/:id/foto` (superadmin),
  `/api/medicos/:id/imagen` (quien edita al médico) y `/api/pacientes/:id/foto` (`puede_editar_pacientes`). Se revisa
  el tipo real del archivo (PNG, JPG o WEBP), menos de 1 MB, carpeta privada y bitácora; se sirven solo por
  `/api/archivos/img` con sesión y el permiso de su carpeta.
- HTML de usuarios: saneado en el servidor al guardar y al mostrar.

- **Tableta de ponche (pon-5):** `/api/ponche-tableta/{datos,estado,marcar}` es pública solo con la llave vigente de una sede
  (cabecera `x-tableta-llave`; la base guarda su huella SHA-256). Expone los nombres de quienes tienen PIN y solo marca con
  PIN y foto. Límites: 120 peticiones por minuto por tableta y 5 PIN errados por persona (15 min), contados antes de comparar.
  Crear, cambiar o quitar el enlace pide `puede_gestionar_ponche` y queda en la bitácora; cambiarlo deja fuera al anterior.
- **Dashboard en modo TV (dash-6):** `/api/dashboard/tv?t=` es pública solo con un enlace vigente (vence en 4 h a 7 días; crearlo o quitarlo pide «Configurar sistema» y queda en la bitácora). No devuelve nombres de pacientes, montos ni el bloque de Dinero.
- **Recepcionista en línea (`/api/publico/recepcion` y `/recepcion/mensaje`, eco-8):** sin sesión. Contesta con el catálogo, el horario y las
  horas libres, nunca con datos de pacientes ni de citas. Revisa el origen; 40 preguntas y 3 mensajes cada 10 min por IP; «Que me llamen»
  pide además la verificación humana. Cuerpo de 20 KB como máximo.
  Con la IA encendida (ronda 4, apagada de fábrica), la frase que las reglas no entienden sale con nombres, cédulas, teléfonos y correos tapados,
  entre marcas de dato; lo que vuelve se valida contra el catálogo y no se le enseña al paciente. 15 por persona cada 10 min y 40 al día, 300 al día por la página y 300 por el chat, y tope
  del mes en dólares; al pasarse contestan las reglas. Un fallo se anota sin la frase. La prueba y el banco son solo del superadministrador.
- **Citas en el chat (`/api/publico/recepcion/cita`, ronda 5; apagado de fábrica):** mismas defensas y mismo cupo que `/api/publico/cita` (origen,
  5 cada 10 min por IP, trampa y verificación humana). Por WhatsApp, cambiar o cancelar pide que la cita sea del teléfono que escribe (comprobado
  por Meta) y que coincida el nombre; los botones viejos se vuelven a comprobar. Lo escrito durante esos pasos no va a la IA.
- **WhatsApp, Instagram y Messenger (`/api/publico/meta`, eco-8b):** solo entra lo que Meta firmó (HMAC-SHA256 con la clave secreta de la app, comparado en
  tiempo constante) y, en WhatsApp y Messenger, solo lo del número o la página conectados. Cuerpo de 1 MB como máximo; lo repetido se ignora. El token y la clave se guardan cifrados
  y no vuelven a la pantalla. 30 mensajes por hora por persona, tope mensual y una sola tarea urgente cada 15 min mientras siga pendiente.
- **Eco (`/api/eco/*`):** cada respuesta y cada acción revisa el permiso de su tema en la API; lo de Configuraciones es solo del superadministrador.
  La IA de pago no ejecuta nada: propone y la persona confirma con sus propios permisos. Lo que escribe se pinta como texto, nunca como HTML, y
  solo enlaza a `http(s)`.

### Piezas que se usan siempre (1-ene-2027)
- **Llamar a una dirección que sale de Configuración:** `salir()` de `lib/salida.ts`, con su lista de dominios si se conoce.
- **Firmar algo nuevo:** `claveDe('<uso>')` de `lib/claves.ts`, con un uso propio. Nunca `JWT_ACCESS_SECRET` tal cual.
- **Dar o quitar acceso, o sacar pacientes en bloque:** `exigirConfirmacion()` de `acceso/confirmacion.ts`.
- **Corregir un documento ya emitido:** guardar antes la versión anterior, como `docmed/versiones.ts`.
- **El registro es de otro:** la misma respuesta 404 que si no existiera.
- **Leer el cuerpo de una petición:** `leerCon(req, esquema)` de `lib/esquema.ts`, con el esquema en `modulos/<módulo>/esquemas.ts`. En una ruta `[accion]`, `porAccion`. Nunca `req.json()` suelto.

## Auditoría de Eco y la recepcionista (27-dic-2026, `seg-eco`)
Se revisaron las consultas SQL de estos módulos (ninguna pega texto de fuera), los permisos, la IA, las claves y las rutas públicas, y se atacó una copia
con datos ficticios. Lo corregido lo cuida `apps/api/test/eco-seguridad.test.ts`:
- `lib/cuerpo.ts`: toda ruta pública nueva lee el cuerpo con `leerObjeto` o `leerTexto`, que cortan por lo que de verdad llega.
- `lib/limites.ts`: el límite se cumple también con muchas peticiones a la vez.
- `lib/pg.ts`: el carácter nulo se quita antes de llegar a PostgreSQL.
- `idDe` (`@ecovita/shared`): un id que viene suelto en la dirección o el cuerpo pasa por aquí.
- `/api/publico/meta`: la clave de verificación se compara por huella.

## Claves de Configuraciones cifradas (27-dic-2026, `seg-claves`)
- Toda clave de `CFG_SECRETOS` va cifrada en `sistema.configuracion` (`lib/secretos.ts`, AES-256-GCM con `ECF_CLAVE_CIFRADO`). Una nueva se agrega a
  esa lista y ya queda cubierta; se lee con `cfgTexto` y se guarda con `ponerCfg`, nunca con SQL directo.
- El arranque cifra las que estén legibles. Si la clave del servidor cambia, salen vacías y se vuelven a escribir en Configuraciones.

## Tanda S1: seguridad y servidor (27-dic-2026, auditoría de modales, velocidad y seguridad)
Lo cuida `apps/api/test/seg-s1.test.ts` y, en el visor en la nube, `tools/pacs-nube/prueba/probar.sh` (28 comprobaciones).
- **Escrituras solo desde Ecognia** (`proxy.ts`, SEG-L-002): un POST, PUT, PATCH o DELETE a `/api` desde otro sitio da 403, y el login y sus
  pasos exigen JSON. Libres: `/api/publico/` (reservas de la página web) y `/api/reloj/` (relojes). Una ruta nueva para máquinas sin navegador
  funciona igual (no mandan `Origin`); una para formularios de otra web va bajo `/api/publico/`.
- **Nada de la API se guarda en cachés** (SEG-C-002): `no-store, private` por defecto; una ruta que quiera caché pone su propio `Cache-Control`.
- **Caché corta del servidor** (cap-2, `lib/cacheCorta.ts`): solo para datos iguales para toda la clínica (catálogos,
  conteos generales), nunca filtrados por usuario, permiso o dueño; el permiso de la ruta se revisa antes de leerla y
  cualquier escritura la borra. Es memoria del proceso: no cambia el `no-store` de las respuestas.
- **Tiempos en las respuestas** (cap-1, `lib/medicion.ts`): `Server-Timing` solo lleva milisegundos y el número de
  consultas (nunca SQL, tablas ni datos); el resumen por ruta de `/api/health` sale solo desde el servidor o con `X-Cron-Key`.
- **IP real** (`lib/ip.ts`, SEG-L-001): la última IP válida de `X-Forwarded-For`; si algún día va un proxy o CDN delante, sus rangos en
  `PROXIES_CONFIANZA`.
- **Cookies `Secure`** con `COOKIE_SECURE` o, aunque falte, cuando la petición llega por https (`cookieSegura()`).
- **Un id fuera de rango o con letras** da 400 (no 500 ni correo de aviso).
- `/assets/` y `/marca/` inexistentes dan 404 sin caché (antes la página con caché de un año).
