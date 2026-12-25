# Dashboard (`dashboard`)

Ficha de paridad de dash-0 (`docs/plan-dashboard.md`). Los bocetos de `/kit` › «Boceto · Dashboard» ya se retiraron: la
pantalla real está en `/` desde dash-3.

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
| Pantalla | `apps/web/src/modulos/inicio/` → `/` (dash-3 ✓; desde la fase C, Tailwind: `modulos/inicio/clases.ts` y `estilos/tokens-dashboard.css`) |
| Gestionar usuario › Panel principal | `apps/web/src/modulos/usuarios/` (dash-5 ✓) |

## Reestructuración (qué cambia de lugar o de orden)
- **Tres capas** (plan §1): Ahora (cabecera, que se desplaza con el contenido desde el 30-nov; frase de estado, lo urgente, accesos) → Cómo vamos (pulso, principal,
  calor, módulos) → Explorar. El orden de las secciones sigue saliendo del perfil, como `dash-perfil.php`.
- El **mazo de avisos** de «Hoy» pasa a la **cola de lo urgente** (chips que abren el lugar exacto), arriba.
- Los **chips del encabezado** (citas hoy, por atender, cobrado hoy, avisos) quedan en la tarjeta «Hoy» y en la frase.
- **Explora** y **Tus módulos** dejan el carrusel 3D que giraba solo (coverflow): fila deslizable con scroll snap, que no se
  mueve sola (WCAG 2.2.2). El detalle de cada módulo se abre igual.
- **Período** con `PestanasGoo` (como el PHP); «Más» con mes anterior, trimestre y personalizado.
- **Ver como** pasa a ser el permiso `puede_dashboard_ver_como` (hereda de `puede_configurar_sistema`) en vez de «superadmin o admin».
- **Auto-actualizar cada 2 min** (menú ⋯, recordado) como el PHP; «Hay datos nuevos · Congelar» no se hizo (ver «Diseño
  normalizado al kit»).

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
- [x] Saludo según la hora (buenos días / tardes / noches) con el primer nombre y la fecha larga en español
- [x] Perfil del panel (chip con ícono y lema) según el rol: superadmin y admin → Vista general; médico → Mi consulta;
      contabilidad → Finanzas; asistente → Recepción; enfermera → Enfermería; rol desconocido → Vista general
- [x] «Ver como» los 5 perfiles (solo orden y foco; los datos siguen siendo los del usuario)
- [x] Rangos: Hoy, 7 días, 30 días, Mes (por defecto), Año, y en «Más»: Mes anterior, Trimestre, Personalizado (desde/hasta)
- [x] Texto del período y «actualizado hace…» (se refresca cada 15 s)
- [x] Botón «Nueva cita» (con `puede_crear_citas`) que abre el modal de la Agenda; tocar una próxima cita abre su detalle
- [x] Menú ⋯: Actualizar ahora, Auto-actualizar (recordado), Exportar CSV, Imprimir
- [x] Accesos rápidos del perfil (solo los módulos que el usuario puede abrir; si hay menos de 2, no se muestran)
- [x] Aviso de error con «Reintentar»; esqueleto al cargar la primera vez; recarga silenciosa al volver a la pestaña (> 2 min)
- [x] «No hay información para mostrar» cuando el usuario no tiene permiso para ningún bloque
- [x] Diagnóstico «N dato(s) no disponible(s)» con el detalle, **solo para el superadmin**
- [x] Las gráficas se vuelven a pintar al cambiar el tema

### Secciones
- [x] **Pulso** (4 KPIs con minigráfica, conteo animado y variación): Ingresos (citas cobradas), Flujo neto (egresos),
      Citas (y % por la web), Asistencia (anillo, inasistencia); si faltan, Disponible, Ticket promedio o el 1.er KPI de un módulo
- [x] **Principal:** Flujo de efectivo (barras/líneas, ingresos vs. egresos, neto acumulado con interruptor, leyenda con totales)
      o, sin Finanzas, Citas por estado; junto a **Hoy** (citas hoy, por atender, cobrado hoy con variación, avisos, 8 próximas citas)
- [x] **Mapa de calor** día × hora (sin canceladas), leyenda, tooltip con promedio por día de la semana, flechas y Esc,
      totales por día y la lectura rápida: día más ocupado, hora pico, hora más tranquila, mañana frente a tarde; nota con «Hoy»
- [x] **Explora**, filtro por área (Todo / Finanzas / Agenda): Métodos de pago, Servicios estrella (RD$ / citas, top 8),
      Ingresos por médico (top 6), Cuentas y saldos (cajas y bancos, cuenta enmascarada ••••1234), Origen de los ingresos,
      Movimientos de cuentas por tipo, Citas por estado, Estado de las citas (dona), Cómo agendan (canal)
- [x] **Tus módulos** (primero los del perfil): Pacientes, Médicos, Empresas, Evaluación médica, Nota de evolución,
      Documentos legales, Ítems, Certificados, PACS, Recetas e indicaciones; cada uno con su KPI principal, 3 más, minigráfica
      o distribución, y el detalle (KPIs + tendencia + distribuciones) con «Abrir <módulo>»
- [x] Cada gráfica: tipo (barras/líneas), Ampliar, Ver como tabla, Descargar imagen

### Datos (`dashboard-data.php`): KPIs y reglas
- [x] Rango calculado hasta hoy (`hasta_calc`) para KPIs y dinero; la gráfica de citas y el mapa de calor van hasta el final
      del período con las citas ya agendadas, como `$rng` del PHP (corregido el 3-dic); período anterior de la misma duración; agrupación día (≤ 62 días), semana (≤ 200) o mes
- [x] Ingresos = citas `confirmada`/`completada` (`costo_final`); en Ecognia, **lo cobrado** (como rep-1), sin contar dos veces
- [x] Finanzas: ingresos (período, hoy vs. ayer), ticket promedio, citas cobradas, descuentos, proyectado 30 días, gastos,
      neto, disponible (cajas + bancos), asientos en borrador, alertas contables sin leer
- [x] Agenda: total, hoy con desglose por estado, completadas, pendientes, canceladas, no-show, inasistencia (y su variación en
      puntos), asistencia, % por la web, serie por estado, calor, próximas 8, origen
- [x] KPIs de cada módulo, iguales al PHP (ver `dashboard-data.php` líneas 380–600)
- [x] **Alertas** ordenadas por gravedad: citas de hoy sin confirmar; inasistencia ≥ 25 % (con ≥ 10 citas); evaluaciones
      finalizadas sin nota; ≥ 5 evaluaciones en borrador; documentos pendientes de firma; productos con stock bajo;
      certificados por vencer (15 días) y vencidos; PACS urgentes, sin informe y con más de 6 meses; asientos en borrador;
      alertas contables sin leer
- [x] Si una consulta falla, ese dato sale vacío y el resto sigue (en Ecognia: por bloque, con «Reintentar»)
- [x] Nunca se consultan ni muestran logs del sistema; se registra `ver_dashboard` en la bitácora

### Exportaciones
- [x] CSV con BOM: Finanzas (KPIs + serie), Agenda (KPIs) y cada módulo; nombre `panel-<desde>_<hasta>.csv` (va a la bitácora; antes `dashboard-…`)
- [x] Imprimir; PNG de cada gráfica

### Nuevo en Ecognia (plan aprobado, no está en el PHP)
- [x] Vista 2D · 3D y burbuja de estado en barras y mapa de calor (§2) · frase de estado · cola de lo urgente
- [x] Barras fantasma, promedio, meta, días fuera de lo normal, repetir el período, de la burbuja al detalle
- [x] Indicadores de §6b-A (no-show, espera en sala, primer hueco, ocupación, tiempo de informe PACS, ciclo del dinero,
      pacientes nuevos y recurrentes, inventario crítico), bullet chart, cascada «¿Qué cambió?», proyección, año anterior
- [x] Mi panel (`puede_personalizar_dashboard`), modo privado, modo reunión/TV, instantánea
- [ ] Alertas por umbral (necesitan el Communication Hub) y envío programado (necesita el motor de rep-7): bloqueados,
      son nuevos de Ecognia (no están en el PHP)
- [x] Gestionar usuario › «Panel principal»: vista, qué verá (✔ / 🔒 con el permiso que falta), personalizar, restablecer

### Diseño
- [x] Celular · [x] Tablet · [x] Escritorio · [x] Claro · [x] Oscuro · [x] Menú lateral abierto y cerrado · [x] 240 px

## Diseño normalizado al kit
- Período y área de Explora: `PestanasGoo` (el PHP ya usaba CK.Goo). Tipo de gráfica y 2D · 3D: `Alternar`.
- KPIs: `TarjetaCifra` (era `KpiChispa`, ui-3b); accesos rápidos: `Dock`; avatares de la burbuja: `GrupoAvatares`; tarjetas `ck-card`; botones `ck-btn`.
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

## Revisión impecable (3-dic-2026, cierre)
Kit 100 % (`npm run auditar-kit`); auditores de código, paridad y UI, y critique + audit + polish con `ecovita-diseno`.
Carlos aprobó todo. Aplicado:
- **Período completo** (paridad, pedido de Carlos): «Citas por día» muestra todos los días del período y las citas ya
  agendadas; el mapa de calor cuenta el período completo y va al menos de 8 a. m. a 5 p. m. (como `renderCalor`). KPIs y
  dinero siguen hasta hoy.
- **Mapa de calor 3D** (kit `Calor3D`): lienzo del tamaño de la cuadrícula y centrado (antes, hueco a la derecha); los días
  van en el borde de adelante, donde ninguna columna los tapa; la burbuja queda sobre su celda.
- **Gráficas de barras** (kit `BarrasEstado`): «Promedio» a la izquierda (el botón ▷ lo tapaba); «Meta» bajo su línea; el
  botón ▷ no sale al imprimir (la clase de `clases.ts` no funcionaba).
- Hoy: la hora ya no pisa el nombre (columna de 5.75rem, igual en todas las filas). Al imprimir no salen el período ni las
  fechas personalizadas. «Tus módulos»: «RD$» y el monto no se parten. Barra de la meta visible (ya fallaba antes).
  Tarjetas sin hueco al estirarse (`items-start`). «Lo urgente» termina en «…» a 240 px.
- Panel principal (Gestionar usuario) y enlace de TV: una respuesta tardía ya no pisa los datos de otro usuario.
- TV: con el acento de la paleta (`ck-page`) y la tarjeta del kit (`ck-card`). Dona «Estado de las citas» y «Citas por
  estado» con los colores semánticos del kit.
- Orden: sin código muerto, medidas en rem o tokens, clases de enganche como `data-*` (`data-panel-dash`, `data-rangos-dash`,
  `data-marca-tv`) y `no-unknown-classes` activo en el Dashboard (también revisa las constantes de `clases.ts`).
- Saltos al cargar (CLS 0.49 a 240 px, 0.12 a 1440): vienen del pie de página del marco (`eco-footer`), que se ve antes
  del contenido y luego baja; no del esqueleto del Dashboard. Va aparte, porque toca el marco de todos los módulos.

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
- El 3D es SVG isométrico propio (sin WebGL): frente = acento, lado más oscuro y tapa más clara con `color-mix`.

## Parte B · M1 · Cero clases viejas (24-dic-2026, Carlos: «cero CSS viejo en cada módulo y la rapidez»)

- Inicio usa `Pagina`, `CabeceraPagina` (gana `clase`, `claseTexto`, `claseSub` y `claseAcciones`), `Apilado`,
  `Tarjeta libre` (la tarjeta del kit sin relleno fijo; acepta `como="article"`, `"aside"`, `"button"`…), `Campo`,
  `Seleccion` y `Rotulo` (pieza nueva: el rótulo pequeño de un grupo). `sr-only` en lugar de `ck-sr`.
- Clases `ck-*` de estilo en Inicio: 60 → 0. Quedan solo selectores que apuntan a piezas del kit (descargar la imagen
  de una gráfica, el clic en la TV) y los tokens `--ck-*`. Inicio no tiene hoja propia (sus `@utility` ya son Tailwind).

## Parte B · M0 · Línea base (24-dic-2026, `docs/plan-ui-por-modulo.md`)

Medido en local con datos ficticios (`tools/auditoria/levantar.sh`: 18 citas de muestra, superadmin), ruta `/`, después de M1:

| Medida | Valor |
|---|---|
| Hojas CSS propias · `style={{}}` | 0 · 4 (la barra de la meta en `Bala` y la barra del saldo en «Cuentas y saldos») |
| Clases `ck-*` de estilo en los TSX | 0 (quedan 6 selectores que apuntan a piezas del kit: descargar imagen, instantánea, clic en la TV, dock) |
| `auditar-kit` | 100 % |
| Capturas 390 y 1440, claro y oscuro, estados normal · cargando · vacío · error | sin página más ancha; saltos 0,003–0,013; el único error de consola es el 500 simulado del estado «error» (sale «Reintentar») |
| `medir.cjs` (perfil modesto, mediana de 3) | esqueleto 2 967 ms · título 3 064 · listo 3 064 · 569 KB (2.ª 47) · cambio 129 ms · saltos 0,002 · 38 fps · tareas largas 279 ms |

Frente a la línea base del 8-dic: título −476 ms, saltos −0,023 y +23 fps; pesa 45 KB más. Capturas de antes en
`/mnt/project-files/inicio-m0/`.

Lo que se ve y entra en las fases siguientes:
1. **M2 · Gráficas.** «Citas por día» se estira hasta el alto de la tarjeta «Hoy» y deja la gráfica con mucho aire en
   escritorio. «Estado de las citas» (dona) tiene 6 partes (el plan dice hasta 5) y su leyenda ocupa 3 líneas. Las 4
   `style={{}}` de las barras de meta y saldo pasan a Tailwind.
2. **M1/M7 · Orden de Explorar.** Las tarjetas tienen altos distintos y la rejilla deja huecos (una tarjeta sola en la
   última fila).
3. **M4 · Rapidez.** Es la ruta de entrada: 569 KB y título a 3,1 s en el equipo modesto. Se revisa qué se puede bajar
   después de pintar (Explorar, Tus módulos, modales de TV y Mi panel).

## Parte B · M2 · Gráficas (24-dic-2026)

`auditor-graficas`: 1 crítico, 4 importantes y 5 mejoras. Arreglado:
- **Modo privado** (GRA-001, crítico): la burbuja de las barras mostraba el desglose en crudo y los ejes los montos
  («125k»). Kit: `BarrasSeries` acepta `formatoEje` y la burbuja muestra el desglose ya escrito (`t`, moneda es-DO);
  Inicio oculta los ejes de dinero con «••••» en modo privado (flujo de efectivo, Explorar y la tendencia de los módulos de dinero).
- «Descargar imagen» solo aparece cuando la vista es un SVG (GRA-002): las barras horizontales y el calor en 2D no lo son.
- Dona «Estado de las citas» solo con los estados que tienen citas: la leyenda ya no lista partes en cero.
- La barra de la meta (`Bala`) y la del saldo de cada cuenta pasan a SVG: fuera los 4 `style={{}}` y la utilidad `barra-cuenta`.
- Comentarios sin referencias al CRM viejo (GRA-009).

Quedan para que Carlos decida (se le muestran en M7): estado vacío cuando todo está en 0 (GRA-003), la TV sin 2D · 3D
porque no se toca (GRA-004), la «Tendencia» de cada módulo en línea en vez de barras (GRA-005) y «Ver como tabla» y
2D · 3D dentro de «Ampliar» (GRA-007/008).

## Parte B · M3 · Formularios (24-dic-2026)

`auditor-formularios-validacion`: 2 importantes y 3 mejoras, todos arreglados:
- **Período personalizado** con `Fecha` del kit y el error bajo el campo: las dos fechas, «Hasta» no antes de «Desde» y
  hasta 1,100 días (`rangoPersonalizadoSchema` en shared, con prueba; la API recorta igual). Botón «Aplicar período».
- **Mi panel**: botón Cancelar, «¿Descartar los cambios?» al cerrar con cambios (`useCambios`) y confirmación antes de
  «Restablecer el panel». El botón pulsado muestra que trabaja (`ocupado`).
- **Enlace para TV**: confirmar antes de quitarlo o cambiarlo (las pantallas que lo usan dejan de ver el panel);
  «Copiar enlace», «Abrir enlace», «Quitar enlace», «Cambiar enlace» con la nota debajo; el campo es `type="url"`.

## Parte B · M4 · Rapidez (24-dic-2026)

- La dona (la única gráfica de Chart.js del panel, ~65 KB comprimidos) baja cuando su lugar está por verse (`useAlVer`;
  al imprimir también), con un hueco del mismo alto para que nada salte.
- El período personalizado (el calendario del kit) y los modales «Mi panel» y «Enlace para TV» bajan al usarse.
- `medir.cjs` (perfil modesto, mediana de 3) frente a M0: esqueleto 2 967 → **1 890 ms**, título 3 064 → **2 619 ms**,
  primera visita 569 → **485 KB**, cambio de módulo 129 → 99 ms, saltos 0,002.

## Parte B · M5 · Textos (24-dic-2026)

`auditor-textos`: 25 hallazgos (2 altos). Aplicados:
- Errores con salida: sin conexión, bloque que no se calculó o tardó, imagen de la instantánea, panel de TV, permiso para personalizar.
- Plurales sin «(s)» y singular con 1 (datos no disponibles, asientos en borrador, anulaciones ANECF, estudios de PACS, citas agendadas).
- «frente a ayer»; «existencia baja» como Inventario; «Usa primero los que vencen antes»; «Riesgo alto/medio».
- Botones con objeto: «Abrir la agenda», «Abrir Ventas», «Aplicar período»; la frase del día ya no pasa a minúscula las siglas.
- El permiso se nombra como en el catálogo: «Ver el panel principal».

No aplicados (cambian términos de todo el CRM o lo ya aprobado; se le muestran a Carlos): «Panel principal» en vez de
«Dashboard» en el CSV y su nombre de archivo (TXT-013), fechas del CSV en dd/mm/aaaa (TXT-014), un solo término para
Egresos/Gastos/Flujo neto (TXT-015), «Promedio por cobro» en vez de «Ticket promedio» (TXT-017) y «Actualizar solo» (TXT-020).

## Parte B · M6 · Celular, oscuro y accesibilidad (24-dic-2026)

Capturas a 240, 390, 768 y 1440 px, en claro y oscuro, con axe: **0 fallas de accesibilidad**, sin página más ancha y
sin errores de consola. Saltos 0,003–0,013 desde 390 px; a 240 px, 0,076, que viene del pie del marco (ya anotado en la
revisión del 3-dic: va aparte porque toca a todos los módulos).

## Parte B · M7 · Cierre (24-dic-2026)

- `probador-botones`: 122 controles probados, 1 falla. «Descargar imagen» de «Citas por día» bajaba como `download`
  sin extensión (el acento del nombre): kit `nombreArchivo()` en `kit/graficas/imagen.ts`, con prueba (BTN-001).
  «¿Descartar los cambios?» de Mi panel ya no dice «Lo que escribiste» (`useCambios` acepta el texto, BTN-003).
- `guardian-espaciado`: arreglado lo nuevo de esta ronda («Aplicar período» deja de ser un segundo botón principal,
  ESP-106) y los botones de «Mi panel» llegan a 48 px en táctil con 8 entre ellos (ESP-105). El resto (ESP-101 a 104,
  107 y 108: escala 8/16/24, relleno de 24 en escritorio, relleno igual en las tarjetas de «Tus módulos») cambia cómo
  se ve lo ya migrado y espera el sí de Carlos, junto con las propuestas de M0, M2 y M5.
- `auditar-kit` 100 %, axe sin fallas, `npm run verificar` en verde.

## Parte B · Cierre visual (24-dic-2026, Carlos: «Todo lo propuesto»)

- **Espaciado** (ESP-101 a 108): escala 8/16/24 en Inicio; tarjetas con 16 px de relleno en el celular y 24 en
  escritorio; «Tus módulos» con relleno igual en los 4 lados (el título deja libre el lugar del ↗); filas de «Mi panel»
  y del detalle de cada módulo sin caja de fondo, separadas por una línea (sin cajas dentro de cajas).
- **Explorar sin huecos:** columnas de 20 rem que se llenan de arriba abajo.
- **«Citas por día» sin aire:** la gráfica fija el alto de la fila y «Hoy» desplaza su lista dentro de la tarjeta
  (utilidad `alto-fila`, solo con las dos columnas). La página a 1440 px pasa de 2 957 a 2 472 px de alto.
- **Gráficas:** «Sin citas/cobros en este período» cuando todo está en 0 (GRA-003); la «Tendencia» de cada módulo en
  línea (GRA-005); «Ampliar» con su 2D · 3D (GRA-008); «Ver como tabla» del mapa de calor: un día por fila con su total
  y su hora pico (GRA-007). Kit: «Promedio» y «Meta» de `BarrasEstado` con el formato de la gráfica (en modo privado no
  muestran el monto). La TV sigue en 2D: es una pantalla que nadie toca.
- **Términos:** «Gastos» (antes «Egresos»), «Neto del período» (antes «Flujo neto»), «Promedio por cobro» (antes
  «Ticket promedio»), «Actualizar solo: sí/no»; el CSV se llama `panel-<desde>_<hasta>.csv`, se titula «Panel
  principal · Ecognia» y lleva las fechas en dd/mm/aaaa.
- Capturas de antes y después en `/mnt/project-files/inicio-cierre/`. axe sin fallas; sin página más ancha.

## con-5 · Panel del médico (25-dic-2026)
Plan `docs/plan-consultorio.md` §4.2 y §4.3. El perfil «Mi consulta» deja de traer las secciones del centro.
- [x] Seis tarjetas: Por atender hoy, En consulta, Seguimientos (14 días y vencidos), Por firmar (evaluaciones, notas e
  informes de PACS en borrador), Mi agenda (7 días, con feriados y ausencias) y Mis cifras (semana, mes y diagnósticos de 90
  días). Cada una muestra 6 filas y el total, y falla sola con su «Reintentar».
- [x] «Atender siguiente» pasa a consulta al primero que espera en la sala.
- [x] Mi panel ordena y oculta estas tarjetas; lo ordenado en otro perfil se conserva.
- [x] CSV sin nombres de pacientes; la instantánea dice «Mi consulta» y respeta el modo privado.
- **De quién son los datos lo decide la API** (`tablero/medico.ts`): el médico sale de la sesión y no se consulta ningún
  bloque del centro. Pedir `vista` o `mios` por la URL no cambia nada. Sin ficha de médico no se consulta nada.
- «Mías / Todas» solo le sale al superadmin que también es médico. El superadmin sin ficha ve lo de todos.
- El modo reunión sin clave responde 403 a quien tiene este panel, porque son cifras del centro. El enlace con clave sigue.
- Un médico que necesite números del centro recibe otra vista en Gestionar usuario › Panel principal.

## con-6 · Tarjetas otorgadas (25-dic-2026)
Plan `docs/plan-consultorio.md` §4.1 (D6). La regla está en `packages/shared/src/dashboard-tarjetas.ts`, migración 151.
- [x] Tres capas: permisos → tarjetas otorgadas (las del usuario o, si no tiene, las de su perfil; sin marcar nada, todas) →
  «Mi panel», que solo ordena y oculta lo otorgado.
- [x] Gestionar usuario › «Panel principal»: «Las de su perfil» o «Elegirlas»; la que sus permisos no dejan ver sale
  bloqueada con el permiso que falta. Gestión de usuarios › «Paneles por perfil»: las de cada perfil. Mínimo una tarjeta.
- [x] Lo no otorgado ni se consulta ni viaja: sin «Gráfica principal y Hoy» no salen nombres de pacientes; sin ella y sin
  «Pulso», tampoco los indicadores; sin «Explorar», no van las cuentas. El modo reunión respeta lo mismo.
- [x] El superadmin siempre ve todas y con «Ver como» comprueba lo que trae cada perfil. «Ver como» no da tarjetas de más.
- [x] Quien está unido a la ficha de un médico activo cae solo en «Mi consulta» (menos administrador y superadmin).
- Lo marcado para otro perfil no cuenta: si a un médico se le cambia la vista, hereda las del perfil nuevo.
- Si no se puede leer lo otorgado, el panel falla con «Reintentar»: nunca lo enseña todo. Cada cambio va a la bitácora.

## con-7 · Panel de Recepción (25-dic-2026)
Plan `docs/plan-consultorio.md` §4.3. El perfil «Recepción» deja de traer las secciones del centro (pulso, e-CF, módulos).
- [x] Cinco tarjetas, que el superadmin otorga como en con-6:
  - **Llegadas y sala de espera**: quién espera (por orden de llegada, con los minutos) y quién falta por llegar. «Llegó»
    marca la llegada y ofrece «Deshacer», que quita solo esa llegada. Quien pasó 30 minutos de su hora va al final.
  - **Por cobrar antes de atender**: citas de hoy con costo y sin pagar, con el monto y el total. «Cobrar» abre la cita en
    la Agenda; si ya tiene factura con saldo, «Ver factura» abre Ventas. No salen las que cubre completas la ARS ni las
    facturas a crédito que vencen después de hoy.
  - **Confirmar las citas de mañana**: WhatsApp con el mensaje escrito (lo envía la persona) y «Confirmar». Avisa si es feriado.
  - **Riesgo de no venir**: solo con motivo (faltas anteriores, o primera vez por la web), con «Llamar» y WhatsApp.
  - **Mis tareas**: las de hoy y las atrasadas, con «Hecha».
- [x] Modo privado: oculta nombres, montos, teléfonos y el título de las tareas. El CSV lleva solo totales; la instantánea dice «Recepción».
- **La API** (`tablero/recepcion.ts`) solo consulta lo otorgado y con permiso; nunca manda cédula, alergias ni notas. Sin
  `puede_cambiar_estado` la fila se ve y el botón no.
- El modo reunión sin clave responde 403 a quien tiene este panel, como con el del médico.
- **Agenda:** `estado` acepta `desde` (el estado que se vio) y responde 409 si otra persona lo cambió: así no se revive una
  cita cancelada. Marcar la llegada solo vale para las citas de hoy.
- Cae solo en este panel el rol «asistente»; a los demás se les fija la vista en Gestionar usuario › Panel principal. Lo
  marcado antes para Recepción con tarjetas del centro ya no cuenta: ve las cinco.
