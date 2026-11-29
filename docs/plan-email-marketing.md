# Plan de Email marketing (Communication Hub, parte A)

> **Estado: propuesta (29-nov-2026).** No se construye nada hasta que Carlos responda las decisiones de la §8. Es la parte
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
| **BullMQ + Redis** | **Se cambia por ahora** | SmarterASP (IIS + iisnode) no corre Redis ni un worker siempre encendido: iisnode recicla el proceso. Se usa una **cola en PostgreSQL** (`SKIP LOCKED`) que despacha `/api/cron/correo`, detrás de una interfaz `ColaEnvios`. El día que haya VPS (lo pide el Hub para Eco y las automatizaciones), se cambia a BullMQ sin tocar el resto (decisión 3) |
| `IEmailProvider` con Resend o SES | Se acepta | `ProveedorMasivo`: `registrarDominio`, `verificarDominio`, `enviarLote`, `verificarWebhook`, `traducirEvento`. Adaptador principal según la decisión 2 |
| Handlebars o LiquidJS | Se cambia | Sintaxis `{variable}` del CRM, con los valores escapados. Si un día hacen falta condiciones, se usa LiquidJS, que no ejecuta código |
| Baja con JWT por `GET` en 1 clic | **Se corrige** | Los antivirus del correo abren los enlaces y darían de baja a la gente sin que lo pidan. `GET` muestra la página con el botón «Darme de baja»; `POST` la registra. La baja en 1 clic del buzón va con las cabeceras `List-Unsubscribe` y `List-Unsubscribe-Post: List-Unsubscribe=One-Click` (RFC 8058). El token es una firma HMAC con `jose`, sin el correo a la vista y sin vencimiento corto |
| Inserción en lotes de 500–1000 | Se acepta | `INSERT … SELECT` por lotes, nunca fila por fila (punto D4 de la auditoría final) |
| Webhook con firma | Se acepta | Además, **idempotente**: tabla de eventos con `UNIQUE (proveedor, evento_id)`. Un rebote duro o una queja van a supresión |
| React + **Tailwind** | Se cambia | El CRM no usa Tailwind: kit, `PestanasGoo`, `.ck-lista`, `Modal`, claro y oscuro, Personalizar, 240–1440 px |
| `react-email-editor` (Unlayer) | **No se recomienda** | Carga su editor desde los servidores de Unlayer (choca con la CSP), no sigue el kit ni el modo oscuro, y quitar su marca es de pago. Ver §6 |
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
  - `comunicacion.plantillas_email`: nombre, asunto, preencabezado, bloques (`jsonb`), HTML y texto generados.
  - `comunicacion.campanas`: remitente, dominio, plantilla, audiencia (reglas `jsonb` y foto del conteo), estado
    (`borrador`, `programada`, `enviando`, `pausada`, `completada`, `cancelada`), fecha programada, totales y quién la aprobó.
  - `comunicacion.envios`: un renglón por destinatario y campaña (`UNIQUE (campana_id, correo)`), estado, intentos, próximo
    intento, id del proveedor (`UNIQUE`) y fechas de entrega, apertura y clic. Es la cola.
  - `comunicacion.eventos_proveedor`: evento crudo para la idempotencia y la auditoría.
- **API** `api/modulos/comunicacion/campanas/` (servicios) y rutas `app/api/campanas/[accion]` con `conAuth('puede_…')`.
  Públicas solo dos: `/api/correo/baja` (página y `POST`, con límite de intentos) y `/api/webhooks/correo` (firma).
- **Despacho:** al confirmar, la campaña congela su lista en `envios`. Cada minuto, `/api/cron/correo` toma un lote con
  `SKIP LOCKED` según el ritmo del proveedor, el calentamiento y el horario permitido. Envía con la API por lotes del
  proveedor, guarda el id y reintenta con espera creciente (1, 5, 30 min, 2 h y después falla). Se puede pausar, reanudar y
  cancelar. Si el cron falla, nada se pierde: el lote vuelve a la cola.
- **Web** `apps/web/src/modulos/campanas/`, con `PestanasGoo`: Campañas · Plantillas · Audiencias · Bajas. Los dominios van
  en Configuraciones › Communication Hub. Asistente de 4 pasos (remitente → audiencia → plantilla → revisar y programar,
  con envío de prueba). Métricas con `BarrasEstado` 2D · 3D y la tabla por contacto en `.ck-lista` con paginación.

## 5. Riesgos
### Legales (los revisa `asesor-legal` y después un abogado; nada de esto es asesoría legal)
1. **Consentimiento expreso y aparte** (Ley 172-13; sl-4): la casilla de «recibir promociones» no puede venir marcada ni
   ir junto con el consentimiento clínico. Sin evidencia guardada no se envía.
2. **Ser paciente de una clínica ya es un dato de salud.** Por eso no se segmenta por estudios, diagnósticos, médico tratante
   ni «se hizo un Doppler». Campos permitidos: edad o rango, sexo, ciudad, fuente (paciente, cliente, empresa), fecha de
   alta y consentimiento.
3. **Pacientes de hoy sin consentimiento:** no entran. Pedirles permiso por correo ya es un correo comercial (decisión 6).
4. **Oposición y baja:** inmediata, gratis, en 1 clic, sin pedir que inicie sesión, y vale para siempre. Se respeta en menos
   de 48 h (exigencia de Gmail y Yahoo); aquí es al instante.
5. **Transferencia internacional:** SES y Resend procesan en EE. UU. Va en el aviso de privacidad (sl-2). Al proveedor solo
   le llegan el correo, el nombre y el contenido, nunca datos clínicos.
6. **Identificación:** remitente con la razón social, la dirección y la forma de darse de baja en el pie, que no se puede
   quitar. Una fuente (DLA Piper) dice que el asunto debe llevar «Publicidad»; **no está confirmado en el texto oficial**:
   lo verifica el abogado (decisión 13).
7. **Menores:** se excluyen siempre (`fecha_nacimiento` menor de 18 años o sin fecha).
8. **Reforma de la Ley 172-13** anunciada en noviembre de 2026: el consentimiento guarda la versión del aviso.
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

Recomiendo **SES como motor de campañas, en su propio subdominio**. Los avisos siguen como están (SMTP y Brevo con el cambio
automático de hub-3). Si Carlos prefiere no abrir una cuenta de AWS, Resend con la misma interfaz.

**Librerías:**
- `@aws-sdk/client-sesv2` (o `resend`) para el envío por lotes y los dominios.
- `mjml` para convertir los bloques en un HTML que se vea bien también en Outlook.
- `html-to-text` para la versión de texto.
- Se reutilizan `jose` (token de baja), `zod` (validación) y `sanitize-html` (limpieza).
- **Editor:** uno propio de bloques con piezas del kit: encabezado con logo, texto con Quill (ya está), imagen, botón,
  separador, 2 columnas y el pie legal fijo. Guarda JSON y el servidor genera el HTML con MJML. Así sigue el kit, el modo
  oscuro y la CSP, y no depende de terceros.
  - Alternativas, si Carlos quiere arrastrar y soltar libre: GrapesJS con `grapesjs-mjml` (BSD, se instala local, pero pesa
    y trae su propia interfaz) o Unlayer (de pago para quitar su marca, y carga desde su servidor).
- **Cola:** ninguna librería por ahora (PostgreSQL). Con VPS: `bullmq` + `ioredis`.
- **Gráficas:** `kit/graficas/`. **Sin** Tailwind ni `react-email-editor`.

## 7. Etapas
| Etapa | Contenido | Hecho cuando |
|---|---|---|
| **em-0** | Carlos responde la §8. `asesor-legal` revisa los artículos de la Ley 172-13 sobre consentimiento, oposición, publicidad y transferencias. Ficha de paridad `docs/modulos/campanas.md`. Bocetos en `/kit` (lista, asistente, editor, métricas, página de baja). Carlos abre la cuenta del proveedor | Carlos aprueba los bocetos y la ficha |
| **em-1** | Migración del esquema (§4) con índices y `deleted_at`. Permisos nuevos con su herencia: `puede_ver_campanas`, `puede_crear_campanas`, `puede_enviar_campanas`, `puede_gestionar_bajas`, `puede_exportar_campanas`; los dominios con `puede_cfg_notificaciones`. Menú y `registro.ts` | `npm run verificar` y `revisar-rutas` en verde |
| **em-2** | Consentimiento y bajas: casilla aparte en Pacientes, Contactos y Empresas, con evidencia e historial; página pública de baja (`GET` muestra, `POST` registra) y preferencias; supresión manual y por CSV, con bitácora | Una baja impide cualquier envío comercial a ese correo |
| **em-3** | `ProveedorMasivo` y su adaptador. Dominios de envío en el Hub: alta, tabla de registros DNS para copiar, «Verificar» y estado. Webhook con firma e idempotencia | Dominio verificado de verdad y un evento real recibido; nada simulado |
| **em-4** | Plantillas: editor de bloques, variables `{nombre}`, `{centro}`…, vista previa en celular y escritorio, claro y oscuro, envío de prueba, duplicar y papelera | El correo de prueba llega igual a la vista previa en Gmail y Outlook |
| **em-5** | Audiencias: constructor con los campos permitidos, conteo en vivo, exclusiones automáticas (sin consentimiento, suprimidos, menores, sin correo, duplicados) y exportación con bitácora | El conteo cuadra con la lista congelada |
| **em-6** | Campañas y despacho: asistente, programar, confirmar escribiendo el total, cola en PostgreSQL, `/api/cron/correo`, calentamiento, horario permitido, reintentos, pausar, reanudar, cancelar y pausa sola por umbrales | Campaña real a 3 correos de prueba, con reintento y cancelación probados |
| **em-7** | Métricas: tarjetas (enviados, entregados %, aperturas estimadas %, clics %, rebotes, quejas, bajas), `BarrasEstado` 2D · 3D por día y tabla por contacto. Canal «Campañas» en el panel de envíos y en el Dashboard | Las cifras cuadran con los eventos del proveedor |
| **em-8** | Cierre: auditores de seguridad, roles, UI, responsive, textos y rendimiento; Impeccable (`critique`, `audit`, `polish`); Playwright; `auditar-kit` sin ✗; ficha completa; pendientes de producción (DNS, cuenta, `CRON_SECRET`, sandbox) | Sin cabos sueltos (CLAUDE.md, regla del módulo completo) |

Después (fuera de este plan): automatizaciones recurrentes (cumpleaños, seguimientos) con el motor del Hub, y las
herramientas de Eco («crea una campaña», «¿cuántos correos enviamos?») con confirmación antes de cualquier envío masivo.

## 8. Decisiones para Carlos (todas juntas)
1. **¿Una instalación por clínica o SaaS para varias?** Recomiendo **una por clínica**, como hoy, sin `tenant_id`. Si quieres
   vender Ecognia a otras clínicas, se hace un plan aparte para toda la base.
2. **Proveedor:** **Amazon SES** (recomendado) · Resend · Brevo.
3. **Cola:** **PostgreSQL con el cron cada minuto** (recomendado, funciona en SmarterASP) · BullMQ + Redis (pide un VPS).
4. **Editor:** **propio de bloques con el kit y MJML** (recomendado) · GrapesJS · Unlayer.
5. **Subdominio de envío** (por ejemplo `novedades.ecomedicc.do`) y quién toca el DNS de `ecomedicc.do`.
6. **Pacientes de hoy sin consentimiento:** **no se les envía** (recomendado); se les pide en la próxima visita, en el
   kiosco o en el portal. La otra opción, un único correo pidiendo permiso, solo con el visto bueno del abogado.
7. **Fuentes de la audiencia:** pacientes, clientes de Contactos, contactos de Empresas, médicos referidores. ¿Cuáles?
8. **Segmentación:** ¿bastan los campos administrativos de la §5? Recomiendo **nada clínico**, ni la última visita.
9. **¿Quién envía?** Recomiendo un permiso propio, «Enviar campañas», y confirmar escribiendo el total. ¿Quieres además
   que un segundo usuario la apruebe?
10. **Seguimiento:** clics **sí**, aperturas **sí pero como «estimadas»** (recomendado) · apagado por privacidad.
11. **Límites:** de 8:00 a 19:00 (hora de Santo Domingo), de lunes a sábado, y **máximo 4 correos de marketing por persona
    al mes**. ¿Te sirven?
12. **Orden:** recomiendo terminar el Dashboard y hacer antes sl-4 (consentimiento). El resto del Hub sigue al final.
    ¿Adelantamos em-0 después del Dashboard?
13. **Asunto con «Publicidad»:** ¿se lo confirmamos al abogado y, mientras tanto, lo ponemos?
