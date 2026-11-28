# Plan del Dashboard (panel principal) por fases — aprobado, 28-nov-2026

> **Aprobado por Carlos (28-nov-2026), con las 10 decisiones tal como se proponen (§6 y §6b-E).** Se construye fase por
> fase (dash-0 … dash-8), en un chat nuevo. Carlos (28-nov) lo pidió
> antes que flu-3 y fin-10. El Dashboard tiene que ir según el usuario y sus permisos, que se manejan en Gestionar usuario.
> Además, toda gráfica 2D de barras o de cuadrícula del CRM tiene que tener su vista **3D**, con un mensaje emergente de
> estado en la barra del día de más flujo y en el mapa de calor.
>
> Las imágenes que mandó (Tasks shipped, Types of Webpage Layouts y Scroll Patterns) son **referencia de funciones y de
> experiencia**, no un diseño para copiar. Todo se arma con el kit (`apps/web/src/kit/`), el acento del módulo y
> Personalizar.

## 0 · Dónde estamos
- **Ecognia hoy:** `/` (`modulos/inicio/PaginaInicio.tsx`) es solo un saludo. Figura como ⬜ en `docs/modulos/README.md`.
- **CRM PHP** (`dashboard.php`, `dashboard-data.php`, `assets/js/dashboard.js`, `includes/dash-perfil.php`, R55–R62).
  Se migra todo, con paridad completa:
  - un **perfil por rol**: Vista general, Mi consulta, Finanzas, Recepción y Enfermería, cada uno con su orden de
    secciones y sus accesos rápidos;
  - **«Ver como»** para el administrador;
  - rangos de fecha: hoy, 7 días, 30 días, mes anterior, trimestre, año y personalizado, con la variación contra el
    período anterior;
  - las secciones **pulso** (KPIs con su minigráfica), **principal** (agenda y flujo de dinero), **mapa de calor**
    (día × hora, con tooltip y teclado), **explora** (métodos de pago, servicios, médicos, origen) y **tus módulos**
    (carrusel de tarjetas que abre su detalle);
  - **alertas**, exportar a CSV, diagnóstico solo para el superadmin y el aviso «sin permiso para ver nada».
- **Permisos que ya existen** (catálogo del PHP): `puede_ver_dashboard`, `puede_ver_estadisticas`, `puede_ver_graficos`
  y `puede_ver_finanzas`, más el `puede_ver_*` de cada módulo.
  **Regla del PHP que se conserva:** el perfil solo cambia el orden y el foco; qué datos ve cada uno lo deciden sus
  permisos, nunca el rol.
- **No se duplica:** el **Tablero de Finanzas (fin-11)** y Reportes (`plan-reportes.md`) usan los mismos bloques de datos
  que arma este plan. Se calcula una vez y se muestra donde haga falta.

## 1 · Idea central: «el panel que te conoce»
Un Dashboard que no muestra *datos*, sino **lo que esa persona tiene que saber y hacer ahora**. Tres capas:

1. **Ahora** (arriba, siempre visible): saludo, perfil y rango; una **frase de estado** escrita en lenguaje claro
   («Hoy llevas 18 citas, 3 más que un martes normal; la sala está llena a las 10 a. m.») y la **cola de lo urgente**
   (cosas que se tocan y abren el lugar exacto: 4 informes sin firmar, 2 cobros pendientes, 1 lote de ARS por vencer).
2. **Cómo vamos** (el cuerpo): KPIs con su tendencia, la gráfica principal (2D/3D), el mapa de calor y los módulos.
3. **Explorar** (abajo, a demanda): métodos de pago, servicios, médicos, origen, equipo.

Lo innovador, sin salirse del kit:

| Idea | Qué hace | Por qué ayuda |
|---|---|---|
| **Burbuja de estado** | Al tocar o pasar por una barra o celda sale una tarjeta flotante con la fecha, el valor, «3× el promedio», el chip **Día pico**, el desglose por estudio o médico (los 4 mayores) y quiénes participaron. La del día de más flujo aparece **fijada** al cargar (se puede cerrar). | Es lo que pidió Carlos: el dato importante sale solo, sin buscarlo. |
| **Vista 3D** | Alternar **2D · 3D** en cada gráfica de barras y en cada mapa de calor. El 3D es isométrico: barras como columnas y el mapa de calor como un «horizonte» de semanas × días. | Se ve de un golpe dónde se acumula el trabajo. |
| **Barras fantasma** | El período anterior se dibuja detrás, translúcido, en 2D y en 3D. | Se compara sin leer números. |
| **Repetir el período** | Un botón ▶ recorre el rango día por día y las columnas crecen en orden (sin animación con «reducir movimiento»). | Sirve para entender el ritmo de la semana o del mes, y para presentar en reuniones. |
| **Días fuera de lo normal** | Marca con un punto los días que se salen de lo normal (más de 2 desviaciones del promedio de ese día de la semana), con su explicación en la burbuja. | Avisa sin que nadie tenga que mirar todo. |
| **De la burbuja al detalle** | Cada burbuja trae «Ver las citas de ese día» o «Ver esas facturas», que abre el módulo ya filtrado. | El panel lleva a actuar, no solo a mirar. |
| **Meta** | Una línea punteada con la meta del período (si Carlos la configura), y la burbuja dice cuánto falta. | Da contexto al número. |
| **Mi panel** | Cada usuario oculta, ordena o fija tarjetas (con botones y arrastre, nunca solo con el mouse). Se guarda por usuario. | El panel es de quien lo usa. |
| **Instantánea** | «Compartir» guarda la vista como imagen o PDF con la fecha y el rango, y queda en la bitácora. | Para enviarla por WhatsApp o en una reunión. |

Patrones de las imágenes que **sí** se usan:
- **Bento / cuadrícula** de tarjetas de distinto tamaño;
- **cabecera fija** con los filtros (sticky);
- **aparición al hacer scroll** con fade sutil (scroll triggered);
- **scroll snap** en el carrusel de módulos del celular.

Los que **no** se usan, porque no sirven en un CRM: parallax, scroll infinito, zoom al hacer scroll y scrollytelling.

## 2 · Condición nueva para TODO el CRM: gráficas 2D con su vista 3D (regla de Carlos, 28-nov-2026)
- **A qué aplica:** gráficas de **barras** (verticales, horizontales, apiladas) y **mapas de calor** o cuadrículas.
  **No aplica** a líneas, donas, áreas polares ni tortas. Un 3D de esas gráficas deforma las proporciones y engaña, así
  que siguen en 2D.
- **Cómo se ve:**
  - Dentro de la tarjeta de la gráfica va un `Alternar` con **2D · 3D**, del kit, sin contenedor a lo ancho.
  - Arranca en **2D**. La elección se recuerda por usuario y por gráfica, solo en el navegador.
- **Burbuja de estado (obligatoria en 2D y en 3D):**
  - En la barra o celda **mayor**, la burbuja sale fijada al cargar, con el chip **Pico**.
  - En las demás, sale al tocar, al pasar el mouse o con el foco del teclado.
  - Contenido mínimo: la etiqueta (fecha o categoría), el valor con su unidad y la comparación (× promedio o % contra
    el período anterior). Opcionalmente, el desglose de los 4 mayores y la acción «Ver detalle».
  - Fondo oscuro de alto contraste en claro y en oscuro, igual que la referencia, con el acento del módulo en el chip.
- **Accesibilidad:**
  - Cada barra o celda se recorre con las flechas; Enter abre la burbuja y Esc la cierra.
  - La gráfica tiene una **tabla equivalente** oculta para lectores de pantalla.
  - Con «reducir movimiento», el 3D queda sin giro ni crecimiento.
  - En táctil, un toque abre la burbuja y otro toque fuera la cierra. Nada depende del hover.
- **Rendimiento:**
  - El 3D es una pieza del kit en **SVG isométrico propio**: sin three.js ni WebGL, y se carga solo cuando alguien
    elige 3D (import diferido).
  - Presupuesto: menos de 25 KB gzip y 60 fps al girar con 400 barras.
  - Más de 400 celdas se agrupan (por semana o por hora).
- **Pieza del kit:**
  - `Grafica` (la de Chart.js de Reportes) se sube al kit como `kit/graficas/`.
  - Nacen `Grafica3D`, `MapaCalor` (2D y 3D) y `BurbujaEstado`, con su demostración en `/kit`.
  - `npm run auditar-kit` marca ✗ una gráfica de barras o de calor sin su vista 3D o sin burbuja.
- Se agrega a `CLAUDE.md` y a `docs/flujo-migracion.md` §1i, y la cumplen los módulos nuevos y los ya migrados (dash-7).

## 3 · Permisos y «Gestionar usuario»
- **Entrar al Dashboard:** `puede_ver_dashboard`. Sin él, `/` muestra solo el saludo y los accesos rápidos que sí puede
  abrir.
- **Cada tarjeta declara su permiso**, y la API ni siquiera calcula lo que el usuario no puede ver:

  | Tarjeta | Permiso |
  |---|---|
  | Agenda y mapa de calor | `puede_ver_citas` |
  | Dinero (flujo, métodos, ticket) | `puede_ver_finanzas` |
  | Servicios y médicos | `puede_ver_estadisticas` |
  | PACS | `puede_ver_pacs` |
  | Inventario | `puede_ver_inventario` |
  | Certificados | `puede_ver_certificados` |
  | Tareas | `puede_ver_tareas` |
  | Alertas contables | `puede_ver_contabilidad` |
  | Gráficas | `puede_ver_graficos`; sin él, se ven solo los KPIs |

- **En Gestionar usuario** (modal del usuario › nueva sección **«Panel principal»**):
  1. **Vista del panel:** Automática (según el rol, como el PHP), General, Mi consulta, Finanzas, Recepción o
     Enfermería.
  2. **Qué verá:** vista previa de solo lectura con las tarjetas que le dan sus permisos (✔ / 🔒 con el permiso que
     falta). Así el administrador entiende por qué alguien «no ve algo», sin adivinar.
  3. **Puede personalizar su panel** (sí o no).
  4. **Restablecer su panel** a la vista del perfil.
- **Permisos propios de Ecognia** (`PERMISOS_ECOGNIA`, heredan mientras el PHP no tenga la columna):

  | Permiso | Para qué | Hereda de |
  |---|---|---|
  | `puede_dashboard_ver_como` | «Ver como» otro perfil | `puede_configurar_sistema` |
  | `puede_personalizar_dashboard` | Ocultar, ordenar y fijar tarjetas | `puede_ver_dashboard` |

- **Ver como:** solo muestra el orden y el foco de otro perfil, **con los datos del propio administrador**. Nunca
  muestra datos de otra persona, igual que el PHP.
- **Bitácora:** exportar, compartir instantánea, cambiar la vista de otro usuario y restablecer su panel.

## 4 · Datos y rendimiento (sigue `plan-auditoria-final.md` § D)
- **Una sola petición** `GET /api/dashboard/datos?rango=&desde=&hasta=&comparar=`, que devuelve solo los bloques
  permitidos.
  - Cada bloque se calcula en paralelo y tiene su propio tiempo máximo: si uno falla, ese sale con «Reintentar» y los
    demás se ven (nada de carga a medias ni carga infinita).
  - Respuesta comprimida con `Server-Timing` por bloque (D2, D5).
- **Caché corta por bloque** (60 s para hoy, 10 min para períodos cerrados). La pantalla se pinta al instante con lo
  último guardado, sin parpadeo (§2b Fluidez). «Actualizar» trae lo nuevo.
- **Esqueleto con la misma forma que el contenido**, para que nada salte al cargar.
- **Sin consultas fila por fila:** cada bloque es una o dos consultas agregadas con sus índices.
- **Los bloques se comparten** con fin-11 (Tablero de Finanzas) y con Reportes, en un módulo `api/modulos/tablero/`.

## 5 · Fases
| Fase | Qué entrega | Cómo se cierra |
|---|---|---|
| **dash-0 · Diseño** | Bocetos en celular, tablet y escritorio, claro y oscuro, de: la vista general, Mi consulta, la burbuja de estado, la gráfica 2D/3D y el mapa de calor 3D, más la sección «Panel principal» de Gestionar usuario. Ficha de paridad `docs/modulos/dashboard.md` con todo lo del PHP. | Carlos aprueba los bocetos y las decisiones del §6. |
| **dash-1 · Piezas del kit** | `kit/graficas/`: `Grafica` (sube de Reportes), `BurbujaEstado`, `Grafica3D` (SVG isométrico, giro con arrastre y con botones ⟲ ⟳, fantasma del período anterior, repetir), `MapaCalor` 2D/3D, tabla equivalente y teclado. Demostración en `/kit`. Regla en `CLAUDE.md`, `flujo-migracion.md` §1i y `auditar-kit`. | Capturas en 240–1440 px, claro y oscuro; 60 fps; peso dentro del presupuesto. |
| **dash-2 · API** | `/api/dashboard/datos` con bloques por permiso, rangos y comparación (paridad con `dashboard-data.php`), días fuera de lo normal, pico y desglose para la burbuja, `Server-Timing` y caché. | Pruebas por rol con datos ficticios: cada rol recibe solo sus bloques. |
| **dash-3 · Pantalla** | `/`: cabecera fija (saludo, perfil, rango, comparar), frase de estado, cola de lo urgente, accesos rápidos, pulso, principal, mapa de calor, módulos (carrusel con detalle), explora, alertas y exportar CSV. Bento con `ck-card` y aparición al hacer scroll. | Paridad completa con el PHP + Impeccable (`critique`, `audit`, `polish`). |
| **dash-4 · Perfiles** | Mi consulta, Finanzas, Recepción y Enfermería con su orden, foco y accesos; «Ver como». | Capturas de cada perfil para Carlos. |
| **dash-5 · Gestionar usuario** | Sección «Panel principal» del §3, los permisos propios y la bitácora. | `auditor-roles` con recepción, médico, caja, contabilidad, admin y superadmin. |
| **dash-6 · Mi panel e innovación** | Ocultar, ordenar y fijar tarjetas; meta del período; repetir el período; instantánea para compartir; «de la burbuja al detalle» en cada tarjeta. | Capturas + prueba táctil. |
| **dash-7 · 3D en el resto del CRM** | Se adaptan las gráficas de barras y calor ya migradas: Reportes (`Grafica`, `PanelCitas` con su calor), PACS (`Estadisticas`, `Pulso`), Inventario (`Pulso`, `Kardex`), Médico-legales (`Analisis`), Reporte de salud (`Graficas`) y el dashboard de Certificados. **Primero se le muestra a Carlos** cada una (regla de lo ya migrado). | `auditar-kit` sin ✗ en gráficas. |
| **dash-8 · Cierre** | `auditor-rendimiento`, `auditor-latencia`, `auditor-accesibilidad`, `auditor-responsive`, `auditor-estados` y `auditor-textos`; README de módulos ✅. | Carlos valida. |

Después sigue **flu-3 · Inventario** y luego **fin-10**. **fin-11** se apoya en las piezas de dash-1 y dash-2.

## 6 · Decisiones de Carlos (28-nov: aprobadas todas como se proponen)
1. **3D en SVG isométrico propio (Recomendado)** o three.js/WebGL.
   - SVG pesa poco, se ve igual en todo equipo, se imprime y se exporta.
   - WebGL da más efectos, pero pesa más de 150 KB y falla en equipos viejos.
2. **Con qué arranca cada gráfica:** 2D, recordando la elección de cada usuario *(propuesta)*, o 3D.
3. **Burbuja del día pico fijada al cargar:** sí, y se puede cerrar *(propuesta)*, o solo al tocar.
4. **Vista del panel:** automática por rol y cambiable en Gestionar usuario *(propuesta)*, o siempre elegida a mano.
5. **Personalizar el panel:** cada usuario lo personaliza con el permiso nuevo *(propuesta)*, o solo el administrador
   para todos.
6. **Meta del período:** se configura en Configuraciones › Clínica *(propuesta)*, o no se usa.
7. **Frase de estado:** reglas fijas ahora *(propuesta)*; Eco IA la redacta cuando exista
   (`plan-asistente-ia.md`), con los mismos permisos.

## 6b · Investigación (28-nov): lo que falta y se puede sumar
Fuentes revisadas:
- guías de KPIs de clínicas (AAFP, ModMed, Practice Fusion, OmniMD, Databox);
- dashboards de radiología (RSNA, Diagnostic Imaging);
- diseño de dashboards (Smashing Magazine, Storytelling with Data, Stephen Few con el *bullet chart*, Tufte con las
  *sparklines*);
- centros de mando hospitalarios (Oracle Health).

Muchas cifras vienen de proveedores, así que las metas se dejan **configurables**, nunca fijas en el código.

### A · Indicadores que le faltan (todos salen de datos que Ecognia ya guarda)
| Indicador | Qué mide | De dónde sale | Fase |
|---|---|---|---|
| **Inasistencia (no-show)** por día, médico y estudio, con meta | Las guías la quieren baja (AAFP sugiere ≤ 5 %; otras fuentes ponen la alerta en 15 %). Verla por día, médico o estudio muestra el patrón. | `agenda.citas` (estado `no_show`) | dash-2 |
| **Riesgo de inasistencia de cada cita de mañana** | Marca las citas con más riesgo (historial del paciente, día, hora, anticipación) para llamarlas o enviarles un recordatorio extra. Regla simple primero; Eco la afina después. | citas + recordatorios | dash-6 |
| **Espera en sala** (llegada → atención) y **duración real contra la programada** | Dónde se atrasa el día y qué estudio dura más de lo previsto. | `hora_llegada`, `hora_inicio_atencion`, fin | dash-2 |
| **Primer hueco disponible** por médico y estudio (el «tercer hueco» de la literatura) | Cuántos días espera alguien que pide cita hoy: las esperas largas suben la inasistencia. | `primerHueco` (Agenda) | dash-2 |
| **Ocupación** de la agenda, de cada médico y de cada **sala o equipo** | Porcentaje de horas usadas contra las disponibles, para saber si sobra o falta capacidad. | horarios, ausencias, `agenda.recursos` (ag-1c) | dash-2 |
| **Tiempo de informe de PACS** (estudio → informe firmado) y pendientes por radiólogo con semáforo | En radiología, ver este tiempo en un dashboard lo bajó entre 10 % y 13 % (RSNA). | `pacs` estudios e informes | dash-2 |
| **Ciclo del dinero:** días en cuentas por cobrar, cobro neto, **glosas por ARS** (%) y antigüedad | Salud de lo que se factura y de lo que se cobra. | Ventas, fin-9 (lotes, glosas, antigüedad) | dash-2 |
| **Pacientes nuevos y recurrentes**, y origen (web, referido, POS) | De dónde llegan los pacientes y si vuelven. | pacientes, `citas.origen` | dash-2 |
| **Inventario crítico** (agotado, bajo mínimo, por vencer) en la cola de lo urgente | Que no falte un insumo para un estudio de mañana. | Inventario | dash-3 |

### B · Formas de mostrar que faltan
- **Bullet chart** (Stephen Few) para todo KPI con meta. Es una barra con la meta y los rangos bueno, regular y malo.
  Ocupa menos que un velocímetro y se lee mejor.
- **Sparkline** (Tufte) en cada KPI para ver la tendencia. Solo muestra el rumbo; para comparar se usa la barra.
- **Cascada «¿Qué cambió?»:** explica por qué subió o bajó el ingreso contra el período anterior (más citas, ticket
  mayor, más descuentos, glosas). Responde la pregunta que hace un dueño.
- **Proyección del mes:** la línea punteada hasta fin de mes con su banda (el rango probable), con el ritmo actual y el
  del mismo mes del año anterior.
- **Comparar con el mismo período del año anterior**, además del período anterior, para la temporada.

### C · Experiencia (UX) que falta
- **La frase de estado sigue la secuencia «¿Qué cambió? → ¿Por qué? → ¿Qué hago?»** (DataCamp, Storytelling with Data).
  Ejemplo: «Hoy hay 30 % más inasistencias que un martes normal: 4 de las 6 son de primera vez. Envía el recordatorio
  de mañana más temprano.» Siempre trae una acción.
- **Anotaciones en la gráfica:** feriados, cierres, campañas y cambios de precio salen como marcas en la línea de tiempo.
  Las escribe el usuario o salen solas (feriados, ausencias de médicos), para que nadie lea un bajón como un problema.
- **Datos en vivo sin saltos** (Smashing Magazine, *real-time dashboards*):
  - lo nuevo no mueve la pantalla, sale un aviso «Hay datos nuevos · Actualizar»;
  - en la tarjeta del día hay una «microhistoria» de las últimas horas y un botón **Congelar** para leer con calma.
- **Alertas por umbral:** cada usuario elige qué le avisa (inasistencia sobre la meta, PACS con más de 48 h sin informe,
  caja descuadrada). Llegan a la campana y a su correo o WhatsApp según el Communication Hub, siempre con su permiso.
- **Pocos KPIs por perfil:** las guías recomiendan entre 6 y 8. El resto va en «Explorar» o en «Mi panel».
- **Modo privado:** un toque oculta los montos y nombres (••••) cuando hay pacientes cerca de la pantalla de recepción.
  Se recuerda por equipo.
- **Modo reunión o TV:**
  - la pantalla del «huddle» diario (la reunión corta del equipo) con 3 o 4 tarjetas grandes que rotan solas;
  - sin nombres de pacientes, con letra grande y en claro u oscuro;
  - se abre con un enlace de solo lectura que vence, como la Pantalla TV de la Agenda.
- **Daltonismo:** el 3D y el mapa de calor usan, además del color, la altura y una trama. Las paletas se prueban en
  deuteranopia y protanopia.
- **Sin conexión:** si se cae la red se ve la última foto con «Sin conexión · datos de las 10:42», nunca una pantalla
  vacía.
- **Sucursal:** filtro por sucursal o «todas», cuando exista fac-1.
- **Envío programado:** el resumen del panel por correo cada mañana o cada lunes, con el mismo motor que rep-7.

### D · Cómo entra en las fases
- **dash-2** suma los indicadores de la tabla A, salvo el riesgo de inasistencia, más la proyección, la comparación con
  el año anterior y los datos de la cascada.
- **dash-3** suma la frase «qué cambió → por qué → qué hago», el bullet chart, las sparklines, la cascada, el inventario
  crítico en la cola, datos en vivo sin saltos (aviso y Congelar), el modo privado y la vista sin conexión.
- **dash-6** suma el riesgo de inasistencia, las anotaciones, las alertas por umbral, el modo reunión o TV y el envío
  programado.
- **dash-1** suma la prueba de daltonismo de las piezas del kit.

### E · Decisiones extra (aprobadas como se proponen)
8. **Metas:** se configuran en Configuraciones › Clínica, por indicador (inasistencia, ocupación, tiempo de informe,
   ingreso del mes). *(propuesta)*
9. **Modo privado:** apagado por defecto y a un toque *(propuesta)*, o encendido siempre en los equipos de recepción.
10. **Modo reunión o TV:** con enlace de solo lectura que vence *(propuesta)*, o solo con sesión iniciada.

## 7 · Qué hace que el Dashboard esté «migrado»
- Paridad con el PHP: perfiles, Ver como, rangos, secciones, alertas, CSV y diagnóstico.
- Cada tarjeta respeta su permiso, en la API y en la pantalla.
- Toda gráfica de barras o calor tiene su vista 3D y su burbuja, con teclado, táctil y tabla equivalente.
- Medidas 240–1440 px, claro y oscuro, Personalizar; nada cortado ni que ensanche la página.
- Agentes de dash-8 sin hallazgos abiertos y validación de Carlos.
