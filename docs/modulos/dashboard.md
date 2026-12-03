# Dashboard (`dashboard`)

Ficha de paridad de dash-0 (`docs/plan-dashboard.md`). Bocetos con piezas reales del kit y datos **ficticios** en `/kit`
› «Boceto · Dashboard» (`apps/web/src/modulos/kit/boceto-dash/`); se retiran cuando dash-3 tenga la pantalla real.

## Origen en el CRM PHP
- **Sección en MAPA-CRM.md:** dashboard (R17, R20, R21c, R55, R62).
- **Archivos:** `dashboard.php` (página y cabecera), `dashboard-data.php` (API JSON de solo lectura, 608 líneas),
  `assets/js/dashboard.js` (dibuja todo, 1005 líneas), `includes/dash-perfil.php` (perfiles por rol, R62),
  `assets/css/components/dashboard.css`. Usa además `modal-agenda-cita.php` y `modal-nuevo-paciente.php` (Nueva cita).
- **Tablas:** `citas`, `pacientes`, `medicos`, `empresas`, `evaluaciones_medicas`, `notas_evolucion`,
  `legal_documents_signed`, `legal_document_templates`, `items`, `certificados_medicos`, `pacs_estudios`,
  `indicaciones_medicas`, `contab_gastos`, `contab_caja_chica(_movimientos)`, `contab_bancos`, `contab_banco_movimientos`,
  `contab_tipos_pago`, `contab_asientos`, `contab_alertas`, `configuracion_clinica`, `horarios_atencion`, `dias_festivos`.
- **Permisos:** `puede_ver_dashboard` (entrar; sin él el PHP manda a la Agenda) y, por bloque, en `dashboard-data.php`:

  | Bloque | Permiso del PHP |
  |---|---|
  | finanzas | `puede_ver_contabilidad` **o** `puede_ver_reportes` |
  | agenda | `puede_ver_citas` |
  | pacientes · médicos · empresas | `puede_ver_pacientes` · `puede_ver_medicos` · `puede_ver_empresas` |
  | evaluación | `puede_ver_evaluaciones` |
  | notas | `puede_ver_evaluaciones` o `puede_ver_historia_clinica` |
  | documentos | `puede_ver_documentos_legales` |
  | ítems · certificados · PACS | `puede_ver_items` · `puede_ver_certificados` · `puede_ver_pacs` |
  | recetas | `puede_ver_indicaciones` o `puede_ver_medicos` |

  El superadmin ve todo. Nueva cita: `puede_crear_citas` (y los de la cita: editar, eliminar, cambiar estado, recordatorio).

## Destino en Ecognia
| Parte | Archivo(s) |
|---|---|
| Tipos, perfiles y permisos por bloque | `packages/shared/src/dashboard.ts` (dash-2 ✓) |
| Bloques de datos (reusan `bloqueCitas`/`bloqueFinanzas` de Reportes; fin-11 los usará) | `apps/api/src/modulos/tablero/` (dash-2 ✓) |
| Endpoint | `GET /api/dashboard/datos?rango=&desde=&hasta=&vista=` (dash-2 ✓) |
| Piezas del kit | `apps/web/src/kit/graficas/`: `TarjetaGrafica`, `BarrasEstado`, `MapaCalor`, `BurbujaEstado`, `Grafica` (dash-1 ✓) |
| Pantalla | `apps/web/src/modulos/inicio/` → `/` (dash-3 ✓ primera versión; hoja `kit/estilos/modulos/dashboard*.css`) |
| Gestionar usuario › Panel principal | `apps/web/src/modulos/usuarios/` (dash-5) |

## Reestructuración (qué cambia de lugar o de orden)
- **Tres capas** (plan §1): Ahora (cabecera, que se desplaza con el contenido desde el 30-nov; frase de estado, lo urgente, accesos) → Cómo vamos (pulso, principal,
  calor, módulos) → Explorar. El orden de las secciones sigue saliendo del perfil, como `dash-perfil.php`.
- El **mazo de avisos** de «Hoy» pasa a la **cola de lo urgente** (chips que abren el lugar exacto), arriba.
- Los **chips del encabezado** (citas hoy, por atender, cobrado hoy, avisos) quedan en la tarjeta «Hoy» y en la frase.
- **Explora** y **Tus módulos** dejan el carrusel 3D que giraba solo (coverflow): fila deslizable con scroll snap, que no se
  mueve sola (WCAG 2.2.2). El detalle de cada módulo se abre igual.
- **Período** con `PestanasGoo` (como el PHP); «Más» con mes anterior, trimestre y personalizado.
- **Ver como** pasa a ser el permiso `puede_dashboard_ver_como` (hereda de `puede_configurar_sistema`) en vez de «superadmin o admin».
- **Auto-actualizar cada 2 min** → «Hay datos nuevos · Actualizar» sin mover la pantalla, y «Congelar» (plan §6b-C).

## Avance (28-nov-2026)
- **Hecho (dash-3):**
  - saludo y perfil;
  - rangos con «Más» y personalizado;
  - Nueva cita (abre la Agenda con `?nueva=1`) y las próximas citas (abren `?cita=ID`);
  - menú ⋯: actualizar, CSV con BOM y bitácora, imprimir;
  - auto-actualizar cada 2 min;
  - «Ver como» con su permiso;
  - accesos del perfil (solo los que puede abrir, con 2 o más);
  - pulso;
  - citas por día con 2D · 3D, burbuja, fantasma, días fuera de lo normal y «Ver las citas de ese día»;
  - Hoy;
  - mapa de calor 2D · 3D;
  - Explorar: métodos, servicios, gastos, estudios, canal y disponible;
  - Tus módulos con detalle;
  - alertas como «Lo urgente»;
  - esqueleto, fallo por bloque, «No hay información» y diagnóstico para el superadmin;
  - modo privado.
- **Hecho después (28-nov):**
  - lectura rápida del mapa de calor;
  - menú ⋯ de cada gráfica (barras o líneas, ver como tabla, ampliar, descargar imagen);
  - flujo de efectivo (Citas · Dinero).
- **Módulos de Ecognia conectados** (no estaban en el PHP): ARS, Ventas, Compras, Inventario, Contabilidad, Historia
  clínica y Tareas, con sus avisos en «Lo urgente».
  Se marca cada casilla de abajo cuando se compruebe contra el PHP con los mismos datos.

- **dash-8 (cierre):** auditorías de código, paridad, interfaz y accesibilidad en `docs/auditoria/dashboard-*.md`, con
  sus arreglos: Explorar completo (filtro por área, 2D · 3D, ingresos por médico, origen, cuentas y saldos, movimientos,
  citas por estado y su dona), «Tus módulos» con tendencia y distribución, Pulso y flujo de efectivo como el PHP, CSV
  legible, **Facturación electrónica (e-CF)** (pedido de Carlos), accesibilidad WCAG 2.2 AA del kit (modal, contraste
  sobre el acento, burbuja, menú) y la burbuja emergente para todos los módulos.

## Lista de paridad

### Pantalla (`dashboard.php` + `dashboard.js`)
- [ ] Saludo según la hora (buenos días / tardes / noches) con el primer nombre y la fecha larga en español
- [ ] Perfil del panel (chip con ícono y lema) según el rol: superadmin y admin → Vista general; médico → Mi consulta;
      contabilidad → Finanzas; asistente → Recepción; enfermera → Enfermería; rol desconocido → Vista general
- [ ] «Ver como» los 5 perfiles (solo orden y foco; los datos siguen siendo los del usuario)
- [ ] Rangos: Hoy, 7 días, 30 días, Mes (por defecto), Año, y en «Más»: Mes anterior, Trimestre, Personalizado (desde/hasta)
- [ ] Texto del período y «actualizado hace…» (se refresca cada 15 s)
- [ ] Botón «Nueva cita» (con `puede_crear_citas`) que abre el modal de la Agenda; tocar una próxima cita abre su detalle
- [ ] Menú ⋯: Actualizar ahora, Auto-actualizar (recordado), Exportar CSV, Imprimir
- [ ] Accesos rápidos del perfil (solo los módulos que el usuario puede abrir; si hay menos de 2, no se muestran)
- [ ] Aviso de error con «Reintentar»; esqueleto al cargar la primera vez; recarga silenciosa al volver a la pestaña (> 2 min)
- [ ] «No hay información para mostrar» cuando el usuario no tiene permiso para ningún bloque
- [ ] Diagnóstico «N dato(s) no disponible(s)» con el detalle, **solo para el superadmin**
- [ ] Las gráficas se vuelven a pintar al cambiar el tema

### Secciones
- [ ] **Pulso** (4 KPIs con minigráfica, conteo animado y variación): Ingresos (citas cobradas), Flujo neto (egresos),
      Citas (y % por la web), Asistencia (anillo, inasistencia); si faltan, Disponible, Ticket promedio o el 1.er KPI de un módulo
- [ ] **Principal:** Flujo de efectivo (barras/líneas, ingresos vs. egresos, neto acumulado con interruptor, leyenda con totales)
      o, sin Finanzas, Citas por estado; junto a **Hoy** (citas hoy, por atender, cobrado hoy con variación, avisos, 8 próximas citas)
- [ ] **Mapa de calor** día × hora (sin canceladas), leyenda, tooltip con promedio por día de la semana, flechas y Esc,
      totales por día y la lectura rápida: día más ocupado, hora pico, hora más tranquila, mañana frente a tarde; nota con «Hoy»
- [ ] **Explora**, filtro por área (Todo / Finanzas / Agenda): Métodos de pago, Servicios estrella (RD$ / citas, top 8),
      Ingresos por médico (top 6), Cuentas y saldos (cajas y bancos, cuenta enmascarada ••••1234), Origen de los ingresos,
      Movimientos de cuentas por tipo, Citas por estado, Estado de las citas (dona), Cómo agendan (canal)
- [ ] **Tus módulos** (primero los del perfil): Pacientes, Médicos, Empresas, Evaluación médica, Nota de evolución,
      Documentos legales, Ítems, Certificados, PACS, Recetas e indicaciones; cada uno con su KPI principal, 3 más, minigráfica
      o distribución, y el detalle (KPIs + tendencia + distribuciones) con «Abrir <módulo>»
- [ ] Cada gráfica: tipo (barras/líneas), Ampliar, Ver como tabla, Descargar imagen

### Datos (`dashboard-data.php`): KPIs y reglas
- [ ] Rango calculado hasta hoy (`hasta_calc`); período anterior de la misma duración; agrupación día (≤ 62 días), semana (≤ 200) o mes
- [ ] Ingresos = citas `confirmada`/`completada` (`costo_final`); en Ecognia, **lo cobrado** (como rep-1), sin contar dos veces
- [ ] Finanzas: ingresos (período, hoy vs. ayer), ticket promedio, citas cobradas, descuentos, proyectado 30 días, gastos,
      neto, disponible (cajas + bancos), asientos en borrador, alertas contables sin leer
- [ ] Agenda: total, hoy con desglose por estado, completadas, pendientes, canceladas, no-show, inasistencia (y su variación en
      puntos), asistencia, % por la web, serie por estado, calor, próximas 8, origen
- [ ] KPIs de cada módulo, iguales al PHP (ver `dashboard-data.php` líneas 380–600)
- [ ] **Alertas** ordenadas por gravedad: citas de hoy sin confirmar; inasistencia ≥ 25 % (con ≥ 10 citas); evaluaciones
      finalizadas sin nota; ≥ 5 evaluaciones en borrador; documentos pendientes de firma; productos con stock bajo;
      certificados por vencer (15 días) y vencidos; PACS urgentes, sin informe y con más de 6 meses; asientos en borrador;
      alertas contables sin leer
- [ ] Si una consulta falla, ese dato sale vacío y el resto sigue (en Ecognia: por bloque, con «Reintentar»)
- [ ] Nunca se consultan ni muestran logs del sistema; se registra `ver_dashboard` en la bitácora

### Exportaciones
- [ ] CSV con BOM: Finanzas (KPIs + serie), Agenda (KPIs) y cada módulo; nombre `dashboard-<desde>_<hasta>.csv` (va a la bitácora)
- [ ] Imprimir; PNG de cada gráfica

### Nuevo en Ecognia (plan aprobado, no está en el PHP)
- [ ] Vista 2D · 3D y burbuja de estado en barras y mapa de calor (§2) · frase de estado · cola de lo urgente
- [ ] Barras fantasma, promedio, meta, días fuera de lo normal, repetir el período, de la burbuja al detalle
- [ ] Indicadores de §6b-A (no-show, espera en sala, primer hueco, ocupación, tiempo de informe PACS, ciclo del dinero,
      pacientes nuevos y recurrentes, inventario crítico), bullet chart, cascada «¿Qué cambió?», proyección, año anterior
- [ ] Mi panel (`puede_personalizar_dashboard`), modo privado, modo reunión/TV, instantánea, alertas por umbral, envío programado
- [ ] Gestionar usuario › «Panel principal»: vista, qué verá (✔ / 🔒 con el permiso que falta), personalizar, restablecer

### Diseño
- [ ] Celular · [ ] Tablet · [ ] Escritorio · [ ] Claro · [ ] Oscuro · [ ] Menú lateral abierto y cerrado · [ ] 240 px

## Diseño normalizado al kit
- Período y área de Explora: `PestanasGoo` (el PHP ya usaba CK.Goo). Tipo de gráfica y 2D · 3D: `Alternar`.
- KPIs: `KpiChispa`; accesos rápidos: `Dock`; avatares de la burbuja: `GrupoAvatares`; tarjetas `ck-card`; botones `ck-btn`.
- Colores fijos del PHP por grupo de módulo (`$dash_colores`, `COL.*`) → acento del módulo `var(--ck-acc)` y los semánticos.

## CSS propio · fase C (Tailwind, 3-dic-2026, PR #284)
- C-dsh1 (cabecera, período, «Ver como»), C-dsh2 (Ahora, pulso, Hoy, mapa de calor, flujo, Explorar, Tus módulos) y
  C-dsh3 (página, esqueleto, fallos, e-CF, Mi panel, Panel principal de Gestionar usuario y TV) con Tailwind.
- Clases en `modulos/inicio/clases.ts`; utilidades propias en `estilos/tokens-dashboard.css` (prefijo `panel-tv` en la TV:
  la Agenda ya usa `*-tv`). Se borraron `dashboard.css`, `dashboard-2.css` y `dashboard-tv.css`.
- R7 (aprobado por Carlos): el acento ya no pinta texto ni íconos; va en rellenos, barras e indicadores.
- El esqueleto usa `Skeleton` de `components/ui` (pulso suave en vez del brillo propio).
- Los dos ajustes de contraste en claro que tocaban piezas del kit (`.ck-kpic__c.is-up` y la meta de las gráficas)
  pasaron a sus hojas del kit.
- Errores del PHP/viejo corregidos: en la TV, la burbuja vacía de «En pausa» salía como un punto (su regla vivía en una
  hoja que la TV no cargaba); la regla de imprimir y la de foco ya no se filtran a otras pantallas.
- Probado con datos ficticios a 360, 768 y 1366 px, en claro y oscuro, estados normal, cargando y error: sin desborde ni
  errores de consola.

## Diferencias aceptadas
- Sin coverflow que gira solo ni mazo que avanza solo (WCAG 2.2.2): filas deslizables y cola de lo urgente.
- «Ver como» con permiso propio en vez de por rol (mismo efecto: superadmin y admin lo tienen).
- Finanzas: el permiso del bloque de dinero pasa a `puede_ver_finanzas` (plan §3); se conserva el «o» del PHP mientras convivan
  (`puede_ver_contabilidad` o `puede_ver_reportes` también lo abren).
- Aprobadas por Carlos en dash-8 (28-nov), quedan como en Ecognia:
  - «Nueva cita» y tocar una próxima cita llevan a la Agenda (el PHP abría un modal dentro del panel).
  - Sin «Ver dashboard» se ve una bienvenida con accesos (el PHP mandaba a la Agenda).
  - Las gráficas se ocultan sin «Ver gráficos» (el PHP no tenía ese permiso aparte).
  - Período personalizado de hasta 1,100 días y comparación con el mes anterior, igual que Reportes (el PHP: 800 días y
    los mismos días justo antes).
- Burbuja de estado como mini ventana emergente (Carlos, dash-8): se abre al pasar, tocar o con el teclado; el pico queda
  marcado en la barra (ya no arranca abierta: con la burbuja flotante, varias abiertas tapaban el panel).
- «Hay datos nuevos · Congelar» de la ficha quedó como el PHP: menú ⋯ «Auto-actualizar» (recordado) y sin refrescar
  mientras hay un modal abierto.
- Errores del PHP corregidos: «Firmados» de Documentos ya no cuenta revocados (R40b); Médicos no muestra citas sin
  permiso de Agenda; PACS pendientes con los estados reales; notas por su fecha; stock bajo solo de ítems activos.

## Notas para soporte
- La bitácora: el PHP anotaba cada visita (`ver_dashboard`); Ecognia no, para no llenarla. Sí anota exportar, compartir y
  los cambios del panel de otro usuario (dash-3, dash-5).
- Datos de los bocetos: `boceto-dash/datos.ts`, inventados (sin pacientes). Prefijo CSS del boceto: `bd-`.
- El 3D es SVG isométrico propio (sin WebGL): frente = acento, lado más oscuro y tapa más clara con `color-mix`.
