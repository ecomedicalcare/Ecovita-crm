# Reglas para trabajar en este repo

- **Sesión nueva u otra cuenta: lee primero `docs/traspaso.md`** (qué es, con qué está hecho, dónde quedamos y cómo
  configurar Claude Code). Al empezar cada chat haz su **arranque (§4)**: los 3 repos, las skills, los agentes de IA y los
  conectores; coordina con la otra cuenta en «En curso». Al cerrar cada ronda, actualiza su sección «Dónde quedamos»; mientras trabajas, haz commit y
  push seguido y mantén su sección «En curso» (el límite de uso puede cortar la sesión: solo sobrevive lo que está en GitHub).
- Responde en español. Este repo (Ecovita-crm) es la migración a React + Next.js del CRM ECOMEDICC (PHP). La referencia
  del comportamiento actual es el repo `ecomedicalcare/carcopilator`: antes de migrar un módulo, lee su sección en
  `MAPA-CRM.md` y su código PHP/JS/CSS.
- **Skills del proyecto (regla de Carlos):** al empezar cada sesión, conéctate a `ecomedicalcare/ecovita-skills` (con
  `add_repo` si no está en la sesión) y lee todas sus skills; úsalas para migrar con criterio, mantener el diseño y resolver
  errores. Si una skill aplica a lo que estás haciendo, síguela (estas reglas mandan si chocan).
- **Diseño impecable (regla de Carlos):** la skill **Impeccable** (`ecovita-diseno@ecovita-skills`) se consulta SIEMPRE al
  migrar un módulo (`critique` + `audit` + `polish` antes de cerrarlo) y se usa para revisar los ya migrados. En lo ya
  migrado **primero se le muestra a Carlos** cada cambio propuesto (qué se ve hoy, qué cambiaría y por qué) y solo se aplica
  lo que apruebe. Mandan el kit y estas reglas. Proceso y avance: `docs/revision-impecable.md`.
- **CONDICIÓN OBLIGATORIA (Carlos): no se avanza al próximo módulo hasta que el actual esté migrado COMPLETO** —
  estilo, botones, JS, impresos (iguales al CRM y al tamaño de papel configurado), exportaciones, correos, todo, sin cabos
  sueltos; ningún botón queda abriendo el CRM. Ver `docs/flujo-migracion.md` §0.
- **Sigue `docs/flujo-migracion.md`** (es la regla de cada ronda): cada módulo se **reestructura** con la tecnología y el
  kit nuevos. **Se preservan todas sus funciones** (acciones, validaciones, cálculos, PDF, permisos, datos); **solo cambian
  el estilo y el orden de cada acción.** Lista de paridad en `docs/modulos/<clave>.md`: nada puede faltar.
- **Máximo 300 líneas por archivo.** Si crece, se divide (componentes, hooks, servicios, una sección por subcarpeta).
  `npm run limite-lineas` lo revisa y el PR queda en rojo si se pasa.
- La API usa **PostgreSQL** (desde pg-2, `docs/postgres/plan.md`): consultas con `sel`/`uno`/`ej` de `lib/pg.ts`, tablas
  nuevas o cambios solo con una migración nueva en `sql/pg/NNN-*.sql` (`node tools/sql-pg.mjs`). El MySQL del CRM se lee
  solo para la copia en /migracion: nunca se escribe en él. Lo borrado va con `deleted_at` (las listas lo excluyen).
- Mismos permisos que el PHP (`puede_*`, en `seguridad.usuario_permisos`; `superadmin` = todos): `conAuth('puede_…')` en cada
  endpoint y `permiso` en `apps/web/src/modulos/registro.ts`.
- **Diseño unificado (regla de Carlos):** todo el CRM usa el mismo kit; cada pieza (pestañas, botones, contenedores,
  tablas, modales…) se ve igual en todos los módulos y **solo cambia el color de acento del módulo**. Si un módulo del PHP
  tiene una variante distinta (p. ej. las pestañas de la Agenda), no se copia: se usa la pieza del kit. Ver
  `docs/flujo-migracion.md` §1b. Las pestañas son siempre `PestanasGoo` (estilo de Configuraciones).
- Imágenes del CRM (logos, fotos): mientras convivan se muestran desde `https://ecomedicc.do` con `urlCrm()` de
  `apps/web/src/lib/crm.ts`; no se copian.
- Diseño: la línea gráfica del CRM y `docs/guia-diseno-modulos.md` del repo PHP, siempre con el kit `apps/web/src/kit/`
  (nada de estilos sueltos): pestañas liquid, `ck-btn`, scroll sin barra nativa, nada que dependa del mouse en táctil,
  celular/tablet/escritorio, claro y oscuro.
- Ramas: nunca trabajar en `main` (= lo publicado). Cada ronda en `modulo/<clave>` con PR hacia `main`; al fusionar se
  despliega solo. Antes de cada commit: `npm run verificar`. Al terminar un módulo, actualiza `docs/modulos/README.md`.
- Antes de cada ronda, trae lo último del CRM (`git pull` en carcopilator) y vuelve a correr `tools/extraer-*.mjs`:
  el CRM sigue cambiando mientras se migra.
- Nunca subas `.env`, claves, SQL con datos ni nada de pacientes. Para desarrollo, una base con datos ficticios.
- **Configuraciones:** 6 áreas + la pestaña Configuración del Communication Hub; las vistas de Certificados, PACS, Evaluación, Ítems… iguales al CRM. Ver `docs/plan-configuracion.md` (versión 3).
- **Finanzas (Carlos, 24-nov-2026):** se construye por rondas según `docs/plan-finanzas.md` (fin-1 … fin-12); cada sección de
  Configuraciones › Finanzas nace con el módulo que la usa.
- **Nómina, Ponche y Honorarios médicos:** el plan es `docs/plan-nomina.md` (nom, pon y hon; propuesta: se construye solo lo que Carlos apruebe;
  parámetros legales con vigencia, nunca en el código).
- **Vendedor, sucursal e impresos B01/B02 y e-CF (Carlos, 27-nov-2026):** `docs/plan-facturacion-sucursales.md` (fac-1 … fac-3;
  una sola secuencia NCF para toda la empresa; el e-CF con la representación impresa de la DGII).
- **Reportes (reestructurado):** `docs/plan-reportes.md` (rep-1 … rep-7: una pantalla con grupos; migra los reportes clínicos
  del PHP y suma comerciales y conciliación de inventario; los contables se abren desde ahí, sin duplicarlos).
- **Dashboard según el usuario (Carlos, 28-nov-2026):** `docs/plan-dashboard.md` (dash-0 … dash-8: perfiles por rol, cada
  tarjeta con su permiso, sección «Panel principal» en Gestionar usuario; va antes de flu-3 y fin-10).
- **Gráficas 2D con su vista 3D (Carlos, 28-nov-2026):** toda gráfica de barras o mapa de calor del CRM lleva `Alternar`
  **2D · 3D** y la **burbuja de estado** (fijada en el pico; al tocar, pasar o con teclado en las demás). Líneas y donas
  siguen en 2D. Piezas del kit `kit/graficas/` y `docs/flujo-migracion.md` §1i.
- **Empresas / salud ocupacional:** el plan es `docs/plan-empresas.md` (propuesta; se construye solo lo que Carlos apruebe).
- **taste-skill** (`.claude/skills/design-taste-frontend`, v2.5.1): en el CRM solo se usa su criterio de movimiento,
  microinteracciones y anti-«hecho por IA»; sus reglas de sitios de empresa son solo para páginas públicas. Manda el kit.
- **Módulos nuevos y rehechos** (Facturación e-CF, Fiscal/DGII, perfil tributario, Ventas, Compras, Tesorería, Caja chica,
  Nómina, Reportes, Configuraciones en el menú, Compatibilidad PHP → Diagnóstico): siguen `docs/plan-modulos-nuevos.md`.
  Las capturas de otros sistemas que mande Carlos son referencia de funciones, nunca de diseño.
- **Seguridad (auditoría):** cada módulo cumple la lista de `docs/seguridad.md` (permiso por ruta y acción, exportaciones en la
  bitácora, sin JS en línea por la CSP, archivos clínicos y firmas nunca públicos). `npm run revisar-rutas` lo revisa en el CI.
- **No se replican los errores del CRM PHP:** cada migración corrige y optimiza lo que esté mal (y lo anota en la ficha).
- **Estética:** secciones separadas (filtros → pestañas → contenido), sin cajas dentro de cajas; `PestanasGoo` para navegar
  secciones (3 o más), `Alternar` para 2–3 opciones dentro de una tarjeta o modal (sin contenedor a lo ancho); scroll
  sutil en todo. Ver `docs/flujo-migracion.md` §1c–1e.
- **Listas y pestañas iguales en todo el CRM (Carlos, 18-nov-2026):** pestañas con el texto centrado como la Agenda; nada
  pegado (`ck-apilado`); toda tabla es la de Órdenes (`.ck-lista` + `.ck-filas`, con título «Acciones»); paginación siempre
  la del kit dentro de la lista; textos y campos alineados en cada fila. Ver `docs/flujo-migracion.md` §1d.
- **Auto responsive en cada componente (Carlos, 19-nov-2026):** botones, textos, contenedores, tablas y barras se ajustan
  solos en 240–1440 px, también en equipos ultra pequeños de menos de 300 px (kit `10-responsive.css`); criterios y verificación (`tools/qa-responsive.cjs`) en
  `docs/flujo-migracion.md` §1g. Skills de diseño: `ecovita-diseno` (Impeccable), `ecovita-frontend` (Frontend Stack) y
  `ecovita-uiux` (UI UX Pro Max: criterio de componentes y estilo; manda el kit, sin `--persist`).
- **Nada cortado, nada que se ensanche (Carlos, 25-nov-2026):** al crear o reestructurar cualquier pieza (pestaña, botón,
  chip, contenedor, tarjeta, selección activa), el texto nunca se corta ni se superpone y el contenedor nunca se sale ni
  ensancha la página: se ajusta al contenido o pasa a fila deslizable/varias líneas, en 240–1440 px, claro y oscuro. Se
  comprueba con captura en celular, tablet y escritorio antes de cerrar (`tools/qa-responsive.cjs`).
- **Cada módulo cumple con las piezas del kit (Carlos, 19-nov-2026):** el módulo demostración `/kit` es la referencia;
  `npm run auditar-kit` escribe `docs/auditoria-kit.md` y ningún módulo se cierra con ✗. Ver `docs/flujo-migracion.md` §1h.
- **Todo se adapta a Personalizar** (paleta, vidrio, densidad, contenedor, claro/oscuro): acento con `var(--ck-acc)` o
  `usePaleta()`, nunca un color fijo de módulo (solo los semánticos); contenedores con `ck-card`/`.ck-vidrio`. Ver
  `docs/flujo-migracion.md` §1f.
- **Lo ya migrado se vuelve a adaptar** (Usuarios, Pacientes, Agenda…) cuando se construyan Facturación y el resto del plan.
- **Documentos médicos** (Recetas, Órdenes y referimientos, Certificados, Médico-legales, Plantillas, Vademécum y las
  pestañas Documentos y Vacunas de Historia clínica): siguen `docs/plan-documentos-medicos.md` (menú en
  `packages/shared/src/menu-ecognia.ts`).
- **Base PostgreSQL** (decisión de Carlos, camino A): toda la base se migra a PostgreSQL ordenada según
  `docs/postgres/plan.md` (esquemas por área, `legacy_id`, `deleted_at`, auditoría única, `timestamptz`, PgBouncer).
  Hasta el corte, producción sigue en MySQL y el CRM PHP en uso.
- **Revisión UI/UX clínica (Carlos, 25-nov-2026):** al terminar la migración y antes de Eco IA, según
  `docs/plan-revision-uiux-clinica.md` (primero se le muestra a Carlos); después, la prueba de ataque con Strix
  (`docs/pendientes-produccion.md` §5).
- **Asistente IA (Eco):** al final de todo, según `docs/plan-asistente-ia.md` (incluye la Recepcionista IA por WhatsApp,
  `docs/plan-recepcionista-ia.md`, y el modo Jarvis: IA propia, local y autónoma, `docs/plan-eco-jarvis.md`).
- **Communication Hub (último módulo):** después de terminar la migración y la IA central, según
  `docs/plan-communication-hub.md` (Eco = ECOMEDICC AI CORE; no se hace una segunda IA ni otra base).
- **Empresa al entrar (Carlos, 25-nov-2026):** el usuario principal (superadmin dueño, no invitado) selecciona o crea la
  empresa al iniciar sesión (`/empresa`, datos de Mi empresa); los invitados no ven ese paso.
- **Escritorio sin internet (plan a futuro):** `docs/plan-escritorio-offline.md` (Mac desde High Sierra y Windows, nodo
  local y sincronización); no se construye hasta que Carlos lo apruebe.
- **POS e impresoras térmicas (Carlos, 26-nov-2026):** `docs/plan-pos.md` (POS táctil aparte, solo claro, recibo en vivo,
  equipos sin conexión con subida automática) y `docs/plan-impresoras.md` (tickets 58/80 mm, USB directo, conector).
- **Auditoría con agentes de IA (Carlos, 26-nov-2026):** mientras sigue la migración, los agentes `auditor-*` de
  `.claude/agents/` auditan todo el CRM por etapas según `docs/plan-auditoria-agentes.md` (solo leen; lo migrado se le muestra a
  Carlos antes de cambiarlo). Hallazgos en `docs/auditoria/`.
- **Editores, impresos, collages, firmas y escaneo (Carlos, 28-nov-2026):** plan de optimización en
  `docs/plan-editores-impresos.md` (opt-1 … opt-6) con 4 agentes especializados (`auditor-editor-pdf`, `auditor-collage`,
  `auditor-firmas`, `auditor-escaneo`). Primero auditan solo leyendo; editan solo lo que Carlos aprueba. No se ponen a auditar
  hasta que él lo diga.
- **Soporte y Legal (Carlos, 28-nov-2026):** `docs/plan-soporte-legal.md` (sl-0 … sl-6: Centro de ayuda optimizado y
  páginas legales con versiones, aceptación, derechos ARCO y conservación). El agente `asesor-legal` investiga las leyes
  dominicanas con su fuente y redacta los borradores en `docs/legal/`; nada se publica sin la revisión de un abogado.
- **Auditoría del flujo lógico (Carlos, 26-nov-2026):** Agenda, POS, Finanzas y el resto deben encajar sin duplicidad
  (cobros dobles, facturas repetidas, asientos de más o de menos); el POS agenda sola la cita con su fecha y hora exactas.
  Se audita por rondas flu-N con el agente `auditor-flujos` según `docs/plan-auditoria-flujos.md`, tras los arreglos de las
  etapas 0–1 y pos-3.
- **Auditoría de la Agenda (Carlos, 27-nov-2026):** modal Nueva cita, cierre de caja, estilo y parámetros de los modales
  y del panel lateral, y el flujo «paciente → factura sin cita», por rondas ag-1 … ag-6 según `docs/plan-auditoria-agenda.md`
  (lo ya migrado se le muestra a Carlos antes de cambiarlo).
- **Auditoría final (al terminar la migración):** `docs/plan-auditoria-final.md` (los 15 puntos de seguridad, los fallos
  de carga: parcial, timeout, render-blocking, carga infinita, hidratación, FOUC; y el rendimiento de punta a punta D1–D5:
  espera al servidor, JSON sin comprimir, HTML por visita, escritura fila por fila y cuello de botella, con
  `auditor-rendimiento` y `auditor-latencia`).
  Junto con ella, la **auditoría del CRM completo por capas** (`docs/plan-auditoria-crm-completo.md`: 13 capas y 7 agentes
  nuevos, empezando por `auditor-funcional`).
- **Pendientes de producción:** el `.env` del servidor se configura al final; lo que falta poner y comprobar (APP_URL del QR,
  logo/firmas/sello en los PDF, CSP con el captcha real…) está en `docs/pendientes-produccion.md`. Agrega ahí lo nuevo.
