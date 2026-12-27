# Plan de formas de entrar (login-3)

> **Estado: acc-1 hecho; acc-2 y acc-3 hechos, esperan las claves de Google y Microsoft (8-dic-2026).** Carlos pidió hacer «Continuar con Google» y que se le recomienden otras formas,
> pensando en Apple con la huella. Rondas `acc-1` … `acc-4`. Ficha: `docs/modulos/login.md`.

## 0. Cómo se ve para quien entra (explicado para Carlos, 29-nov)
La pantalla de entrada tendrá, debajo de usuario y contraseña:
- **«Entrar con huella o Face ID»**
- **«Continuar con Google»**
- **«Continuar con Microsoft»**

1. **Huella o Face ID (llave de acceso).**
   - **La primera vez** se entra con usuario y contraseña, como hoy. Después, en *Mi perfil › Seguridad*, se toca
     «Agregar llave de acceso»; el teléfono o la computadora pide la huella o la cara, y listo. La llave se guarda en ese
     equipo (en el iPhone y la Mac, en el llavero de iCloud, así que sirve en todos los equipos de Apple de esa persona).
   - **Las siguientes veces:** se toca «Entrar con huella o Face ID», se pone la huella o la cara y ya está dentro. No
     escribe nada, ni la contraseña ni el código del 2FA.
2. **Google o Microsoft.**
   - Se toca el botón y se abre la página de Google o de Microsoft. La persona elige su cuenta (o ya la tiene abierta) y
     vuelve sola a Ecognia, ya dentro.
   - Funciona solo si en Ecognia **ya existe un usuario con ese mismo correo**. Si no existe, no entra: le sale «Solicitar
     acceso», como hoy, y un administrador lo aprueba.
   - A todo usuario con el 2FA activo se le pide además el código de Ecognia (SEG-L-011, Carlos 27-dic-2026; reemplaza A3, que era solo administradores y superadmin).
3. **Usuario y contraseña + 2FA:** siguen igual. Ninguna forma nueva quita la anterior.

**Lo que se hace una sola vez, por única vez y no lo ve el personal:** registrar Ecognia en Google y en Microsoft para
obtener sus claves. Lo hace Carlos (o quien maneje esas cuentas) siguiendo una guía con capturas que se deja en acc-2 y
acc-3, y las claves se pegan en *Configuraciones › API e Integraciones*.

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

## 4. Decisiones de Carlos (8-dic-2026: «procede con todos», las recomendadas)
- **A1.** ¿Orden passkeys → Google → Microsoft? Recomendado: sí.
- **A2.** ¿Apple ahora (US$99 al año) o después? Recomendado: después; la huella ya llega con las passkeys.
- **A3.** Al entrar con Google o Microsoft, ¿pedir además el 2FA de Ecognia? Recomendado: sí para administradores y
  superadmin, y no para el resto si su cuenta de Google o Microsoft ya tiene 2FA.
- Respuestas: A1 sí; A2 Apple después; A3 2FA de Ecognia solo para administradores y superadmin (no se puede saber si
  la cuenta de Google o Microsoft tiene 2FA, así que el resto entra directo); A4 pendiente: quién crea las claves con
  `docs/guia-google-microsoft.md`.
- **A3 cambiada (Carlos, 27-dic-2026, SEG-L-011):** se pide el código a todo el que tenga el 2FA de Ecognia activo, sea cual sea su rol.
- **A4.** ¿Alguien tiene acceso a la consola de Google Cloud y al portal de Microsoft Entra para crear las aplicaciones?
  Se hacen una sola vez; se deja la guía paso a paso.
