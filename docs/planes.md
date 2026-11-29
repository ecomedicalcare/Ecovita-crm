# Índice de planes (se lee cuando la ronda toca ese tema)

Sale de `CLAUDE.md` (28-nov-2026), para que no se cargue en cada mensaje. Cada línea es una **regla vigente**: se cumple
igual que si estuviera en `CLAUDE.md`. Antes de trabajar en un tema, lee su plan.

| Tema | Plan y regla |
|---|---|
| Configuraciones | 6 áreas + la pestaña Configuración del Communication Hub; las vistas de Certificados, PACS, Evaluación, Ítems… iguales al CRM. `docs/plan-configuracion.md` (versión 3) |
| Finanzas (Carlos, 24-nov) | Por rondas según `docs/plan-finanzas.md` (fin-1 … fin-12); cada sección de Configuraciones › Finanzas nace con el módulo que la usa |
| Nómina, Ponche y Honorarios | `docs/plan-nomina.md` (nom, pon y hon). Propuesta: se construye solo lo que Carlos apruebe; los parámetros legales van con vigencia, nunca en el código |
| Vendedor, sucursal e impresos B01/B02 y e-CF (27-nov) | `docs/plan-facturacion-sucursales.md` (fac-1 … fac-3). Una sola secuencia NCF para toda la empresa; el e-CF con la representación impresa de la DGII |
| Reportes | `docs/plan-reportes.md` (rep-1 … rep-7). Una pantalla con grupos; migra los clínicos del PHP y suma los comerciales y la conciliación de inventario; los contables se abren desde ahí, sin duplicarlos |
| Empresas / salud ocupacional | `docs/plan-empresas.md` (propuesta; se construye solo lo que Carlos apruebe) |
| taste-skill | `.claude/skills/design-taste-frontend` (v2.5.1). En el CRM solo se usa su criterio de movimiento, microinteracciones y anti-«hecho por IA»; sus reglas de sitios de empresa son solo para páginas públicas. Manda el kit |
| Módulos nuevos y rehechos | Facturación e-CF, Fiscal/DGII, perfil tributario, Ventas, Compras, Tesorería, Caja chica, Nómina, Reportes, Configuraciones en el menú, Compatibilidad PHP → Diagnóstico: siguen `docs/plan-modulos-nuevos.md`. Las capturas de otros sistemas que mande Carlos son referencia de funciones, nunca de diseño |
| Dashboard según el usuario (28-nov) | `docs/plan-dashboard.md` (dash-0 … dash-8): perfiles por rol, cada tarjeta con su permiso y la sección «Panel principal» en Gestionar usuario. Va antes de flu-3 y fin-10 |
| Lo ya migrado | Se vuelve a adaptar (Usuarios, Pacientes, Agenda…) cuando se construyan Facturación y el resto del plan |
| Documentos médicos | Recetas, Órdenes y referimientos, Certificados, Médico-legales, Plantillas, Vademécum y las pestañas Documentos y Vacunas de Historia clínica: `docs/plan-documentos-medicos.md` (menú en `packages/shared/src/menu-ecognia.ts`) |
| Base PostgreSQL (camino A) | Toda la base se migra a PostgreSQL ordenada según `docs/postgres/plan.md` (esquemas por área, `legacy_id`, `deleted_at`, auditoría única, `timestamptz`, PgBouncer). Hasta el corte, producción sigue en MySQL y el CRM PHP en uso |
| Revisión UI/UX clínica (25-nov) | Al terminar la migración y antes de Eco IA, según `docs/plan-revision-uiux-clinica.md` (primero se le muestra a Carlos); después, la prueba de ataque con Strix (`docs/pendientes-produccion.md` §5) |
| Asistente IA (Eco) | Al final de todo, según `docs/plan-asistente-ia.md`. Incluye la Recepcionista IA por WhatsApp (`docs/plan-recepcionista-ia.md`) y el modo Jarvis: IA propia, local y autónoma (`docs/plan-eco-jarvis.md`) |
| Communication Hub (último módulo) | Después de la migración y la IA central, según `docs/plan-communication-hub.md`. Eco = ECOMEDICC AI CORE; no se hace una segunda IA ni otra base |
| Email marketing (29-nov) | `docs/plan-email-marketing.md` (em-0 … em-8), parte A del Hub. Decisiones de Carlos en su §8; empieza después del Dashboard y de sl-4. Una instalación por clínica, SES (y Resend o Brevo configurables), cola PostgreSQL + BullMQ opcional, editor propio + GrapesJS, consentimiento aparte y nada clínico. Marco legal en `docs/legal/marco-email-marketing.md` (Ley 310-14: «Publicidad» en el asunto es obligatorio) |
| Desvincular del CRM viejo (29-nov) | `docs/plan-desvincular-crm.md` (des-0 … des-4): nada depende del PHP. Archivos en la carpeta propia `ecognia-archivos` (privada), imágenes sin `urlCrm()`, subir foto, firma y sello en Ecognia. Ecognia no usa mPDF. Va antes que la Papelera |
| Papelera (29-nov) | `docs/plan-papelera.md` (pap-0 … pap-4), desde cero: mini papelera de 24 h en cada módulo, Papelera general después; lo clínico y lo fiscal no se borran solos |
| Formas de entrar (29-nov) | `docs/plan-acceso.md` (acc-1 … acc-4): llaves de acceso (huella / Face ID / Windows Hello), Google y Microsoft; Apple opcional. Sin registro libre y sin JS de terceros |
| Centro de seguridad (29-nov) | `docs/plan-centro-seguridad.md` (seg-0 … seg-5): reemplaza «Compatibilidad PHP» y «Diagnóstico del sistema». Solo lee y avisa; los incidentes piden confirmación |
| Configuraciones › Inteligencia (29-nov) | `docs/plan-inteligencia.md` (int-1 … int-3): solo IA (Claude, Gemini y GPT, principal y respaldo, «cuánto me queda» de cada una); Eco queda para el final |
| Configuraciones › API e Integraciones (29-nov) | `docs/plan-integraciones.md` (api-0 … api-5): área 7. Catálogo de integraciones, claves de API con alcances, webhooks salientes (sin datos clínicos) y entrantes. No duplica el Hub ni el e-CF |
| Respaldos (29-nov) | `docs/plan-respaldos.md` (res-0 … res-3): 3-2-1, cifrados, cron diario de Ecognia, copia fuera del servidor y prueba mensual de restaurar |
| Panel financiero del PHP | No se migra (Carlos, 29-nov): lo cubre el Dashboard |
| Empresa al entrar (25-nov) | El usuario principal (superadmin dueño, no invitado) selecciona o crea la empresa al iniciar sesión (`/empresa`, datos de Mi empresa); los invitados no ven ese paso |
| Escritorio sin internet | `docs/plan-escritorio-offline.md` (Mac desde High Sierra y Windows, nodo local y sincronización). No se construye hasta que Carlos lo apruebe |
| POS e impresoras térmicas (26-nov) | `docs/plan-pos.md` (POS táctil aparte, solo claro, recibo en vivo, equipos sin conexión con subida automática) y `docs/plan-impresoras.md` (tickets 58/80 mm, USB directo, conector) |
| Auditoría con agentes de IA (26-nov) | Mientras sigue la migración, los agentes `auditor-*` de `.claude/agents/` auditan el CRM por etapas según `docs/plan-auditoria-agentes.md`. Solo leen; lo migrado se le muestra a Carlos antes de cambiarlo. Hallazgos en `docs/auditoria/` |
| Editores, impresos, collages, firmas y escaneo (28-nov) | `docs/plan-editores-impresos.md` (opt-1 … opt-6) con 4 agentes (`auditor-editor-pdf`, `auditor-collage`, `auditor-firmas`, `auditor-escaneo`). Primero auditan solo leyendo; editan solo lo que Carlos aprueba. No se ponen a auditar hasta que él lo diga |
| Soporte y Legal (28-nov) | `docs/plan-soporte-legal.md` (sl-0 … sl-6). El agente `asesor-legal` investiga las leyes dominicanas con su fuente y redacta los borradores en `docs/legal/`; nada se publica sin la revisión de un abogado |
| Auditoría del flujo lógico (26-nov) | Agenda, POS, Finanzas y el resto encajan sin duplicidad (cobros dobles, facturas repetidas, asientos de más o de menos); el POS agenda sola la cita con su fecha y hora exactas. Rondas flu-N con `auditor-flujos` según `docs/plan-auditoria-flujos.md` |
| Auditoría de la Agenda (27-nov) | Modal Nueva cita, cierre de caja, estilo de los modales y del panel lateral, y el flujo «paciente → factura sin cita», por rondas ag-1 … ag-6 según `docs/plan-auditoria-agenda.md` (lo migrado se le muestra a Carlos antes de cambiarlo) |
| Auditoría final (al terminar) | `docs/plan-auditoria-final.md`: los 15 puntos de seguridad; los fallos de carga (parcial, timeout, render-blocking, carga infinita, hidratación, FOUC); y el rendimiento de punta a punta D1–D5 (espera al servidor, JSON sin comprimir, HTML por visita, escritura fila por fila y cuello de botella), con `auditor-rendimiento` y `auditor-latencia`. Junto con ella, la auditoría por capas: `docs/plan-auditoria-crm-completo.md` (13 capas y 7 agentes, empezando por `auditor-funcional`) |
| Pendientes de producción | El `.env` del servidor se configura al final. Lo que falta poner y comprobar (APP_URL del QR, logo, firmas y sello en los PDF, CSP con el captcha real…) está en `docs/pendientes-produccion.md`. Agrega ahí lo nuevo |
