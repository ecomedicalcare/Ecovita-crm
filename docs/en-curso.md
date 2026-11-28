# En curso · trabajo a medias

Lo que está abierto ahora mismo (rama, PR, qué falta). **Se actualiza en cada push**; al cerrar la ronda se vacía y su resumen pasa a [`memoria.md`](memoria.md). Si hay dos cuentas trabajando, coordinen aquí.

## Si el límite de uso corta la sesión (en cualquiera de las dos cuentas)
La IA que retome no ve la conversación anterior: solo lo que esté **subido a GitHub**. Por eso, quien esté trabajando:
1. **Hace commit y push seguido** a su rama (aunque la ronda no esté terminada; con `npm run verificar` en verde), con
   mensajes que digan qué quedó hecho y qué falta. Nada importante se queda solo en la máquina o en el chat.
2. **Mantiene al día la sección «En curso»** de abajo en cada push: rama, PR, qué está hecho, qué falta, decisiones
   tomadas con Carlos y cualquier dato de prueba necesario (ficticio).
3. Al cerrar la ronda: fusiona el PR (CI en verde), vacía «En curso» y mueve el resumen a «Dónde quedamos».

Para retomar, decirle a la IA: «lee `docs/traspaso.md`, revisa `git log` de `main` y de las ramas `claude/*` y los PR
abiertos, y continúa donde quedó». Con eso basta: la rama y el PR guardan el código; este archivo, el contexto.

### En curso
- **Cuenta `stoic-ritchie` · Dashboard (28-nov):** rama `claude/stoic-ritchie-boau0v`.
  - **dash-0 hecho:** ficha `docs/modulos/dashboard.md` y bocetos con piezas reales del kit y datos ficticios en `/kit` ›
    «Boceto · Dashboard» (`modulos/kit/boceto-dash/`, prefijo CSS `bd-`): Vista general, Mi consulta, burbuja, barras
    2D/3D, mapa de calor 2D/3D y Gestionar usuario › Panel principal. Capturas con
    `capturar.cjs` (Playwright, sirve `apps/web/dist` y simula la API con un superadmin ficticio).
  - Carlos (28-nov): «cuando termines puedes proceder con la creación» → se siguió con la construcción.
  - **dash-1 hecho:** `kit/graficas/` (`TarjetaGrafica`, `BarrasEstado`, `MapaCalor`, `BurbujaEstado`, `ConmutadorVista`,
    `useVista3D`; `Grafica` de Chart.js subió de Reportes), estilos `20-graficas.css`, muestra en `/kit` › «Gráficas 2D · 3D»
    y criterio «Gráficas 3D» en `npm run auditar-kit` (los ✗ que marca son la lista de dash-7). El boceto ya usa estas piezas.
  - **dash-2 hecho:** `GET /api/dashboard/datos?rango=&desde=&hasta=&vista=` (`api/modulos/tablero/`, tipos en
    `shared/src/dashboard.ts`).
    - Cada bloque (Agenda, Dinero, Módulos) solo con su permiso (`PERMISOS_BLOQUE_DASH`).
    - Los bloques van en paralelo, con tope de 8 s y caché de 60 s (10 min si el período ya cerró). Si uno falla, sale
      `{ ok: false }` y los demás se ven. Server-Timing por bloque.
    - Reusa `bloqueCitas` y `bloqueFinanzas` de Reportes: misma cifra en los dos lados.
    - Lo nuevo: puntos de la gráfica con barra fantasma, desglose y médicos para la burbuja, días fuera de lo normal
      (más de 2 desviaciones contra las 12 semanas previas), hoy y próximas 8, inasistencia, cobrado hoy contra ayer,
      disponible y proyectado, los KPIs de los 10 módulos del PHP (una consulta agregada por módulo) y las alertas.
    - Permisos nuevos en `PERMISOS_ECOGNIA`: `puede_dashboard_ver_como` (hereda de «Configurar sistema») y
      `puede_personalizar_dashboard` (hereda de «Ver dashboard»).
    - Probado con usuarios simulados por rol (superadmin, recepción, médico, contabilidad, sin permisos): cada uno recibe
      solo lo suyo. Script de prueba con esbuild y datos ficticios, fuera del repo.
  - **dash-3 hecho (primera versión):** la pantalla `/` (`modulos/inicio/`, hoja `kit/estilos/modulos/dashboard*.css`,
    prefijo `dsh-`).
    - Cabecera fija: saludo, perfil, período (PestanasGoo; «Más» con mes anterior, trimestre y personalizado), modo privado,
      Nueva cita, menú ⋯ (actualizar, CSV con bitácora en `POST /api/dashboard/exportar`, imprimir) y «Ver como».
    - Frase de estado por reglas, lo urgente (las alertas), accesos del perfil (Dock), pulso, citas por día
      (`BarrasEstado`) + Hoy, mapa de calor (`MapaCalor`), Explorar y Tus módulos con su detalle.
    - El orden de las secciones sale del perfil. Sin «Ver dashboard» se ve solo el saludo y los accesos.
    - Esqueleto, fallo por bloque con «Reintentar» y aviso «No hay información».
    - Se retiró el boceto de `/kit`.
    - La Agenda acepta `?dia=AAAA-MM-DD` (el botón de la burbuja).
    - Probado con la respuesta real de la API (base local, datos ficticios) servida a la web compilada: superadmin,
      recepción y sin permisos, en 375/768/1280, claro y oscuro. Nada se sale y no hay errores de consola.
      `auditar-kit`: inicio 100 %.
  - **dash-3 · paridad y módulos de Ecognia** (Carlos, 28-nov: «el dashboard debe estar conectado a los módulos de
    Ecognia, por ejemplo ARS, contabilidad, inventario, PACS, evaluación médica, historia clínica»):
    - «Tus módulos» suma ARS, Ventas, Compras, Inventario, Contabilidad, Historia clínica y Tareas
      (`api/modulos/tablero/conectados.ts`), cada uno con el permiso con el que se entra al módulo. Cuando el módulo ya
      tiene su resumen, se usa ese mismo: `antiguedad` de ARS, `resumenInv`, `resumenCtb` y el resumen de Tareas.
    - Sus avisos entran a «Lo urgente»: insumos agotados, bajo el mínimo y vencidos; ARS con más de 90 días; facturas
      vencidas de clientes y de proveedores; consultas sin cerrar; tareas vencidas.
    - Gráficas: menú ⋯ de cada una (barras o líneas, ver como tabla, ampliar, descargar imagen). La principal alterna
      «Citas · Dinero» (el flujo de efectivo del PHP; el perfil Finanzas arranca en Dinero). Lectura rápida del mapa de
      calor.
    - En tablet y escritorio, «Tus módulos» es una cuadrícula.

    - dash-6 (resto): alertas por umbral (necesitan el Communication Hub) y envío programado (necesita el motor de rep-7).
    - dash-8: agentes de cierre.
    - Pendientes de dash-3: «Hay datos nuevos · Congelar», la lectura rápida del mapa de calor, el bullet chart con la meta
      (espera las metas de Configuraciones › Clínica) y la vista sin conexión con la última foto.
- **Cuenta `dreamy-johnson` (28-nov):**
  - **Agenda y Seguros cerrados:**
    - plan de la Agenda ag-1 … ag-6 y R1–R3 (#221);
    - Seguros fin-9a … fin-9e (#222, migraciones por la **077**);
    - auditoría final D1–D5 (#220).
  - **Sigue en un chat nuevo · Dashboard dash-0** (`docs/plan-dashboard.md`, aprobado con las 10 decisiones). Rama
    `modulo/dashboard`. Luego flu-3 y fin-10.
- **Cuenta `claude/relaxed-keller-yc5vcs` · Vendedor, sucursal e impresos (Carlos, 27-nov):**
  `docs/plan-facturacion-sucursales.md`.
  - fac-1, fac-2 y fac-3 hechas (migración **076**): sucursales, tipos de vendedor y vendedores en Configuraciones ›
    Finanzas; vendedor y sucursal en Ventas, POS y el cobro de la Agenda; el impreso e-CF como la DGII; el B01/B02 con
    firmas y sello «Recibo pagado»; el QR con FechaFirma en `%20`.
  - Esperando a Carlos: el arreglo de la pieza `Tarjeta` a 375 px.
  - Configuraciones acomodado en cada resolución (#213, aprobado por Carlos).
  - **rep-3 hecha** (Reportes › Inventario: conciliación almacén contra contabilidad, sin migración).
  - rep-3 fusionada (#214).
  - **Plan de editores, impresos, collages, firmas y escaneo** (`docs/plan-editores-impresos.md`) y 4 agentes nuevos en
    `.claude/agents/`. Esperando las decisiones de Carlos (§5); no se audita hasta que él lo diga.
  - **Plan de Soporte y Legal** (`docs/plan-soporte-legal.md`) y agente `asesor-legal`. Esperando las decisiones de Carlos (§5).
  - **rep-4 hecha** (Reportes › Producción y caja, sin migración).
  - **rep-5 hecha** (Reportes › Contables y fiscales; arreglado el error 500 del reporte ITBIS de Contabilidad).
  - **Sigue:** rep-6 (ARS y RR. HH., cuando existan) y rep-7 (envío programado), según diga Carlos.
- **Cuenta `claude/relaxed-keller-yc5vcs` · Reportes reestructurado** (Carlos, 27-nov: «sigue» con Reportes primero; después
  Nómina): `docs/plan-reportes.md`.
  - **Hecho:**
    - rep-1, la migración de los reportes del CRM: las 5 pestañas, el Excel y el PDF; ingresos = lo cobrado;
    - rep-2, los comerciales: ventas, compras, por cliente, por proveedor, productos y antigüedad.

    Ficha en `docs/modulos/reportes.md`.
  - **Sigue:** rep-3 (conciliación de inventario).
  - Solo lee Agenda, Ventas e Inventario: no choca con la otra cuenta.
  - Nómina espera los datos de Carlos (`docs/plan-nomina.md` §8).
- **Plan de auditoría de la Agenda y luego flu-3 — lo continúa la otra cuenta** (Carlos, 27-nov: «actualiza el traspaso;
  continúo en la otra cuenta»). Plan: `docs/plan-auditoria-agenda.md`, rondas ag-1 … ag-6; después **flu-3 · Inventario**.
  El plan del CRM completo por capas (`docs/plan-auditoria-crm-completo.md`) queda para el final de la migración.
  - **Hecho en `main`:** ag-4 y ag-2 completo (ver «Dónde quedamos», 27-nov (5)). Rama de trabajo de la cuenta anterior:
    `claude/relaxed-keller-yc5vcs`, al día con `main` y sin cambios pendientes.
  - **Orden que eligió Carlos:** ag-4 ✓ → ag-2 ✓ → **ag-1** → ag-3 → ag-5 → ag-6 → flu-3.
  - **Lo que sigue: ag-1, el modal «Nueva cita».** Carlos ya eligió qué funciones quiere (`docs/plan-auditoria-agenda.md`
    §3 y §7):
    - §3.1: paciente nuevo dentro del modal;
    - §3.4: ARS (seguro), con cobertura y autorización;
    - §3.7: recursos (sala o equipo);
    - §3.8: horario del médico, feriados y «primer hueco libre»;
    - §3.9: citas repetidas.
    Primero `auditor-flujos` y `auditor-ui` auditan el modal (solo leen) y el informe va en `docs/auditoria/agenda-1-*.md`.
    Lo visible de lo ya migrado se le muestra a Carlos con capturas antes de aplicarlo.
  - **Decisiones vigentes de Carlos (27-nov)**, detalle en `docs/auditoria/agenda-2-cierre.md` y
    `docs/auditoria/flujo-4-sin-cita.md`:
    - Manda el cierre de Ventas. El recibo de cierre de la Agenda usa el mismo total: Agenda, Ventas y POS, por
      movimiento y con la parte de cada médico.
    - El turno se abre sobre una caja física y todo el efectivo entra a ella. Caja obligatoria por defecto.
    - «Supervisar caja» es un permiso propio de Ecognia (hereda de «Anular facturas»). **No se toca el CRM PHP** (Carlos:
      «no tienes que agregar ni modificar nada del php»).
    - Los montos por médico piden «Ver facturas».
    - La cita se agenda sola al facturar un ítem con «Se agenda»: completada, y cancelada o pendiente si se anula la
      factura.
  - **Pendiente de H14:** al cobrar en la Agenda todavía se elige el tipo de pago de Contabilidad (`metodoDe` lo traduce).
    Unir los dos catálogos queda para cuando se rehaga Configuraciones › Finanzas.
  - **Cómo se trabaja** (como en flu-1, flu-2 y ag-2):
    1. el agente audita (solo lee) y su informe va en `docs/auditoria/`;
    2. lo visible se le muestra a Carlos con capturas en 375 y 1280 px, claro y oscuro;
    3. lo que toca dinero se prueba por la API con datos ficticios y `tools/cuadre.sql`:
       - van en 0 todas las consultas menos las informativas (C22, C24, C42, C64, C67);
       - C13 y C59 tienen datos viejos de prueba;
    4. un PR por ronda, fusionado en verde; después la rama se rehace desde `main` con
       `git merge -s ours origin/<rama>` (el force-push está bloqueado).
  - **Datos de prueba locales** (todos ficticios, solo en la base `ecodev`):
    - usuarios: `prueba` / `Prueba-2026!` (superadmin) y `supervisora` / `Recibe-2026!` (cajera sin «Supervisar caja»,
      para probar el cierre ciego y «quién recibe»);
    - cajas físicas: «Caja recepción» (id 1) y «Caja consultorio (prueba)».
    - La configuración se guarda en caché 60 s: después de cambiarla por SQL, esperar o reiniciar la API.
  - **Producción:** aplicar las migraciones **054 a 067** en orden (`docs/pendientes-produccion.md`). La 064 enciende
    «caja obligatoria»; con la 066 el efectivo entra al saldo de la caja chica: el contador revisa que cada caja tenga su
    cuenta contable y que su saldo incluya el fondo.
  - **Ojo al tocar Ventas:**
    - la nota de crédito y el ANECF ya están en `main` (#183);
    - el saldo de una factura es `total − acreditado − pagado`;
    - una nota total de una factura de cita reabre la cita (`ventas/notaCita.ts`);
    - el efectivo del turno pasa por `ventas/cajaFisica.ts`;
    - lo esperado se calcula con `esperadoCaja` (shared).
- **Cuenta `claude/dreamy-johnson-dxx31y`:** flu-2 terminada (#182 y #183). **flu-3 va después del plan de la Agenda** (Carlos,
  27-nov), en la cuenta que lo continúe. Lo que sigue es la referencia de flu-3:
  (`docs/plan-auditoria-flujos.md` §5, agente `auditor-flujos`, invariante I7):
  - consumo por cita, por POS y por salida, y su devolución (ya incluye la devolución por nota de crédito);
  - lotes FEFO;
  - órdenes de compra → recepción.

  El informe va en `docs/auditoria/flujo-3-inventario.md`. Mientras una cuenta trabaja Agenda e Inventario, la otra no los toca.
- **Nota de crédito y DGII:** completo. Las 3 propuestas de la investigación de la DGII se hicieron (migración **062**,
  `docs/auditoria/flujo-2-anulaciones.md`). El 607/608 (fin-10) debe incluir las notas de crédito y los ANECF.
- **Prueba local con e-CF:** certificado `.p12` ficticio hecho con `openssl` y `node tools/simulador-dgii.mjs 4500`
  (`RECHAZAR=1` rechaza todo; `CORTAR=1` recibe el e-CF y corta la conexión).
  Configuración: `ecf_url_base` = `ecf_url_fc` = `http://localhost:4500`, `clinic_rnc` = 131000002 (RNC ficticio válido) y
  `ecf_modo` = electronico. La API guarda `sistema.configuracion` en caché: después de cambiarla por SQL hay que
  reiniciar `next dev`.
- **Para el final (Carlos, 26-nov):** revisar el responsive de **todos** los módulos con el menú lateral abierto y cerrado
  (`tools/qa-responsive.cjs`, 240–1440 px). La Agenda a 300 px ya se salía unos 12 px; la tabla de Comprobantes se corta
  con el menú abierto.
- **Queda de la auditoría por etapas** (todo de lo ya migrado):
  - Necesita migrar archivos:
    - H3: firma, sello y foto del médico;
    - H8: papelera general;
    - H9: adjuntos viejos de Evaluación y Notas;
    - H10: receta adjunta a la cita.
  - Ronda de limpieza: etapa 1 #12–#22 y #25–#29.
  - H12: `auditar-kit`.
  - H13: README de módulos.
  - H17: permisos de Caja y NCF.

