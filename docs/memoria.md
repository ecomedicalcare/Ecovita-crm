# Memoria del proyecto · dónde quedamos

Estado actual (qué está hecho, qué espera a Carlos, qué sigue). Se actualiza **al cerrar cada ronda**. Lo que está a medias va en [`en-curso.md`](en-curso.md). Arranque y reglas: [`traspaso.md`](traspaso.md).

## Dónde quedamos (28-nov-2026)

> **28-nov (2) · Dashboard: plan APROBADO; se empieza en un chat nuevo.** Es `docs/plan-dashboard.md` (PR #223). Carlos
> aprobó las 10 decisiones tal como se proponen:
> - 3D en SVG isométrico propio;
> - las gráficas arrancan en 2D y recuerdan la elección;
> - la burbuja del pico aparece fijada;
> - la vista del panel es por rol, cambiable en Gestionar usuario;
> - «Mi panel» con permiso propio;
> - metas, en Configuraciones › Clínica;
> - la frase de estado sale de reglas;
> - modo privado apagado y a un toque;
> - modo TV con un enlace que vence.
>
> **Regla nueva para todo el CRM:** las gráficas de barras y de calor llevan su vista 3D y la burbuja de estado
> (`flujo-migracion.md` §1i).
>
> **Lo siguiente (chat nuevo): dash-0.**
> - Leer el dashboard del PHP: `dashboard.php`, `dashboard-data.php`, `assets/js/dashboard.js` e
>   `includes/dash-perfil.php`.
> - Armar la ficha de paridad `docs/modulos/dashboard.md`.
> - Hacer los bocetos para Carlos: vista general, Mi consulta, burbuja, 2D/3D, mapa de calor 3D y «Panel principal» en
>   Gestionar usuario.
>
> Rama `modulo/dashboard`. Después, dash-1 (piezas del kit en `kit/graficas/`). flu-3 y fin-10 esperan a que termine el
> Dashboard.
>
> **28-nov · Agenda y Seguros terminados (pedido de Carlos: «termina seguro y agenda»):**
> - **Agenda ag-5 R1–R3** (rama `modulo/ag-5r`, PR #221): «Pantalla TV» solo con «Cambiar estado» o «Configurar»; el ticket
>   de turno queda en la bitácora; permiso propio **«Corregir cobros»** (`puede_corregir_cobros`, hereda de «Anular facturas»;
>   el rol admin lo conserva). Arreglado el aviso «null está en la sala de espera».
> - **Seguros fin-9e** (rama `modulo/fin-9e`, migración **077**): antigüedad por ARS (0–30/31–60/61–90/+90), envío del lote
>   por correo (factura PDF + relación en el cuerpo y CSV) y tarifa por plan (tarifario y cita). Con esto fin-9 queda completo
>   (`docs/plan-seguros-ars.md` §9).
> - **Auditoría final D1–D5** (PR #220, solo documentos y agentes): `auditor-rendimiento` ampliado y nuevo `auditor-latencia`.
> - Los tres PR esperan la aprobación de Carlos para fusionarse.

> **27-nov (5) · cambio de cuenta:** Carlos sigue en la **otra cuenta** con el plan de la Agenda. Esta cuenta
> (`relaxed-keller`) dejó todo fusionado en `main`:
> - **ag-4** (#186, #187, migración **063**): camino A. La factura de un estudio crea su cita, con PACS, evaluación e
>   insumos, igual en Ventas y en el POS.
> - **ag-2 completo**, el cierre de caja (manda Ventas):
>   - **ag-2a** (#188, migración **064**): estados del turno, aprobación del supervisor, permiso «Supervisar caja».
>   - **ag-2b** (#189, migración **065**): cobros de la Agenda en el turno, caja física, quién recibe con su contraseña.
>   - **ag-2c** (#190, migración **066**): el efectivo de Ventas y del POS entra a la caja física; gastos y depósitos en
>     el turno; cierre ciego.
>   - **ag-2d** (#191, #192): producción por médico y estudio; el recibo de cierre completo con el mismo total
>     (`agenda/dinero.ts`).
>   - **ag-2e** (#193, migración **067**): moneda extranjera aparte, «PRELIMINAR», cierre en carta y quién aplicó el
>     descuento.
>
> Detalle y decisiones en `docs/auditoria/flujo-4-sin-cita.md` y `docs/auditoria/agenda-2-cierre.md`.
> **Sigue ag-1** (ver «En curso»).

> **27-nov (4):** hechas las 3 propuestas de la DGII para la nota de crédito (migración **062**):
> - el ITBIS a más de 30 días va a una cuenta de gasto;
> - «Corregir y reenviar» un e-CF rechazado;
> - el envío se marca «enviando» y se consulta a la DGII antes de reenviar o anular, con aviso a las 48 h.
>
> Además se arregló la vista de un e-CF «anulado».
>
> **27-nov (3):** fusionado **#183** (nota de crédito B04/E34 y ANECF, migración **061**). Decisión de Carlos: la nota
> total de una factura de cita reabre la cita (pendiente, PACS cancelado e insumos de vuelta). Plan nuevo:
> `docs/plan-auditoria-agenda.md` (#184), que **toma la otra cuenta**; Carlos eligió el camino **A** para facturar estudios
> sin cita. Esta cuenta sigue con **flu-3** (inventario).
>
> **27-nov (2):** fusionado #182 (H8, H12, H14 y H15a). Hecha la ronda **H2 + H3** (rama `modulo/nota-credito`, migración
> **061**):
> - nota de crédito B04/E34, parcial o total, por unidades o por monto, con «Devolver al inventario»;
> - ANECF: los e-CF anulados antes de enviarse salen de la cola.
>
> Detalle en `docs/modulos/finanzas.md` «flu-2 · H2 + H3». Siguiente: **flu-3** (inventario). El 607/608 (fin-10) debe
> incluir las notas de crédito y los ANECF.
>
> **27-nov:** Carlos decidió lo pendiente de flu-2 y quedó arreglado (rama `claude/dreamy-johnson-dxx31y`, sin migración):
> - **H8:** un solo «Anular venta y cobros» (modal con los cobros que se revierten; todo en una transacción).
> - **H12:** al anular la factura de una cita, también se anula su cobro.
> - **H14:** anular un cobro en la Agenda pide «Anular facturas», igual que en Ventas.
> - **H15a:** una cita cobrada no sale de «completada» sin anular antes el cobro.
> - Decidido para la ronda **H2 + H3** (nota de crédito B04/E34 y ANECF): parcial o total, y «Devolver al inventario» en
>   cada nota. Es lo siguiente; después, flu-3 (inventario).
>

> **26-nov (9):** traspaso con el **arranque de cada chat en la otra cuenta** (§4, #178). Además:
> - **flu-2** (anulaciones y reversos) auditada. Arreglos:
>   - H1 urgente: «Emitir factura» daba 404;
>   - H4 a H7, H9 a H11, H13, H15b y H16 (migración **060**).
> - **Esperan a Carlos:** H2 + H3 (nota de crédito, E34 y ANECF), H8, H12, H14 y H15a.
> - Siguiente: esas decisiones, o flu-3 (inventario).
>
> **26-nov (8):** fusionados los ajustes de Carlos (#176: tarjeta del POS y vista previa de factura). Después:
> - **H7** (aprobado): el cierre de la Agenda cuenta solo lo cobrado; lo completado sin cobrar sale aparte como «Por cobrar».
> - **flu-1 cerrada** (migraciones **057–059**):
>   - H8: anular un cobro de un turno cerrado va como devolución en el turno abierto;
>   - H9a: lo vendido sin conexión entra al turno de la hora de la venta;
>   - H11: asiento único por factura y cobro;
>   - H12: alerta de citas cobradas sin asiento;
>   - H4: «Por revisar» en la Agenda, con «Completar facturas».
> - **pos-5 hecha:** la prueba de corte completa salió bien. De ella salieron tres arreglos:
>   - aviso de PIN que falta;
>   - «Volvió la conexión · Entrar para subir»;
>   - el inicio de sesión vuelve a la página de origen.
>
> Siguiente: lo que decida Carlos. La revisión responsive de todos los módulos queda para el final.
>
> **26-nov (7):** #174 (flu-1) fusionado y **pos-4 hecha** (migración **056**):
> - aviso de los equipos en la campanita;
> - Ventas › Equipos sin conexión, con lo subido en vivo, «Por revisar» y «Revocar».
>
> Siguiente: **pos-5** (prueba de corte) y lo pendiente de flu-1 (H4 completo, H7 para mostrar a Carlos, H8, H9a, H11, H12).
>
> **26-nov (6):** **flu-1 hecha** (migración **055**):
> - el POS deja la cita en la Agenda con su médico, o cobra la cita de hoy;
> - el cobro facturado cuenta en un solo cierre;
> - anular va en un solo sentido;
> - 14 hallazgos del agente arreglados.
>
> Ver `docs/auditoria/flujo-1-dinero.md` y `tools/cuadre.sql`. Siguiente: el **resto de pos-4** (aviso en el CRM y Finanzas ›
> Equipos sin conexión) y mostrarle a Carlos H7 (el cierre de la Agenda contaba citas completadas sin cobro).
>
> **26-nov (5):** #172 (ronda B) **fusionado**. Decisiones de Carlos anotadas:
> - pos-3: (a) por defecto y (b) si se configura.
> - Plan de flujos D1–D4: cita rápida de consumidor final, un solo cierre de caja (Ventas), el POS elige el médico, y al
>   anular la venta la cita vuelve a pendiente sin cobrar.
>
> **pos-3 hecha y la subida de pos-4** (migración **054**, ficha en `finanzas.md`). Ver «En curso» para el PR.
> Siguiente: el resto de pos-4 (aviso y «Equipos sin conexión» en el CRM), pos-5 y la ronda **flu-1** (POS ↔ Agenda).
>
> **26-nov (4):** PR #170 (pos-1 y pos-2) y #171 (auditoría ronda A + plan de flujos) **fusionados**. Ronda B de la
> auditoría (sesión que no se cierra con un corte de red, «Nueva cita» del encabezado, «Deshacer» y cargas que avisan, y
> los botones que abrían el CRM en Pacientes, Médicos, Historia y Certificados). Estado de cada hallazgo en `docs/auditoria/`.
> Plan nuevo: **auditoría del flujo lógico** (`docs/plan-auditoria-flujos.md`, agente `auditor-flujos`): Agenda ↔ POS ↔
> Finanzas sin cobros dobles ni facturas repetidas, y el POS que agenda solo la cita. Siguiente: **pos-3** y luego las
> rondas flu-N. Decisiones abiertas: pos-3 (a)/(b) y D1–D4 del plan de flujos.
>
> **26-nov (3):** **pos-2 hecha** (menú ⋯, pago mixto, teclado de billetes, caja desde el POS, atajos), en el mismo PR #170.
> Siguiente: **pos-3** (sin conexión), que espera la decisión de Carlos (a) modelo 3.2 o (b) serie B.
>
> **26-nov (2):** **pos-1 hecha** (`/pos`, ficha en `docs/modulos/finanzas.md`). Auditoría por agentes: **etapas 0 y 1** en
> `docs/auditoria/` (inventario de módulos y 30 hallazgos de código; lo más grave: errores de SQL convertidos en listas vacías,
> redondeo distinto entre módulos, transferencia sin asiento y botones que todavía abren el CRM en Pacientes, Médicos,
> Historia y Certificados). Todo es de lo ya migrado: **mostrar a Carlos** antes de arreglar. Siguiente: pos-2 y, según
> Carlos priorice, una ronda de arreglos de las etapas 0–1 o la etapa 2 (paridad; antes, `git pull` del CRM PHP).

> **26-nov:** fin-5c1 (emitir e-CF a la DGII con cola, TrackId, RFCE y timbre) y fin-6a (Certificación e-CF por
> pasos); imp-1 (ticket 58/80 de factura y cotización con vista previa en Config › Facturación, recibo de cobro y cierre
> de Caja, rótulos de los modelos de RI de la DGII); auditoría de los 6 fallos de carga aplicada (`docs/auditoria-carga.md`:
> tiempo máximo, `EstadoCarga`, CSS por módulo con presupuesto de peso, errores de la web a la API). Planes nuevos: POS
> (`docs/plan-pos.md`), impresoras (`docs/plan-impresoras.md`), auditoría final (`docs/plan-auditoria-final.md`).
> Agentes auditores en `.claude/agents/` (auditor-*) y plan por etapas en `docs/plan-auditoria-agentes.md` (sesión nueva).
> Siguiente: **pos-1** y la etapa 0–1 de la auditoría. Pendiente de Carlos: camino sin conexión del POS, (a) modelo 3.2 o (b) serie B.
>
> **24-nov:** Configuraciones terminada salvo Inteligencia (en espera): Servicios, Seguridad (con Bitácora), Communication
> Hub (hub-1…hub-3: SMS, WhatsApp y correo con hasta 3 proveedores y cambio automático al agotarse la cuota, aviso en la
> campanita), Personalizar en modal (pz-1/pz-2) y la paleta **Aurora** por defecto (pz-3). **Finanzas** arrancó con
> `docs/plan-finanzas.md` (rondas fin-1 … fin-12): fin-1 Perfil tributario e Impuestos y fin-2 Comprobantes NCF / e-NCF
> , fin-3 Contactos y fin-4a/4b Ventas (factura desde cero: emitir con NCF, cobrar, anular, PDF listo para e-CF, QR y envío; fin-5a padrón de RNC; fin-5b serie B de vuelta + asistente de Facturación electrónica para configurar, verificar y activar el e-CF; fin-4c1 Caja y secciones Facturación y Caja; fin-4c2 Cobrar cita con factura y facturas en Pacientes; fin-7a Tesorería (cuentas, movimientos, transferencias); fin-7b1 Gastos y Por pagar; fin-7b2 Gasto Express (foto, dictado o texto, con IA o lectura local); fin-7c1 Compras (facturas de proveedor, retenciones, pagos y el 606); fin-7c2 Por cobrar y estado de cuenta; fin-7d1 Conciliación (bancaria y contable); fin-7d2 Tasas de cambio; fin-8a Contabilidad (resumen, asientos, plan de cuentas con catálogo base RD, mayor, catálogos, ajustes) y menú de Finanzas reordenado; pulso financiero, vista previa de la factura y auditoría de seguridad (25-nov, ver `docs/pendientes-produccion.md` §4–5); fin-8b1 Períodos (cierre de meses y años, cierre anual); fin-8b2 Reportes contables (resultados, balance, balanza, flujo, ITBIS, centros); vista previa en vivo de facturas/cotizaciones con sello, Personalizar con la paleta y corriente de fondo con 4 estilos (PR #163); fin-8c asientos automáticos de Ventas y alertas contables; paso «Seleccionar / crear empresa» al entrar y plan de escritorio sin internet (`docs/plan-escritorio-offline.md`); fin-5c y fin-6 del e-CF quedan pendientes por decisión de Carlos; sigue fin-9 Seguros (ARS)) hechas (`docs/modulos/finanzas.md`). Decisiones propuestas a Carlos (sin respuesta, se siguen por defecto): facturas del
> CRM como históricas, corte cuando él diga, e-CF directo con la DGII. Siguiente: **fin-4 Ventas I** (facturas, cobros, Caja y cobrar la cita).
>
> **23-nov (3):** config-2 hecha: Mi empresa › Horarios y feriados igual a la pestaña Horarios del CRM (semana en barras con
> arrastre y pausa, agendamiento con «lo que ve quien agenda», feriados con el año y los oficiales Ley 139-97) y la pantalla de
> turnos (4 pestañas, ticket con vista previa en vivo). Carlos: «Deshacer» lo usa quien configura la sección. Siguiente:
> config-3 (Documentos clínicos: HC, Nota de evolución, Certificados, Evaluación médica, Legales).
>
> **23-nov (2):** Configuraciones config-1 hecha (`docs/modulos/configuracion.md`): menú «Configuración» con el centro y
> 6 áreas, centro (buscador, puesta a punto, últimos cambios con deshacer desde la bitácora), página de área con
> PestanasGoo por color y candado, Mi empresa › Datos y logos / Firma y sello igual a la pestaña Clínica (firma dibujada,
> sello legal al instante). Imágenes subidas en Ecognia: `ecognia:configuracion/…` privadas, incrustadas con `imgPara`
> en PDF, menú, pie y TV. Finanzas e Inteligencia en espera. Plan de actualizaciones: `docs/plan-actualizaciones.md`.
> Siguiente: config-2 (Horarios y feriados + pantalla de turnos).
>
> **23-nov:** Configuraciones versión 3 (mezcla): 6 áreas + Configuración en el Communication Hub, conservando las
> vistas del CRM que le gustan; ver `docs/plan-configuracion.md`.
> Mejoras solo opcionales. Esperando su visto bueno para arrancar config-1.
>
> **22-nov (noche, 2):** Ítems item-3 hecho: Cambios masivos (`/item/masivos`: tabla editable, «Aplicar a las filas de esta
> página», barra fija), Excel del filtro y su importación (por id o código ITM), ficha PDF (ver / descargar) y ZIP de fichas.
> **Ítems completo**, esperando que Carlos lo valide. Siguiente: el próximo módulo del plan cuando Carlos lo diga.
>
> **22-nov (noche):** Ítems item-2 hecho: arrastre en tabla y mosaico como el CRM (clon inclinado, hueco, destino «pasa a
> ITM-…», bandeja de categorías, «Deshacer», FLIP), hover con asa ⠿, «Cambiar código…», y «Clasificación y numeración»
> (salud del catálogo, árbol, unidades, preferencias). «Por página» pasó a la barra de arriba. Respuestas de Carlos en
> `plan-items.md` (ARS → `plan-modulos-nuevos.md` §12). Siguiente: item-3 (cambios masivos, Excel, fichas PDF/ZIP).
>
> **22-nov (noche, cuenta principal):** arreglos puntuales de Carlos. **Tareas:** círculo de «hecha» también en columnas
> estrechas (Semana) y en las pastillas de Mes, con rebote al llegar una tarea. **Agenda:** barra de tareas del CRM
> (`modulos/agenda/tareas/`: fila «Tareas» en Día y Semana, chips en Mes, «Tareas del período» en Lista; círculo que completa
> o reabre con «Deshacer»); KPIs en blanco sutil con degradado, fecha del título sin contenedor, fuera «Promedio por cita».
> **Kit:** el aviso (toast) se ajusta al texto (máx. 360 px). **Corriente de fondo** visible en modo claro. **Reporte anual
> offline:** se quedaba cargando porque la pestaña `blob:` hereda la CSP (sin JS en línea); ahora los datos van en un JSON
> que no se ejecuta, sin `onclick` en línea, y `next.config.ts` agrega el hash de sus 2 scripts **calculado al compilar desde
> la plantilla** (si se edita un script de `plantilla.html`, el hash se actualiza solo en el próximo build). Además la API
> pisaba el nombre del paciente con el del médico (alias en `reporteAnual.ts`).
>
> **22-nov (tarde):** Kit: 7 piezas de movimiento que eligió Carlos (`/kit` → «Movimiento»; campana en Notificaciones).
> **Ítems** empezado (Inventario terminado, esperando el visto bueno de Carlos): item-1 hecho (lista, pulso, pestañas,
> filtros, tabla/mosaico, ficha en panel, formulario con vista previa, papelera). Ficha `docs/modulos/item.md`; plan de
> mejoras `docs/plan-items.md` (esperando a Carlos). Siguiente: item-2 (clasificación, salud del catálogo, numeración ITM y
> arrastre) e item-3 (cambios masivos, Excel y fichas PDF/ZIP).
>
> **22-nov (mediodía):** Excel de existencias del Inventario igual al del CRM (`lib/xlsx-hoja.ts` + `lib/xlsx-libro.ts`,
> reutilizables). Personalizar: fuera los acentos fijos de 19 páginas y ~20 modales (ahora siguen la paleta); barra fija
> de guardar del kit (`.ck-barra-fija`, centrada y con la esquina derecha libre para «volver arriba» y Eco) en Evaluación y
> PACS; «volver arriba» ya no se estira en «Encajado». taste-skill 2.5.1 instalada (`.claude/skills/design-taste-frontend` y
> en ecovita-skills). Galería: sección **Animaciones** (12 de la guía validadas: 7 ya, 3 a medias, 2 faltan). Plan de
> Empresas en `docs/plan-empresas.md` **esperando a Carlos**. Siguiente: lo que Carlos elija de la galería y del plan.
>
> **22-nov (madrugada):** #122 fusionado (inventario-3). inventario-4 hecho (migración **038**: insumos por estudio, consumo
> automático al completar la cita y devolución al reabrir, aviso de faltantes en la Agenda): **Inventario completo**.
> Siguiente: mostrarle a Carlos dónde van las piezas nuevas del kit en cada módulo; luego el próximo módulo del plan.
>
> **22-nov (noche):** #121 fusionado (segunda tanda del kit: sello validado como el del cierre, mantener para confirmar,
> botón con avance, validación en vivo, hoja desde abajo en el celular). inventario-3 hecho (migración **037**: proveedores en
> `finanzas.contactos`, órdenes de compra en `compras`, recibir crea la entrada). Siguiente: inventario-4 (Agenda: insumos por
> estudio y consumo automático) y mostrarle a Carlos dónde van las piezas nuevas del kit en cada módulo.
>
> **22-nov (tarde):** lector calibrado con pasaporte dominicano y colombiano y cédula escaneada (marco automático,
> MRZ girando y enderezando, cédula del pasaporte dominicano); 9 piezas de la galería en el kit (`/kit` → «Piezas nuevas»)
> y avisos apilados; galería ampliada a 48 piezas. Falta: que Carlos apruebe dónde aplicar las piezas en cada módulo.
>
> **22-nov:** fusionados #114–#118 (kit de contenedores «hondo», tabla como el CRM, atenuación solo en oscuro, PACS
> distribuido como el CRM, scroll estable al filtrar). **PR #119 abierto:** Certificados (modal compacto con banderas SVG del
> kit, idiomas nuevos con traducción completa del PDF — migración **036** —, firma/sello por certificado). Galería de
> componentes para que Carlos elija: https://claude.ai/artifact/QEgDrvtbQKN3cvX6BZWDFH. Siguiente: lo que Carlos marque de
> la galería; luego inventario-3 (órdenes de compra, recepción, proveedores).

### 6.1 Estado del código — `main` (publicado) = hasta el **PR #113** (PACS completo; Notas de evolución completo; inventario-1)
- Antes del #89: kit y shell, login (falta Google), Mi perfil, Usuarios, Pacientes 1–4, Médicos, Historia clínica,
  Agenda 1–4a + Lista + Cierre de caja, Tareas, Certificados, Recetas y Órdenes, Vademécum, Médico-legales, Plantillas y
  Evaluación médica completa (evaluacion-1 a 4). Estado por módulo: `docs/modulos/README.md`.
- **PR #89:** pacientes-5 (alta en 3 pasos con lectura **local** de cédula y pasaporte; cargo y área, migración **029**),
  ajustes de Carlos (escaneo animado, «Registro rápido» en Nueva evaluación, sello «VALIDADO» dentro del recibo de cierre,
  barra de la Lista de la Agenda, método de pago, tachado al imprimir, `lib/portapapeles.ts`), **empresas-1** (migración
  **030**, `docs/modulos/empresas.md`) y el plan del Reporte de salud.
- **PR #90:** lector **calibrado con las cédulas reales** de Carlos (nueva y anterior, frente y reverso; MRZ del reverso
  con la cédula partida según ICAO y dígito de la JCE; segunda pasada de OCR; nombre del reverso completado con el frente).
  El QR del reverso es un identificador interno de la JCE, no la cédula. Escaneo de baja resolución: nombre dudoso.
- **PR #91:** el lector **llena todo el formulario** (sangre, estado civil, ocupación, dirección y nacionalidad según el
  sexo, `lector-cedula-datos.ts`); si se llena un dato clínico y quien registra puede crear HC, se crea el expediente al
  registrar (`pacientes/hcAlta.ts`).
- **PR #92:** plan del Reporte de salud **aprobado por Carlos** (D1 sí, D2 sí, D3 = 5, D4 = las tres rondas en orden,
  D5 = pesos 100/75/45/15) y **reporte-salud-1 hecho**: paridad completa en `/reporte-salud`, O1–O6, M3 (CIE-10), M4
  (estudios pendientes completos), M12 («Ver datos» y colores Okabe-Ito), PDF carta en el navegador y Empresas ya abre el
  reporte de Ecognia. Ficha: `docs/modulos/reporte_salud.md`.
- **PR #93 y #94 (solo planes, no se construyen todavía):** Recepcionista IA por WhatsApp (`docs/plan-recepcionista-ia.md`)
  y Eco «modo Jarvis», IA propia, local y autónoma (`docs/plan-eco-jarvis.md`); ambos van con Eco, al final.
- **PR #96:** **reporte-salud-2** (modo «Para la empresa», umbrales, emitir con firma y QR público, Excel, enviar a la
  empresa; migración **031**; arregla que los umbrales guardados de Reporte y de Evaluación no se aplicaban),
  **empresas-2** (plantillas de correo, logo subido, papelera con restaurar, reportes emitidos en la ficha) y
  **reporte-salud-3** (tendencia por trimestre y vs. período anterior, comparar empresas, prioritarios accionables con
  tarea/cita/atendido —migración **032**— y detalle de hábitos). Reporte de salud y Empresas quedan completos (M14 va con Eco).
- **PR #97–#113 (cuenta principal, PACS):** pacs-1 a pacs-4c y pacs-2c → **PACS terminado** salvo la Papelera (va con
  Configuraciones). Resumen por PR: #104 informe · #105 PDF propio con QR y `/validar/pacs` · #106 plantillas de informe ·
  #108 envíos al paciente, lote, ZIP, retención y recordatorio diario · #109 estética de tablas en todo el CRM (franja del
  encabezado, hover, `Alternar` como el CRM, `nombreLegible()`) · #110 IA del informe (Sugerir y Chat) · #111 plantillas
  como el CRM (tarjetas con arrastre, «Clasificar estudios» con tablero, filtro Normal/Patológica fijo, recarga sola tras
  publicar) · #112 zona de subida con abanico y caída al soltar, botones-enlace legibles en oscuro, ficha líquida (PACS,
  Certificados, Vademécum), plantillas rápidas con colores y vista previa en documento · #113 Layout libre del collage.
  Ficha completa: `docs/modulos/pacs.md`. PACS **no usó migraciones** (rango 040–049 libre).
- **Otra cuenta:** Notas de evolución completo (#101–#103), inventario-1 (#107, migración **034**).
- Migraciones: van por la **068** (ver «Dónde quedamos»). `npm run verificar` en verde en `main`.

### 6.2 Esperando a Carlos
- **Pasaporte para calibrar la lectura:** las cédulas ya están; falta una foto y un escaneo de la hoja de datos de un
  pasaporte. Usarlos **solo en local** (scratchpad), nunca en el repo; revisar `ZONA_MRZ` en
  `apps/web/src/modulos/pacientes/lector/leer.ts` y probar con Playwright («Leer documento» → subir → «Continuar»).
- **Revisión de diseño del kit:** en `06-ck-animaciones-goo.css` se corrigió que un `ck-select` dentro de un `ck-field`
  midiera 140 px de alto en celular (afecta a todos los formularios migrados): Carlos debe verlo (regla de lo ya migrado).
- **PACS, preguntas abiertas a Carlos:** (1) si la vista **Tabla** de Plantillas de informe también debe quitar los grupos
  por tipo y las flechas (en Tarjetas ya se ordena arrastrando, como el CRM); (2) si `nombreLegible()` (nombres en
  MAYÚSCULAS → nombre propio al mostrarlos) se aplica también en Pacientes, Agenda y el resto (hoy solo PACS).
- **IA de PACS en producción:** confirmar clave y modelo en Configuraciones › IA y APIs (el CRM traía `claude-sonnet-5`;
  Ecognia usa por defecto `claude-opus-5-5`) y probar «Verificar conexión» (PACS › ⋯ › Retención, recordatorios e IA).

### 6.3 Siguiente, en orden (regla: no se avanza de módulo hasta terminar el actual)
1. ~~reporte-salud-2, empresas-2 y reporte-salud-3~~ — hechos (PR #96).
2. ~~Notas de evolución~~ y ~~PACS~~ — hechos. La otra cuenta sigue con **Inventario médico** (inventario-2 a 4).
3. Finanzas en curso (`docs/plan-finanzas.md`) y POS (`docs/plan-pos.md`: pos-1 y pos-2 hechas, sigue **pos-3**), con rondas de
   arreglos de la auditoría por agentes (`docs/plan-auditoria-agentes.md`) según priorice Carlos.
4. **Después:** preguntarle a Carlos el próximo módulo. Orden previsto: Finanzas rehecha
   (`docs/plan-modulos-nuevos.md`), Configuraciones (incluye la Papelera de PACS y `listar_modelos_ia`/`guardar_config_ia`),
   y al final Eco IA (con Recepcionista, modo Jarvis y las herramientas de PACS `datos-pacs.php`) y Communication Hub.

### 6.4 Cómo probar en local
- **Arranque rápido (probado 26-nov):** `service postgresql start`; crear rol `eco` y base `ecodev`; aplicar
  `sql/pg/*.sql` en orden con `psql -v ON_ERROR_STOP=1 -f`. Para no pasar por «Seleccionar empresa» con el usuario de
  prueba: `UPDATE seguridad.usuarios SET creado_por = id` (queda como invitado); o crear la empresa desde `/empresa`.
  Para vender: secuencias en `finanzas.ncf_secuencias` (B01/B02) e ítems y familias ficticios; abrir caja en `/ventas/caja`.
- PostgreSQL 16 local: `service postgresql start`; base `ecodev` (rol `eco`) con `sql/pg/001…053` aplicadas; usuario
  `prueba` superadmin; empresas, pacientes, citas y evaluaciones **ficticias**. `apps/api/.env.local` con `PG*`,
  `DB_NAME/DB_USER/DB_PASSWORD` (el captcha del login los pide aunque se use PG), secretos JWT nuevos y `COOKIE_SECURE=false`.
- **Ojo:** `npm run dev` de la web da error 500 de CSS («Double colon» en `index.css`, ya existía). Para probar: API con
  `npm run dev -w @ecovita/api` y la web con `npx vite build && npx vite preview --port 5173` (usa el mismo proxy `/api`).
  Pendiente investigar ese error (solo modo desarrollo; el build pasa).
- El motor OCR se copia solo a `apps/web/public/ocr/` en `predev`/`prebuild` (`tools/copiar-ocr.mjs`); no se sube al repo.
- **Probar PACS en local** (lo que usó la cuenta principal; todo ficticio):
  - Empaquetado como producción: respaldar `deploy/sitio/archivos-privados`, `bash tools/empaquetar-smarterasp.sh`,
    restaurar el respaldo, copiar `.env.local` a `deploy/sitio/.env.production` y `PORT=4100 node server.js`. Tras
    `npm run build -w @ecovita/web` basta copiar `apps/web/dist` a `deploy/sitio/public` y **reiniciar** el servidor.
  - Correos: un SMTP de prueba (aiosmtpd en 127.0.0.1:1025 que guarda `.eml`) con `smtp_*` de la base apuntando ahí.
  - IA sin clave real: un servidor falso de `/v1/messages` en 127.0.0.1:4999 y el servidor con
    `ANTHROPIC_BASE_URL=http://127.0.0.1:4999 NO_PROXY=127.0.0.1` y `anthropic_api_key` de prueba en `sistema.configuracion`.
  - Playwright con `NODE_PATH=$(npm root -g)`; para arrastres, que el destino esté dentro de la ventana (si no,
    `elementFromPoint` da null).

### 6.5 Pendientes abiertos
- Auditoría de seguridad (resto: H-06 dependencias, H-08 health, H-09 SameSite, H-10 contadores en BD, R-03 saneo, R-04
  logs, R-05 refresh atómico) en `docs/seguridad.md`; producción (`.env`, APP_URL del QR, firmas/sello en PDF, CSP con
  captcha, **migraciones 029 a 034**, IA de PACS, redirigir los QR viejos de `verificar-pacs.php`, comprobar `/ocr/*` y la
  cámara con HTTPS) en `docs/pendientes-produccion.md`.
- `auditar-kit`: Certificados y Vademécum tienen un ⚠ cada uno (ya estaban; revisar al readaptar lo migrado).
- Sitio en producción por `http` (sin HTTPS): la cámara del celular no abre y el portapapeles usa el respaldo; conviene
  activar HTTPS en SmarterASP.


## Piezas comunes (referencia para cualquier cuenta)
- **POS (pos-1):** `modulos/pos/Cifras.tsx` (importe que rueda cifra a cifra; candidato al kit), `useVenta.ts` (líneas +
  `calcularTotales` de shared), `Recibo.tsx` (FLIP con `useFlip`, deslizar para quitar). Una página **fuera del marco**
  debe llamar `telonAbrir('<selector del título>')` o el telón de marca la tapa al entrar directo. Prefijo CSS: `pos-`.
- `apps/web/src/lib/quill.ts`: registro **único** de Quill 2 con **quill-table-better**. Todo editor nuevo llama a
  `registrarQuill()` y usa `...modTablas()`, `ponerHtml()` y `leerHtml()`.
- Editor tipo hoja `modulos/pacs/editor/EditorPacs.tsx`; vista previa `modulos/pacs/informe/VistaPrevia.tsx`; PDF en el
  navegador con `evaluaciones/pdf/hoja.ts` (`envolver`) + `paginar.ts`, y bytes con `docmed/pdf/bytes.ts` (`htmlABytes`).
- Reutilizables de PACS: arrastre con clon/FLIP (`pacs/plantillas/arrastre.ts`), `SegColor`, zona de subida
  (`pacs/estudio/ZonaDrop.tsx`), IA con Claude/Gemini (`api/.../pacs/ia/proveedor.ts`).
- **Prefijos de CSS** ocupados: `pl-` (Plantillas), PACS `px-`, `pxp-`, `pxe`, `pxr`, `pxia`, `pxz`, `pcc-`, `pcl-`, `vp-`;
  POS `pos-`. Antes de usar uno nuevo, buscarlo en `apps/web/src`.
- `registro.ts` está en **300 líneas**: una pantalla aparte (como `/pos`) va en `main.tsx`; si hay que registrar otra en
  `registro.ts`, primero dividirlo por área (auditoría etapa 1 #16).

