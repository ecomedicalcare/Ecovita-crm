# Plan de formas de entrar (login-3)

> **Estado: propuesta (29-nov-2026).** Carlos pidió hacer «Continuar con Google» y que se le recomienden otras formas,
> pensando en Apple con la huella. Rondas `acc-1` … `acc-4`. Ficha: `docs/modulos/login.md`.

## 1. Recomendación
| Forma | Qué es | ¿Para Ecognia? |
|---|---|---|
| **Llave de acceso (passkey)** | Entrar con **Face ID / huella del iPhone o la Mac** (se guarda en el llavero de iCloud), **Windows Hello** o la huella de Android. Estándar WebAuthn: no hay contraseña que robar y no sirve en una página falsa | **Sí, la primera.** Es lo que Carlos describe con «Apple y la huella», y además sirve en Windows y Android. Sin cuentas de terceros ni costo |
| **Google** | «Continuar con Google» con la cuenta de Gmail o de Google Workspace | **Sí** (ya está el botón) |
| **Microsoft** | «Continuar con Microsoft»: la cuenta de trabajo de Microsoft 365 / Outlook | **Sí, la otra importante.** La clínica ya usa Microsoft 365 para `@ecomedicc.do`: el personal entra con su correo de trabajo, y al desactivar a alguien en Microsoft también pierde la entrada |
| **Apple** («Iniciar sesión con Apple») | Botón con la cuenta de Apple | **Opcional, después.** Pide la cuenta de desarrollador de Apple (US$99 al año) y puede ocultar el correo real, y eso complica unirlo con el usuario. La huella de Apple ya llega con la passkey |

**Lo que no cambia:**
- No hay registro libre: Google, Microsoft o Apple solo **entran a una cuenta que ya existe** con el mismo correo
  verificado. Si no existe, se ofrece «Solicitar acceso» (como hoy).
- Contraseña + 2FA siguen funcionando.
- Una passkey vale como segundo factor fuerte: no pide el código. Google y Microsoft piden el 2FA de Ecognia si el usuario
  lo tiene, salvo que Carlos decida confiar en el de ellos (A3).

## 2. Cómo se hace (sin JS de terceros, por la CSP)
- **Google y Microsoft** con OpenID Connect por **redirección**, código + PKCE y `state`/`nonce`, validando el token con
  `jose` (ya instalada). No se carga ningún script de Google ni de Microsoft en la página.
  - Rutas: `/api/auth/google`, `/api/auth/microsoft` y su `/callback`.
  - Las claves del cliente van en el `.env` del servidor y en Configuraciones › Seguridad (secretas, como las del hub).
  - Microsoft se puede limitar al inquilino de la clínica (solo cuentas `@ecomedicc.do`).
- **Passkeys** con `@simplewebauthn/server` y `@simplewebauthn/browser` (MIT).
  - Tabla nueva `seguridad.llaves_acceso`: usuario, id de la credencial, clave pública, contador, nombre del equipo,
    creada y último uso.
  - El dominio de la llave es el de Ecognia.
  - Mi perfil › Seguridad: «Agregar llave de acceso», lista de equipos con renombrar y quitar.
  - Login: botón «Entrar con huella o Face ID», y el navegador la ofrece solo en el campo de usuario.
- **Vincular:** Mi perfil › Seguridad muestra las formas de entrar de cada uno (Google, Microsoft, llaves), con vincular
  y desvincular. Gestionar usuario lo ve y puede quitarlas.
- **Bitácora** de cada entrada con la forma usada; aviso por correo cuando se agrega una forma nueva.

## 3. Rondas
| Ronda | Contenido | Hecho cuando |
|---|---|---|
| **acc-1** | Passkeys: registro en Mi perfil, entrar con ellas, quitar, bitácora, aviso por correo | Probado en iPhone (Face ID), Mac (Touch ID), Windows Hello y Android |
| **acc-2** | Google: redirección, callback, unión por correo verificado, vincular y desvincular, el 2FA según A3 | Entra una cuenta de prueba; una desconocida va a «Solicitar acceso» |
| **acc-3** | Microsoft (inquilino de la clínica), con lo mismo de acc-2 | Entra una cuenta `@ecomedicc.do` de prueba |
| **acc-4** | Apple (solo si Carlos lo aprueba, A2) | — |

Cierre de cada ronda: `auditor-seguridad` y `auditor-roles`; CSP sin cambios de `script-src`.

## 4. Decisiones para Carlos
- **A1.** ¿Orden passkeys → Google → Microsoft? Recomendado: sí.
- **A2.** ¿Apple ahora (US$99 al año) o después? Recomendado: después; la huella ya llega con las passkeys.
- **A3.** Al entrar con Google o Microsoft, ¿pedir además el 2FA de Ecognia? Recomendado: sí para administradores y
  superadmin, y no para el resto si su cuenta de Google o Microsoft ya tiene 2FA.
- **A4.** ¿Alguien tiene acceso a la consola de Google Cloud y al portal de Microsoft Entra para crear las aplicaciones?
  Se hacen una sola vez; se deja la guía paso a paso.
