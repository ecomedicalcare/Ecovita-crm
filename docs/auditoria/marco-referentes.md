# Marco (barra lateral, encabezado y pie) · cómo lo hacen otros CRM (5-dic-2026)

Pedido de Carlos: el Dashboard **no** queda validado. Se vuelve a empezar por el **marco**, que es lo principal: barra
lateral, encabezado y pie. Primero, comprobar si los CRM usan un pie como el de Ecognia y cómo resuelven las cookies,
la privacidad y los términos.

## 1. ¿Los CRM tienen pie de página dentro de la app?

**No.** Ninguno de los que se revisaron pone un pie con columnas de enlaces dentro de la app ya iniciada. El pie con
columnas (Sistema, Soporte, Legal, ©) es propio de los **sitios web públicos** (la página de venta), no de la herramienta.

| CRM | Pie dentro de la app | Dónde están Privacidad / Términos | Fuente |
|---|---|---|---|
| **Twenty** (código abierto) | No. Solo hay «pies» de piezas: tabla y panel lateral | Solo en la pantalla de entrada: «Al usar Twenty, aceptas los Términos del servicio y la Política de privacidad» | Código: `twenty-front/src/modules/auth/sign-in-up/components/FooterNote.tsx`; barra lateral en `navigation/components/` (selector de espacio, buscador, pestañas, ajustes; en celular, `MobileNavigationBar`) |
| **HubSpot** | No | En el **menú de la cuenta**, al final, junto a «Cerrar sesión»: «Política de privacidad». La ayuda va en un ícono del encabezado | [Guía de la navegación de HubSpot](https://knowledge.hubspot.com/account/a-guide-to-hubspots-new-navigation) |
| **Salesforce** | No en la app (Lightning). El pie con «Legal · Términos · Privacidad» está en sus páginas públicas | Sitio público y su [centro legal](https://salesforce.com/company/legal/) | Búsqueda; el detalle de Lightning **no verificado** |
| Patrón SaaS general | Se apaga en el panel de usuarios con sesión | En Ajustes o Acerca de, en el menú de la cuenta y en el registro o la entrada | [Softr](https://docs.softr.io/application-settings/footer-settings.md), [TermsFeed](https://medium.com/@TermsFeed/12-ways-to-show-your-terms-to-users-156ad6c8416e) |

Attio, Linear y Notion: no se encontró fuente pública sobre su menú legal; **no verificado**.

**Conclusión:** en una herramienta de trabajo el espacio de abajo es para el contenido. Lo legal tiene que estar
**fácil de encontrar**, pero no a la vista en cada pantalla:
1. en la **entrada** (login): una línea «Al entrar aceptas los Términos de uso y la Política de privacidad»;
2. en el **menú de la cuenta**: Privacidad y legal, Ayuda y Cerrar sesión;
3. en **Ayuda** (`/ayuda`): centro de ayuda, preguntas, atajos, novedades y contacto;
4. en las **páginas públicas** (validar certificado, portal del paciente, formulario de citas): un pie **corto** con
   Privacidad · Términos · Cookies, porque ahí entra gente sin sesión.

## 2. Cookies: qué se usa y qué pide la ley

- **República Dominicana:** la Ley 172-13 **no tiene una regla de cookies**; aplica su regla general de datos personales
  (informar y, para lo no necesario, consentimiento). [DLA Piper](https://www.dlapiperdataprotection.com/index.html?c=DO&t=law),
  [Clym](https://www.clym.io/regulations/law-no-172-13-dominican-republic). El abogado lo confirma (pregunta para
  `docs/legal/marco-legal.md`).
- **Referencia europea (la más estricta):** las cookies **estrictamente necesarias** (sesión, autenticación, seguridad)
  no piden consentimiento; las de **analítica o publicidad sí**. Las de sesión que vencen al salir son claramente
  necesarias; las de «recordar este equipo» varios días son discutibles. [ICO](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/what-are-the-exceptions/),
  [Grupo del Art. 29 (WP194)](https://Datenschutz.Hessen.de/sites/datenschutz.hessen.de/files/2022-11/wp_194.pdf).
- **Patrón SaaS:** el aviso de cookies va en el **sitio público**; dentro de la app casi todo es necesario y no lleva
  aviso, salvo que haya analítica. [CookieYes](https://www.cookieyes.com/blog/cookie-consent-exemption-for-strictly-necessary-cookies/),
  [Consently](https://consently.net/blog/cookie-consent-for-saas).

**Lo que usa Ecognia hoy (revisado en el código):**
- Cookie `httpOnly` del refresh (sesión) y la de **equipo de confianza** del 2FA (`acceso/confianza.ts`, varios días).
- `localStorage`: tema, preferencias (`crmPrefs`, `theme`, `ra_tema`), columnas de tablas, grupos del menú, vista de
  PACS, avisos vistos. Son preferencias del usuario, sin datos de pacientes.
- **Sin analítica ni publicidad** de terceros en la app (no se encontró gtag, Hotjar ni similares).

**Propuesta:** dentro de la app **no hace falta aviso de cookies**. Basta la **Política de cookies** con esa lista
(cookie, para qué, cuánto dura) y el enlace desde la entrada, el menú de la cuenta y las páginas públicas. Si un día se
agrega analítica, se pide consentimiento.

## 3. El pie actual, con el criterio anti-slop (R11–R14)

| Hoy | Regla | Propuesta |
|---|---|---|
| Columnas Sistema · Soporte · Legal en cada pantalla | Ningún CRM lo hace | Fuera de la app; cada cosa a su lugar (§1) |
| «Sistema» repite módulos del menú lateral | U7 (decir dos veces) | Quitar |
| Pista «Ctrl K buscar» repite el buscador del encabezado | U7 | Quitar (ya está en el buscador) |
| «Cerrar sesión» repite el menú de la cuenta | U7 | Quitar |
| Chip «En línea» con punto que late, **siempre visible** | U10: no depende de un estado real | Quitar, o mostrar solo «Sin conexión» cuando de verdad se cae |
| Antetítulo «CRM CLÍNICO» y títulos en mayúsculas espaciadas | U1 | Quitar |
| Píldora «v3.0» y eslogan | U9 / U3 | A «Acerca de» o a Novedades en Ayuda |
| «© … — Todos los derechos reservados» | Raya «—» (taste) | Va en la entrada y en Acerca de |
| Botón flotante «Volver arriba» | | Se queda (útil en listas largas) |
| El pie salta al cargar (CLS 0.49 a 240 px) | | Desaparece con el pie |

Corrección: `.unslop-ui/taste.md` tenía el chip «En línea» como estado real; no lo es (se pinta siempre). Se quita de
«Keep».

## 4. Siguiente

Con las decisiones de Carlos, se audita y se rehace el marco en este orden: **barra lateral → encabezado → menú de la
cuenta y Ayuda → pie (o su retiro)**, con `auditor-marco`, `auditor-referentes`, `antislop-ui` y `unslop-ui`, y
recién después se vuelve al Dashboard.

## 5. Aviso de cookies dentro de la app, al iniciar sesión (Carlos, 5-dic: «que se abra como mini ventana»)

**Sí se usa y tiene sentido**, con estas condiciones (fuentes abajo):
- **Iniciar sesión no quita la obligación de informar.** Las guías de SaaS tratan la app como una superficie aparte del
  sitio web: el aviso del sitio no cubre lo que pasa dentro ([Consently](https://consently.net/blog/cookie-consent-for-saas),
  [TermsFeed](https://www.termsfeed.com/blog/saas-cookie-consent/), [Kukie](https://kukie.io/blog/cookie-consent-saas-companies)).
- **Lo necesario se informa, no se pide.** Sesión, autenticación y seguridad no necesitan permiso; si se pone un botón
  «Aceptar» para algo que no se puede rechazar, el usuario cree que elige y no elige. Por eso, mientras Ecognia solo
  tenga cookies necesarias, la ventana **informa** («Entendido») y enlaza la política.
- **Si un día hay algo opcional** (analítica, grabación de sesiones, mapas de calor), la misma ventana pasa a pedir
  permiso: «Aceptar» y «Rechazar» **al mismo nivel**, mismo tamaño y mismo peso, nada marcado de antemano y un enlace a
  «Preferencias». Un rechazo escondido en un enlace o un «Aceptar» más llamativo es lo que los reguladores europeos
  marcan como engaño ([informe del EDPB, 2023](https://www.edpb.europa.eu:443/system/files/2023-01/edpb_20230118_report_cookie_banner_taskforce_en.pdf),
  [CNIL](https://www.cnil.fr/en/edpb-adopts-final-report-outcome-cookie-banner-task-force)).
- **La elección va con el usuario, no con el navegador.** Se guarda en su cuenta con la **versión** del texto, la fecha y
  el equipo, y se puede cambiar cuando quiera desde su perfil, igual que el tema o las notificaciones
  ([Consently](https://consently.net/blog/cookie-consent-for-saas)).
- **Versiones, no ediciones.** Cuando cambia la política o los términos, se publica una versión nueva y la ventana vuelve
  a salir una sola vez; al entrar se compara la versión aceptada con la vigente
  ([Files.com](https://www.files.com/docs/user-accounts/clickwrap-login-enforcement),
  [Chamelio](https://docs.chamelio.ai/api-reference/endpoint/clickwrap/status),
  [WordPress.org](https://meta.trac.wordpress.org/ticket/5618)).
- **Sistemas clínicos:** el control AC-8 de NIST (aviso de uso del sistema) pide que el aviso quede en pantalla hasta
  que el usuario lo reconozca y que se guarde ese reconocimiento con fecha y usuario
  ([AC-8](https://www.upguard.com/compliance/nist-sp-800-53/ac/ac-8.md)). Para el personal de la clínica encaja con
  aceptar los **Términos de uso del CRM** (confidencialidad de pacientes), ya previsto en `docs/plan-soporte-legal.md`
  §4 y la ronda **sl-4**.

### Propuesta para Ecognia (encaja con sl-4)

Una sola **mini ventana «Privacidad y cookies»** tras iniciar sesión, en una esquina, del kit (`Panel` o `Aviso`
flotante), en claro y oscuro, que se lee y se cierra con teclado y no tapa la barra lateral ni el encabezado:

1. **Qué dice (3 líneas):** «Ecognia usa solo cookies necesarias para tu sesión y tu seguridad, y guarda tus
   preferencias en este equipo. No usa publicidad ni analítica.» Enlaces: Política de cookies · Política de privacidad ·
   Términos de uso.
2. **Botones:** «Entendido» (y, si cambiaron los Términos, «Acepto los términos»). Sin «Rechazar» mientras no haya nada
   opcional.
3. **Cuándo sale:** la primera vez que entra cada usuario y cada vez que cambie la versión de la política o de los
   términos. No vuelve a salir en cada entrada.
4. **Qué se guarda:** usuario, versión, fecha, IP y equipo, en una tabla de aceptaciones con migración nueva; también en
   la bitácora.
5. **Dónde se vuelve a ver:** menú de la cuenta › «Privacidad y cookies» y Perfil › Privacidad.
6. **Decisión pendiente:** si los Términos cambian, ¿la ventana **bloquea** hasta aceptar (como AC-8) o deja trabajar y
   recuerda? Lo recomendado para datos clínicos es bloquear, salvo en pantallas de urgencia.
