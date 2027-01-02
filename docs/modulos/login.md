# Login, 2FA y seguridad (`login`)

## Origen en el CRM PHP
- **Archivos:** `login.php`, `verificar-2fa.php`, `logout.php`, `recuperar-contrasena.php`, `restablecer-contrasena.php`,
  `cambiar-contrasena.php`, `verificar-correo.php`, `google-login.php` / `google-callback.php`, `includes/auth.php`,
  `includes/auth_seguridad.php`, `includes/auth_layout.php`, `includes/totp.php`, `assets/js/login.js`,
  `assets/js/verificar-2fa.js`, `assets/css/components/login.css`.
- **Tablas:** `admin_users`, `permisos`, `login_intentos_fallidos`, `activity_logs`, `dispositivos_confianza`, `auth_tokens`,
  `configuracion_clinica` (políticas `seg_*`, `max_login_attempts`, `login_timeout`, SMTP `smtp_*`). Ecovita además: `jwt_sesiones`.
- **Permisos:** ninguno (acceso público); los pasos obligatorios dependen de la política.

## Destino en Ecovita
| Parte | Archivo(s) |
|---|---|
| Reglas de acceso | `apps/api/src/modulos/acceso/` (política, red, bloqueo, confianza, TOTP, captcha, correo, solicitud, pasos) |
| Endpoints | `/api/auth/acceso`, `/api/auth/login`, `/api/auth/2fa`, `/api/auth/registro`, `/api/auth/refresh`, `/api/auth/logout`, `/api/auth/me` |
| Pantallas | `apps/web/src/modulos/login/` (`PaginaLogin`, `FormLogin`, `FormSolicitud`, `Captcha`, `PaginaVerificar2fa`, `TarjetaAcceso`) |
| Estilos | Tailwind + shadcn con las piezas del kit (id-5, sin CSS propio); clases repetidas en `modulos/login/clases.ts`; paleta y red de Ecognia con `useHojaAcceso` (`marco/hojaPublica.ts`). Ver [identidad-ecognia.md](identidad-ecognia.md) |

## Rondas
- **login-1 ✅** (esta): `login.php` completo, `verificar-2fa.php`, `logout.php`, reglas de `auth.php` y `auth_seguridad.php`.
- **login-2 ✅:** recuperar y restablecer contraseña (también activar cuenta invitada), cambiar contraseña obligatoria y confirmar
  correo: `PaginaRecuperar`, `PaginaRestablecer`, `PaginaCambiarContrasena`, `PaginaVerificarCorreo`; API `/api/auth/recuperar`,
  `/api/auth/restablecer`, `/api/auth/cambiar-contrasena`, `/api/auth/verificar-correo`.
- **login-3:** «Continuar con Google» (`/api/auth/google`). Mientras, el botón no funciona.

## Lista de paridad (login-1)
### Pantallas
- [x] Panel dividido: marca (logo blanco, nombre, lema, resumen, módulos, electrocardiograma, garantías) y formulario.
- [x] Pestañas «Iniciar sesión / Solicitar acceso» (solo si `seg_registro_publico`), ← →, paneles que cambian de lado (FLIP), `?vista=registro`.
- [x] Fondo con manchas, puntos y cruces que caen; botón de tema propio (localStorage `theme`).
- [x] Avisos por la URL con lista blanca (`?ok=` / `?error=`, los 15 códigos del CRM).
- [x] Campos flotantes, ojo, Bloq Mayús, «Recordar mi usuario» (`au_usuario`, solo el usuario), «¿Olvidaste tu contraseña?».
- [x] Botón con texto que sube, barra, barrido verde con palomita, rojo breve; ECG que se acelera, tiembla y se pone verde.
- [x] Verificación humana: Turnstile (se dibuja solo, «Volver a verificar» si falla) o reCAPTCHA (casilla manual), 2 min, un uso.
- [x] Solicitar acceso: medidor con los requisitos reales, confirmación, área o cargo, campo trampa.
- [x] 2FA: 6 casillas (avance, retroceso, flechas, pegado, envío al sexto dígito), código de respaldo, confiar N días, contador de 5 min.

### Reglas (servidor)
- [x] Mensaje genérico, mismo tiempo de respuesta con usuario inexistente, espera creciente tras fallos.
- [x] Freno por red (`seg_ip_max_intentos` en 15 min) con `login_intentos_fallidos`.
- [x] Bloqueo con el contador compartido (`max_login_attempts`, `login_timeout`), correo de aviso como mucho 1 por hora.
- [x] Durante un bloqueo, entra quien usa su dispositivo de confianza con la contraseña correcta.
- [x] Cuenta inactiva / pendiente de aprobación / correo sin confirmar (solo a quien sabe la contraseña).
- [x] Hash viejo → se rehace al costo 12 (formato `$2y$`, el del CRM).
- [x] 2FA: 5 min, 5 intentos, cada fallo suma a la cuenta, código no reutilizable, respaldo de un solo uso con aviso por correo.
- [x] Dispositivo de confianza: tabla `dispositivos_confianza` y cookie `ecomed_trusted_device` (con https, `__Host-ecomed_trusted_device`).
- [x] Pasos obligatorios: contraseña temporal o vencida, 2FA exigida por rol (la API responde `paso_pendiente` hasta cumplirlos).
      Desde el 1-ene-2027 (migración 194) hay 7 días de aviso; después, los administradores la activan al entrar y los demás solo para abrir
      un módulo delicado (`shared/src/modulos-delicados.ts`). A quien entró por un equipo de confianza se le pide el código al abrir el primero
      (vale 12 horas). La pantalla espera a «Ya los guardé» antes de seguir.
- [x] Sesión: inactividad (`session_lifetime`) y tope de horas (`seg_sesion_max_horas`) al renovar; cuenta desactivada → fuera.
- [x] Registro en `activity_logs`: login, logout, cuenta_bloqueada, bloqueo_omitido, 2fa_respaldo, registro, registro_duplicado.
- [x] Solicitar acceso: 3 por red por hora, tiempo mínimo, usuario ocupado, correo existente sin revelarlo, cuenta inactiva + correo de confirmación.

### Lista de paridad (login-2)
- [x] Pedir enlace: respuesta siempre igual, 3 por cuenta y 10 por red por hora, freno por red, reCAPTCHA solo si está configurado,
  tiempo parecido aunque no se envíe, se registra el pedido sin usuario para el freno, `pedir_reset` / `pedir_reset_rechazado`.
- [x] Enlace de un solo uso (aun con dos clics a la vez), vence en `seg_reset_minutos`; «Enlace no válido» con «Pedir un enlace nuevo».
- [x] Restablecer: reglas de contraseña con la actual prohibida, cierra TODAS las sesiones (CRM y Ecovita), olvida dispositivos de
  confianza, aviso por correo, `restablecer_password`, login con «Tu contraseña se actualizó».
- [x] Invitación (`?invitacion=1`): «Activa tu cuenta», marca el correo como verificado, `activar_cuenta`.
- [x] Cambio obligatorio: contraseña actual (cada fallo cuenta y al bloquear cierra la sesión), mantiene la de este dispositivo,
  cierra las demás, `cambiar_password`, aviso por correo, sigue a configurar la 2FA si también es obligatoria; «Cerrar sesión».
- [x] Confirmar correo: muestra correo y nombre, un solo uso, aviso a los superadministradores (`seg_avisar_registro`),
  `verificar_correo`, login con «Correo confirmado».

### Diseño
- [x] Celular · [x] Tablet · [x] Escritorio · [x] Claro · [x] Oscuro

## Seguridad (8-dic-2026, auditoría y refuerzo)
Revisión de NIVEL 2 de `docs/plan-auditoria-seguridad.md` (2A, 2B y 2C) sobre el login, la verificación en dos pasos, la
recuperación y las sesiones.

**Lo que ya estaba bien:**
- Mismo mensaje y tiempo parecido si el usuario no existe.
- Freno por red y espera creciente tras cada fallo.
- Bloqueo por cuenta con aviso por correo.
- Enlaces de recuperación de un solo uso, guardados con hash y con vencimiento; restablecer no salta el 2FA y cierra las sesiones.
- JWT HS256 fijo con emisor y audiencia; access de 15 min.
- Refresh en cookie httpOnly `SameSite=Strict`, con rotación atómica y detección de reutilización.
- Sesión y permisos revisados en la base en cada petición.
- El token de «2FA pendiente» no sirve en otra ruta.
- CSP, HSTS y `frame-ancestors`.

| ID | Severidad | Hallazgo | Arreglo | Prueba |
|---|---|---|---|---|
| S1 | Alta | El contador de fallos se leía y luego se escribía: con 30 intentos a la vez quedaba en 1 y la cuenta nunca se bloqueaba. | Suma atómica en SQL (`bloqueo.ts`). | Con el código de antes, 30 en paralelo dejaron el contador en 1 y la cuenta abierta; ahora lo dejan en 30 y la cuenta bloqueada. |
| S2 | Media | Un código TOTP podía usarse dos veces con dos peticiones a la vez. | El paso se reclama con un `UPDATE` condicional (`totp.ts`). | Revisión del código. |
| S3 | Media | Un código de respaldo podía usarse dos veces a la vez. | Se gasta solo si la lista no cambió (`acceso/dosPasos.ts`). | Revisión del código. |
| S4 | Media | El aviso de bloqueo solo salía con cuentas reales: 5 fallos revelaban si un usuario o correo existía. | Usuarios inexistentes se «bloquean» igual, con los mismos textos (`fantasma.ts`). | 7 intentos con un correo inexistente: mismos avisos que una cuenta real. |
| S5 | Media | El secreto del 2FA se guardaba en claro. | AES-256-GCM con `DOSFA_CLAVE` (`lib/auth/secreto2fa.ts`). Los secretos viejos se leen hasta que se reactive el 2FA. | `apps/api/test/seguridad-acceso.test.ts`. |
| S6 | Media | Nadie se enteraba si entraban a su cuenta desde otro equipo. | Correo «Nuevo inicio de sesión» si el navegador y el sistema no se usaron en 90 días (`dispositivoNuevo.ts`). | La API lo intenta enviar (sin SMTP en local). |
| S7 | Baja | El usuario no se normalizaba (letras de ancho completo, caracteres invisibles). | NFKC y sin invisibles en el login y en la recuperación (`huellas.ts`). | Prueba unitaria. |

**Pendiente (no se tocó):**
- R1 · NO VERIFICADO: la IP sale del último `X-Forwarded-For`. Es correcto detrás de un solo proxy; si la API se alcanza sin
  proxy, alguien podría cambiar su IP y saltarse el freno por red (el bloqueo por cuenta sigue).
- R2: los intentos al activar el 2FA en Mi perfil se cuentan en la memoria del proceso; deberían ir a `seguridad.limites`.
- R3: falta la reautenticación reciente (step-up) para acciones delicadas (permisos, exportar, firmar). Va con login-3 (llaves de acceso).
- **Producción:** poner `DOSFA_CLAVE` (`openssl rand -base64 48`) antes de que la gente active el 2FA; una vez puesta, no se cambia.

## Llaves de acceso · acc-1 (8-dic-2026)
Plan: `docs/plan-acceso.md`. Migración `084-acc1-llaves-acceso.sql` (`seguridad.llaves_acceso`).
- **Login:** botón «Entrar con huella o Face ID» entre «Ingresar» y Google. No pide el usuario: el equipo ofrece sus
  llaves de Ecognia. No pide el código 2FA (la llave ya es dos factores). El bloqueo por contraseñas fallidas no la
  frena; la cuenta desactivada o borrada sí. Si el navegador no admite llaves, el botón no aparece.
- **Mi perfil › Seguridad:** tarjeta «Llaves de acceso» con la lista (nombre, creada, último uso), agregar (pide la
  contraseña), renombrar y quitar. Máximo 10 por usuario. Alta y baja van a la bitácora y se avisan por correo.
- **Servidor:** SimpleWebAuthn v13; dominio y origen de `APP_URL`; verificación del usuario obligatoria; reto firmado
  de 5 min y de un solo uso (se gasta de forma atómica); contador de firmas que no puede retroceder.
- **Pruebas:** `e2e/flujos/8-llaves-acceso.spec.ts` (autenticador virtual: agregar, entrar con la llave, quitar).
- **Falta probar** en equipos reales: iPhone (Face ID), Mac (Touch ID), Windows Hello y Android.
- **Después:** acc-2 Google y acc-3 Microsoft (necesitan las claves de consola de Carlos, decisiones A1–A4), R3 step-up.

## Google y Microsoft · acc-2/acc-3 (8-dic-2026)
Decisiones A1–A3 de Carlos: las recomendadas. Guía de las claves: `docs/guia-google-microsoft.md`. Migración `085`.
- **Login:** «Continuar con Google» y «Continuar con Microsoft», cada uno solo si el servidor tiene sus claves.
- **Quién entra:** solo una cuenta que ya existe. Se busca primero por el identificador vinculado y, la primera vez,
  por el mismo correo **verificado**, y queda vinculada. Si hay dos cuentas con el mismo correo, no se adivina.
  Microsoft: solo cuentas de trabajo del inquilino de la clínica (`MICROSOFT_TENANT`). Con «organizations» no se une
  por correo, solo entra lo vinculado desde Mi perfil. Cuenta desactivada, pendiente o sin confirmar: no entra.
- **2FA (A3):** administradores y superadmin con 2FA activa escriben su código de Ecognia (salvo dispositivo de
  confianza). Los demás entran directo.
- **Mi perfil › Mis datos:** tarjetas de Google y Microsoft con vincular y desvincular (piden la contraseña). Vincular
  usa un pase de un solo uso de 5 minutos; con correo y bitácora. Reemplaza «Desvincular Google» (`/api/perfil/google`).
- **Servidor:** OpenID Connect por redirección (sin scripts de terceros): `state`, `nonce` y PKCE S256 en una cookie
  firmada `eco_oidc` (httpOnly, 10 min, un solo uso); el id_token se verifica con las claves públicas del proveedor.
- **Pruebas:** `apps/api/test/acceso-externo.test.ts` y `e2e/flujos/9-acceso-externo.spec.ts` (con claves ficticias).
  La vuelta exitosa real se prueba al poner las claves de verdad.

## Diseño normalizado al kit
Las pantallas de acceso tienen su propia línea gráfica en el CRM (`login.css`, fuera del marco) y se conserva tal cual, incluido su
selector «Iniciar sesión / Solicitar acceso», con una excepción pedida por Carlos:
- **Fondo:** no se replican las manchas, los puntos ni las cruces que caen. Va la misma corriente sutil de fondo del resto del CRM
  (`.crm-bg-flow` de shell-v2). Hoja propia `estilos/90-fondo-corriente.css` (la copia de `login.css` no se toca).

## Diferencias aceptadas
- Sesión con JWT (access 15 min en memoria + refresh en cookie httpOnly) en vez de la sesión PHP; el CSRF no hace falta.
- El acceso pendiente del 2FA es un token firmado de 5 minutos (sessionStorage de la pestaña); los intentos se cuentan en el servidor.
- La inactividad cuenta desde la última renovación de la sesión (la app la renueva cada 14 min mientras está abierta).
- El límite de dispositivos por usuario y la lista de sesiones (`sesiones_activas`) van con Mi perfil / Usuarios.
- La IP sale del último valor de `X-Forwarded-For` que agrega IIS (`enableXFF`), no de lo que mande el navegador.
- Las claves de Turnstile / reCAPTCHA van en `.env.production` (en el CRM, `config.php`); hay que permitir el dominio de Ecovita en Cloudflare / Google.

## Notas para soporte
- Si el login no pide verificación humana es porque `.env.production` no tiene sus claves.
- Si los correos de seguridad no salen, revisar Configuraciones › Correo del CRM (misma configuración `smtp_*`).
