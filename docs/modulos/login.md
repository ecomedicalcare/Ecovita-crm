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
- [x] Dispositivo de confianza: tabla `dispositivos_confianza` y cookie `ecomed_trusted_device`.
- [x] Pasos obligatorios: contraseña temporal o vencida, 2FA exigida por rol (la API responde `paso_pendiente` hasta cumplirlos).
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
