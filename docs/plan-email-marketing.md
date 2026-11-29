# Plan de Email marketing (Communication Hub, parte A)

> **Estado: decisiones respondidas por Carlos (29-nov-2026, §8).** Se empieza con `em-0` después del Dashboard y de sl-4
> (consentimiento). Marco legal investigado en [`legal/marco-email-marketing.md`](legal/marco-email-marketing.md). Es la parte
> «A. Email marketing» de [`plan-communication-hub.md`](plan-communication-hub.md) y es un **módulo nuevo** (el CRM PHP no
> tiene campañas), así que sigue [`plan-modulos-nuevos.md`](plan-modulos-nuevos.md), el kit y `docs/seguridad.md`.
> Etapas `em-0` … `em-8`. Investigación de leyes y precios del 29-nov-2026: se vuelven a comprobar en `em-0`.

## 1. De dónde sale
Carlos pasó un prompt de «Arquitecto SaaS multi-tenant» con 6 fases: auditoría, esquema, proveedor y dominios, colas
BullMQ, webhooks y bajas, e interfaz con React + Tailwind. Aquí se valida contra lo que ya existe en Ecognia. **Se queda la
intención** (campañas seguras, medibles y legales). **Se corrige lo que choca con el proyecto** (§3).

## 2. Lo que ya existe y se reutiliza
| Pieza | Dónde | Cómo se usa en Email marketing |
|---|---|---|
| Correo SMTP con hasta 3 proveedores, cambio automático y cuotas | `api/modulos/comunicacion/` (`proveedores`, `enrutar`, `cupo`, `correo`), hub-1…hub-3 | La **cuota por proveedor** (`sistema.proveedores_uso`) sirve para el calentamiento del dominio y el tope diario. El cambio automático **no** se usa para marketing: una campaña nunca sale por Gmail ni por el SMTP de los avisos (§5) |
| Communication Hub en Configuraciones | `/configuracion/hub`, `configuracion/hub.ts` y `hub2.ts` | Aquí va la pestaña nueva «Dominios de envío». Mismo trato de secretos: nunca salen a la pantalla ni a la bitácora |
| Brevo (API Key y cuota) | hub-2 | Queda como opción de proveedor (§6) |
| Registro de envíos | `sistema.notificaciones_log` y el panel de envíos | Las campañas tienen su propia tabla. El panel de envíos suma el canal «Campañas» con su total |
| Variables `{nombre}`, `{centro}`… | `shared/src/plantillas.ts` (`VARIABLES_ENVIO`) y otras | **La misma sintaxis `{variable}`** en todo el CRM. No se mete `{{ }}` de Handlebars |
| Cola con `FOR UPDATE SKIP LOCKED` | `api/modulos/fiscal/ecf/envio.ts` (e-CF) | El mismo patrón para la cola de envíos en PostgreSQL (§4) |
| Cron por HTTP con `X-Cron-Key` | `/api/cron/agenda`, `/api/cron/padron` | Nuevo `/api/cron/correo` cada minuto: despacha un lote por llamada |
| `pg.ts` (`sel`/`uno`/`ej`/`tx`) detrás de PgBouncer en modo transacción | `apps/api/src/lib/pg.ts` | Ya cumple la regla del prompt: nada de estado de sesión; lo que va junto, en `tx` |
| `jose`, `zod`, `sanitize-html`, `nodemailer` | `apps/api` | Token de baja firmado, validación, limpieza del HTML de las plantillas |
| Quill, kit, `kit/graficas/` (2D · 3D con burbuja) | `apps/web` | Bloques de texto del editor; métricas con `BarrasEstado` (regla §1i) |
| Permisos `puede_*`, `segLog`, exportación con bitácora | `shared/src/permisos*`, `acceso/registro.ts` | Permisos nuevos (§7) y bitácora de cada campaña, envío, baja y exportación |
| Destinatarios | `clinico.pacientes.email`, `finanzas.contactos.correo` (clientes), contactos de Empresas, médicos | Fuentes de la audiencia, sin copiar sus datos: el envío guarda solo `origen`, `origen_id` y el correo |
| Plan legal | `docs/plan-soporte-legal.md` (sl-4: consentimiento de comunicaciones aparte y revocable) y el agente `asesor-legal` | **Requisito previo**: sin el consentimiento registrado no hay audiencia |

**Lo que falta (no existe hoy en ninguna tabla):** consentimiento de comunicaciones comerciales y su evidencia, lista de
supresión (bajas, rebotes, quejas), dominio de envío verificado, plantillas de campaña, campañas, envíos por destinatario,
eventos del proveedor, página pública de baja y la API de un proveedor masivo.

## 3. Validación del prompt, fase por fase
| Prompt | Veredicto | Por qué y qué se hace |
|---|---|---|
| **Multi-tenant con `tenant_id UUID` y RLS** | **Se cambia** | Ecognia es **una instalación por clínica**: no hay tabla `tenants`, los ids son `bigint` con `legacy_id` y nada en la base tiene `tenant_id`. Ponerlo solo en estas tablas no aísla nada y rompe la convención de `docs/postgres/plan.md`. Si Ecognia se vuelve SaaS para otras clínicas, es una decisión de **toda la base** (con su propio plan), no de un módulo (decisión 1) |
| `SET LOCAL` dentro de `BEGIN … COMMIT` | Se acepta, sin RLS | `pg.ts` ya trabaja así. Sin tenants no hay contexto que fijar |
| Tablas en inglés (`email_campaigns`…) | Se cambia | Esquema `comunicacion` (lo fija el plan del Hub), nombres en español, `timestamptz`, `deleted_at`, `bigint` |
| **BullMQ + Redis** | **Se aceptan los dos modos** (Carlos) | SmarterASP (IIS + iisnode) no corre Redis ni un worker siempre encendido. La tabla `envios` en PostgreSQL es siempre la cola oficial; el modo «cron» la despacha con `/api/cron/correo` y el modo «BullMQ» con un worker en un VPS. Se elige uno en Configuraciones (§4) |
| `IEmailProvider` con Resend o SES | Se acepta | `ProveedorMasivo`: `registrarDominio`, `verificarDominio`, `enviarLote`, `verificarWebhook`, `traducirEvento`. Adaptador principal según la decisión 2 |
| Handlebars o LiquidJS | Se cambia | Sintaxis `{variable}` del CRM, con los valores escapados. Si un día hacen falta condiciones, se usa LiquidJS, que no ejecuta código |
| Baja con JWT por `GET` en 1 clic | **Se corrige** | Los antivirus del correo abren los enlaces y darían de baja a la gente sin que lo pidan. `GET` muestra la página con el botón «Darme de baja»; `POST` la registra. La baja en 1 clic del buzón va con las cabeceras `List-Unsubscribe` y `List-Unsubscribe-Post: List-Unsubscribe=One-Click` (RFC 8058). El token es una firma HMAC con `jose`, sin el correo a la vista y sin vencimiento corto |
| Inserción en lotes de 500–1000 | Se acepta | `INSERT … SELECT` por lotes, nunca fila por fila (punto D4 de la auditoría final) |
| Webhook con firma | Se acepta | Además, **idempotente**: tabla de eventos con `UNIQUE (proveedor, evento_id)`. Un rebote duro o una queja van a supresión |
| React + **Tailwind** | Se cambia | El CRM no usa Tailwind: kit, `PestanasGoo`, `.ck-lista`, `Modal`, claro y oscuro, Personalizar, 240–1440 px |
| `react-email-editor` (Unlayer) | **No se usa** | Carga su editor desde los servidores de Unlayer (choca con la CSP), no sigue el kit ni el modo oscuro, y quitar su marca es de pago. Se usan el editor propio y GrapesJS (§6) |
| `segment_rules` libres | Se limita | Solo campos permitidos (§5). **Nada clínico** en campañas comerciales (plan del Hub, §4.F) |
| Métricas de aperturas | Se acepta con aviso | Apple Mail precarga las imágenes y los antivirus hacen clic: la apertura se muestra como **estimada** |

## 4. Arquitectura propuesta
- **Base** (migración nueva `sql/pg/NNN-comunicacion-email.sql`; el número se toma al crearla):
  - `comunicacion.consentimientos`: persona (`origen`, `origen_id`), canal, **finalidad** (`comercial` o `asistencial`),
    estado, evidencia (fecha, medio, versión del aviso, quién lo registró, IP).
  - `comunicacion.supresiones`: correo normalizado (`lower`), motivo (`baja`, `rebote_duro`, `queja`, `manual`), origen.
    `UNIQUE` por correo. Se consulta antes de cada lote.
  - `comunicacion.dominios_envio`: dominio, id en el proveedor, estado (`pendiente`, `verificado`, `fallido`), registros
    DNS (`jsonb`) y fecha de la última revisión.
  - `comunicacion.plantillas_email`: nombre, asunto, preencabezado, `formato` (`bloques` o `grapesjs`), diseño (`jsonb`),
    MJML, HTML y texto generados.
  - `comunicacion.suscripciones_pendientes`: autosuscripción con doble confirmación (correo, token, vence en 48 h, origen:
    QR, sitio web, portal, kiosco o pie de los avisos).
  - `comunicacion.campanas`: remitente, dominio, plantilla, audiencia (reglas `jsonb` y foto del conteo), estado
    (`borrador`, `programada`, `enviando`, `pausada`, `completada`, `cancelada`), fecha programada, totales y quién la aprobó.
  - `comunicacion.envios`: un renglón por destinatario y campaña (`UNIQUE (campana_id, correo)`), estado, intentos, próximo
    intento, id del proveedor (`UNIQUE`) y fechas de entrega, apertura y clic. Es la cola.
  - `comunicacion.eventos_proveedor`: evento crudo para la idempotencia y la auditoría.
- **API** `api/modulos/comunicacion/campanas/` (servicios) y rutas `app/api/campanas/[accion]` con `conAuth('puede_…')`.
  Públicas solo cuatro: `/api/correo/baja` (página y `POST`), `/api/correo/suscribir` (formulario y confirmación), ambas con
  límite de intentos y captcha, `/api/webhooks/correo` (firma) y la entrada de respuestas (cada respuesta es una baja, §5).
- **Despacho:** al confirmar, la campaña congela su lista en `envios`. Un lote se toma con `SKIP LOCKED` según el ritmo del
  proveedor, el calentamiento y el horario permitido. Se envía con la API por lotes del proveedor, se guarda el id y se
  reintenta con espera creciente (1, 5, 30 min, 2 h y después falla). Se puede pausar, reanudar y cancelar. Si algo falla,
  nada se pierde: el lote vuelve a la cola.
- **Dos modos de cola, sin conflicto** (`ColaEnvios`, ajuste `correo_cola_modo`):
  - **cron** (de fábrica, sirve en SmarterASP): `/api/cron/correo` cada minuto despacha un lote de máximo 25 s.
  - **BullMQ** (cuando haya VPS con Redis): la API solo avisa «hay lote» y un worker Node con BullMQ despacha. BullMQ aporta
    el ritmo fino, la concurrencia y el panel de trabajos.
  - No chocan porque **los dos leen la misma tabla con `SKIP LOCKED`**: aunque un día corrieran a la vez, un renglón nunca
    sale dos veces. Si Redis se cae, el cron sigue solo (el modo BullMQ deja el cron como respaldo). El costo: mantener y
    probar dos caminos (en el CI con un Redis de prueba).
- **Web** `apps/web/src/modulos/campanas/`, con `PestanasGoo`: Campañas · Plantillas · Audiencias · Bajas. Los dominios van
  en Configuraciones › Communication Hub, con el proveedor activo y el modo de la cola. Asistente de 4 pasos (remitente → audiencia → plantilla → revisar y programar,
  con envío de prueba). Métricas con `BarrasEstado` 2D · 3D y la tabla por contacto en `.ck-lista` con paginación.

## 5. Riesgos
### Legales (detalle, artículos y fuentes en [`legal/marco-email-marketing.md`](legal/marco-email-marketing.md); lo revisa un abogado)
1. **Ley 310-14 (antispam)**: «publicidad» en el asunto (art. 5), razón social, domicilio y correo en el pie, y una baja que
   funcione. Enviar sin eso es **delito**: prisión de 6 meses a 5 años y multa de hasta 200 salarios mínimos (art. 10).
   **Responder el correo cuenta como baja** (art. 7). La baja tiene que cortar antes de 5 días (art. 6); aquí es al instante.
2. **Ley 172-13**: consentimiento libre, expreso y aparte (arts. 5.4 y 6.7); para pacientes, «expreso y por escrito» porque
   es un dato de salud (art. 76). La baja de publicidad vale «en cualquier momento» (art. 71). Hay que avisar la transferencia
   al proveedor de EE. UU. (art. 80).
3. **Nada clínico** para segmentar ni en el contenido personalizado. Menores nunca (art. 79).
4. **Ley 42-01**: los servicios médicos no piden permiso de Salud Pública; promocionar **medicamentos o productos** sí (art. 109).
5. Reforma de la Ley 172-13 en curso: el consentimiento guarda la versión del texto.
### Entregabilidad
1. **Subdominio aparte para marketing** (por ejemplo `novedades.ecomedicc.do`): si una campaña cae en spam, no arrastra los
   recordatorios de citas.
2. SPF, DKIM y **DMARC alineados** (al menos `p=none` con informes): lo exigen Gmail y Yahoo desde 2024 y Microsoft desde
   mayo de 2025 a quien envía en volumen.
3. **Calentamiento:** un dominio nuevo empieza con unos 200 al día y duplica cada 2–3 días si los rebotes y las quejas van
   bien. Se hace con el tope de `cupo.ts`.
4. **Umbrales que pausan la campaña solos:** quejas por encima del 0,1 % o rebotes por encima del 2 %. Gmail castiga a partir
   del 0,3 % de spam.
5. Siempre con versión de texto, sin adjuntos, con las imágenes servidas desde el dominio de la clínica, con un dominio de
   seguimiento propio y un máximo de correos por persona al mes (decisión 11).
6. Correos con mala sintaxis o duplicados fuera antes de congelar la lista. Para medir: Google Postmaster Tools.
### Técnicos y de seguridad
- **XSS en plantillas:** el HTML se arma desde bloques en el servidor y se limpia con `sanitize-html`. Los valores de
  `{variable}` van escapados.
- **Envío doble:** `UNIQUE (campana_id, correo)`, cola con `SKIP LOCKED` y estado por renglón.
- **Webhook falso:** firma verificada (SNS de AWS o Svix de Resend) y rechazo de los eventos viejos.
- Secretos del proveedor como los del hub: nunca a la pantalla ni a la bitácora.
- Página de baja sin JS en línea (CSP) y con límite de intentos. Exportar audiencias o envíos queda en la bitácora.
- El cron cada minuto en iisnode: tope de tiempo por llamada (25 s) y lote chico; si el hosting no aguanta, VPS (decisión 3).

## 6. Recomendación de proveedor y librerías
**Proveedores** (precios del 29-nov-2026, se confirman en em-0):

| Proveedor | Costo aprox. | A favor | En contra |
|---|---|---|---|
| **Amazon SES** (recomendado) | US$0,10 por 1 000 correos; con 30 000 al mes, unos US$3 | El más barato. API de dominios (Easy DKIM), eventos por SNS, IP compartida con buena reputación y aviso de reputación | Cuenta de AWS; hay que pedir salir del «sandbox» explicando el uso (con el consentimiento listo, se aprueba); consola más técnica |
| **Resend** (alternativa) | Plan de correos por volumen, o plan de marketing por contactos (gratis hasta 1 000; US$40 con 5 000; US$80 con 10 000) | API muy simple, dominios por API, webhooks con firma, buen panel | Por contactos sale más caro. Sus «Broadcasts» piden subir los contactos a Resend: aquí se usaría su API de envío por lotes y los contactos se quedan en Ecognia |
| **Brevo** (ya configurado como SMTP) | Gratis 300 al día; planes desde unos US$9 al mes | Ya está en el hub, con su cuota | Los planes baratos ponen su logo; su API de marketing también quiere los contactos en Brevo. Mejor como respaldo de los avisos que como motor de campañas |

**Decidido (Carlos):** **SES es el principal**, y Resend y Brevo (por su API) quedan **configurables** con la misma interfaz
`ProveedorMasivo`. Se elige el activo en Configuraciones › Communication Hub, con sus claves secretas y su «Probar». Cada uno
con su propio dominio verificado y sus webhooks. Una campaña sale entera por un solo proveedor: si se cambia a mitad, lo que
falta sigue por el nuevo. Los avisos de citas siguen como están (SMTP y Brevo con el cambio automático de hub-3).

**Librerías:**
- `@aws-sdk/client-sesv2` (o `resend`) para el envío por lotes y los dominios.
- `mjml` para convertir los bloques en un HTML que se vea bien también en Outlook.
- `html-to-text` para la versión de texto.
- Se reutilizan `jose` (token de baja), `zod` (validación) y `sanitize-html` (limpieza).
- **Editor (decidido: los dos).** Se puede, y comparten todo lo de atrás: los dos terminan en MJML, el servidor genera el
  HTML y lo limpia, y usan las mismas variables, el asunto «Publicidad:» y el pie legal fijo.
  - **Propio de bloques** (de fábrica): piezas del kit (encabezado con logo, texto con Quill, imagen, botón, separador,
    2 columnas y el pie). Rápido, en claro y oscuro, y sirve en el celular.
  - **GrapesJS** (`grapesjs` + `grapesjs-mjml`, BSD, instalado en el proyecto, sin CDN): «Diseño libre» para arrastrar y
    soltar. Se carga solo al abrirlo (no pesa en el resto del CRM). Su panel se pinta con los colores del kit y el modo
    oscuro, pero **no será igual al kit** (excepción que Carlos aprueba en em-0). Es para escritorio; en celular se abre en
    vista previa.
  - Una plantilla de bloques se puede pasar a GrapesJS; **al revés no** (se duplica como diseño libre).
  - Ojo con la CSP: el lienzo de GrapesJS usa un iframe con estilos en línea; se prueba en em-4 sin abrir la CSP del resto.
- **Cola:** PostgreSQL (`SKIP LOCKED`) en los dos modos; para el modo BullMQ, `bullmq` + `ioredis` en el worker.
- **Gráficas:** `kit/graficas/`. **Sin** Tailwind ni `react-email-editor`.

## 7. Etapas
| Etapa | Contenido | Hecho cuando |
|---|---|---|
| **em-0** | El abogado responde L1–L6 (`legal/marco-email-marketing.md` §3). Ficha `docs/modulos/campanas.md`. Bocetos en `/kit`: lista, asistente, los dos editores, métricas, páginas de baja y de suscripción. Carlos aprueba la excepción de GrapesJS, abre la cuenta de AWS y averigua quién maneja el DNS (§8.5) | Carlos aprueba los bocetos y la ficha |
| **em-1** | Migración del esquema (§4) con índices y `deleted_at`. Permisos nuevos con su herencia: `puede_ver_campanas`, `puede_crear_campanas`, `puede_enviar_campanas`, `puede_gestionar_bajas`, `puede_exportar_campanas`; los dominios con `puede_cfg_notificaciones`. Menú y `registro.ts` | `npm run verificar` y `revisar-rutas` en verde |
| **em-2** | Consentimiento, suscripción y bajas. Casilla aparte en Pacientes, Contactos (clientes) y Empresas, con evidencia e historial. **Autosuscripción con doble confirmación**: formulario público, QR para recepción, enlace para el sitio web, el portal y el kiosco, y la invitación en el pie de los avisos. Página de baja (`GET` muestra, `POST` registra) y preferencias. Supresión manual y por CSV, con bitácora | Una baja impide cualquier envío comercial; una suscripción sin confirmar no cuenta |
| **em-3** | `ProveedorMasivo` con los adaptadores **SES** (principal), **Resend** y **Brevo**, elegibles en el Hub. Dominios de envío: alta, tabla de registros DNS para copiar, «Verificar» y estado. Webhooks con firma e idempotencia. **Entrada de respuestas**: cada respuesta da de baja y se reenvía a `info@ecomedicc.do` | Dominio verificado de verdad y un evento real recibido con cada proveedor configurado; nada simulado |
| **em-4** | Plantillas: editor de bloques y GrapesJS, variables `{nombre}`, `{centro}`…, prefijo «Publicidad:» y pie legal fijos, aviso si menciona medicamentos, vista previa en celular y escritorio, claro y oscuro, envío de prueba, duplicar y papelera | El correo de prueba llega igual a la vista previa en Gmail y Outlook, con los dos editores |
| **em-5** | Audiencias: pacientes, clientes de Contactos y contactos de Empresas (sin médicos referidores). Constructor con los campos permitidos, conteo en vivo, exclusiones automáticas (sin consentimiento, suprimidos, menores, sin correo, duplicados, tope de 4 al mes) y exportación con bitácora | El conteo cuadra con la lista congelada |
| **em-6** | Campañas y despacho: asistente, programar, confirmar escribiendo el total, cola en PostgreSQL con los **dos modos** (cron y BullMQ), calentamiento, horario de 8:00 a 19:00 de lunes a sábado, reintentos, pausar, reanudar, cancelar y pausa sola por umbrales | Campaña real a 3 correos de prueba en modo cron; el modo BullMQ probado con un Redis de prueba; reintento y cancelación probados |
| **em-7** | Métricas: tarjetas (enviados, entregados %, aperturas estimadas %, clics %, rebotes, quejas, bajas), `BarrasEstado` 2D · 3D por día y tabla por contacto. Canal «Campañas» en el panel de envíos y en el Dashboard | Las cifras cuadran con los eventos del proveedor |
| **em-8** | Cierre: auditores de seguridad, roles, UI, responsive, textos y rendimiento; Impeccable (`critique`, `audit`, `polish`); Playwright; `auditar-kit` sin ✗; ficha completa; pendientes de producción (DNS, cuenta de AWS y salida del sandbox, `CRON_SECRET`, y el VPS si se usa BullMQ) | Sin cabos sueltos (CLAUDE.md, regla del módulo completo) |

Después (fuera de este plan): automatizaciones recurrentes (cumpleaños, seguimientos) con el motor del Hub, y las
herramientas de Eco («crea una campaña», «¿cuántos correos enviamos?») con confirmación antes de cualquier envío masivo.

## 8. Decisiones de Carlos (29-nov-2026)
1. **Una instalación por clínica**, sin `tenant_id`.
2. **Amazon SES como principal**, con Resend y Brevo configurables (§6).
3. **Las dos colas**: PostgreSQL con el cron (de fábrica) y BullMQ con Redis cuando haya VPS. No chocan (§4).
4. **Los dos editores**: el propio de bloques y GrapesJS (§6). Falta aprobar en em-0 que el panel de GrapesJS no sea
   idéntico al kit.
5. **`novedades.ecomedicc.do`. El DNS está en SmarterASP** (panel › DNS del sitio; los servidores de nombres son
   `ns*.site4now.net`; lo comprobó Carlos el 28-nov). Lo que hay hoy en `ecomedicc.do`:
   - correo en **Microsoft 365 / Outlook** (MX, `autodiscover`, DKIM `selector1` y `selector2`);
   - **Brevo** verificado (DKIM `brevo1` y `brevo2` y su código);
   - un solo SPF (Outlook más otro `include`), que no se toca;
   - **DMARC `p=reject`** con informes a `admin@`. Al no tener `sp=`, **el subdominio hereda `reject`**: un correo de
     `novedades` sin DKIM alineado se rechaza. Por eso nada sale hasta que el dominio esté verificado en el proveedor;
   - un registro `A` comodín (`*`), que no estorba: los registros que se agreguen para `novedades` mandan sobre él.

   Lo que se agregará en em-3 (los valores exactos los da SES al registrar el dominio; se copian desde la tabla del Hub):
   - 3 `CNAME` de DKIM: `<clave>._domainkey.novedades` → `<clave>.dkim.amazonses.com`;
   - MAIL FROM propio `correo.novedades`: `MX 10 feedback-smtp.<región>.amazonses.com` y
     `TXT "v=spf1 include:amazonses.com ~all"`. Va aparte del SPF raíz, que no gasta más consultas;
   - `TXT _dmarc.novedades` con `p=reject` y los informes a `admin@` (lo mismo que hereda, pero explícito);
   - para leer las respuestas como baja: `MX novedades` → la entrada de correo de SES (`inbound-smtp.<región>.amazonaws.com`);
   - con Resend o Brevo, sus propios registros en el mismo subdominio (no chocan con los de SES).

   El `Reply-To` apunta a `respuestas@novedades.ecomedicc.do`. El sistema lo lee (baja automática) y lo reenvía a
   **`info@ecomedicc.do`** (Outlook; decidido por Carlos el 29-nov). BIMI (el logo en la bandeja) queda para después: pide un certificado de marca de pago.
6. **Pacientes de hoy:** no se les envía. Se les pide el permiso en la próxima visita y pueden **suscribirse solos** (QR,
   sitio web, portal, kiosco, invitación en el pie de los avisos) con doble confirmación, y darse de baja cuando quieran
   (em-2). *(«por médico de algo» se entendió como «por medio de algo».)*
7. **Audiencia:** pacientes, clientes de Contactos y contactos de Empresas. **No** los médicos referidores.
8. **Segmentación:** solo campos administrativos, nada clínico.
9. **Envío:** el permiso propio «Enviar campañas», sin segundo aprobador.
10. **Medición:** clics y aperturas, con las aperturas marcadas como «estimadas».
11. **Límites:** de 8:00 a 19:00, de lunes a sábado, y máximo 4 correos de marketing por persona al mes.
12. **Orden:** em-0 después del Dashboard y de sl-4.
13. **«Publicidad» en el asunto:** investigado a fondo (`legal/marco-email-marketing.md`). Lo exige la **Ley 310-14, art.
    5**, y saltárselo es delito (art. 10), así que va **siempre y sin opción de quitarlo**. Las preguntas que quedan para el
    abogado son L1–L6 de ese archivo.
