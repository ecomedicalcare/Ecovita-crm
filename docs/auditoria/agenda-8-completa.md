# Agenda · auditoría completa (29-dic-2026)

> Pedido de Carlos (29-dic-2026, hilo «Auditar y mejorar la Agenda»): auditoría especializada de la Agenda con su estilo,
> KPIs acordes a todo lo que ofrece, el «Resumen» como **panel lateral con gráficas**, funciones que mejorar, kit que
> optimizar, colores acordes al claro y al oscuro, la interfaz de la recepcionista IA, el formulario externo y la
> seguridad, **con un antes y después de los estilos**.
>
> Anexos (cada hallazgo con archivo:línea, escenario y arreglo):
> [seguridad](agenda-8-anexo-seguridad.md) · [color y kit](agenda-8-anexo-color.md) · [reservas y recepcionista IA](agenda-8-anexo-reservas-ia.md).
> Capturas (datos ficticios): `/mnt/project-files/agenda-auditoria/` (`antes-*` y `despues-*`, 1440 y 390 px, claro y oscuro).

## 1. Puntaje

| Área | Hallazgos (C · I · M) | Nota antes | Nota con este PR |
|---|---|---|---|
| Resumen y KPIs | 0 · 3 · 2 | 55 | 88 |
| Colores claro/oscuro y kit | 0 · 10 · 12 | 58 | 72 |
| Seguridad de la Agenda y lo público | 0 · 6 · 7 | 70 | 76 |
| Formulario externo de reservas | 0 · 6 · 10 | 68 | 69 |
| Recepcionista IA (pública, bandeja, ajustes) | 0 · 4 · 12 | 66 | 66 |
| **General** | **0 · 29 · 43** | **63** | **74** |

Ningún crítico. Lo que queda abierto va en tandas (§5); con la aprobación permanente del 25-dic se aplican S → M → L.

## 2. Resumen de la vista: antes → después (hecho en este PR)

**Antes:** tarjeta emergente de 46 rem con cuatro cartas que se voltean (Agendado, Citas, Estudio más rentable, Médico y
ticket). Un solo médico y un solo estudio a la vista, sin gráficas, sin comparación con el período anterior, con utilidades
propias (`cara-tarjeta`, `cara-reverso`, `animate-carta`, `tam-panel-resumen`, `sombra-panel`) y los montos visibles para
cualquiera con «Ver citas».

**Después:** `Panel` lateral del kit (Esc, foco, celular a pantalla completa), con:
- **Cifras** (`TarjetaCifra` del kit): Agendado, Cobrado (medidor), Por cobrar (en rojo si hay), Citas (mini barras),
  Inasistencia (rojo desde 15 %) y Ticket promedio (con lo que cubre la ARS). Cada una con su cambio frente al período
  anterior de igual largo («−33 % vs la semana anterior»).
- **Citas en el período** (`BarrasEstado`, 2D · 3D y burbuja): hora a hora en el día, día a día hasta 62 días, mes a mes en
  el año; el período anterior queda detrás de cada barra y los días con cancelaciones llevan su nota.
- **Cuándo hay más citas** (`MapaCalor`, 2D · 3D): día de la semana × hora, sin canceladas.
- **Estado de las citas** (`ListaBarras` con colores semánticos) y lo que se dejó de facturar por cancelaciones.
- **Cobros por método**, **Estudios que más facturan** (top 5) y **Médicos** (top 6 con citas e ingreso).
- **Pacientes y canal** (nuevos, que vuelven, web, personal, urgentes) y **Tiempos** (espera en sala, anticipación).
- Sin «Ver facturas», el **servidor** manda los montos en 0 (`montos: false`) y la web muestra solo conteos.

API: `resumenSeries.ts` (nuevo) suma serie, período anterior, médicos, calor, pacientes nuevos, espera y anticipación a
`resumen.ts`, en 6 consultas en paralelo. Tipo `ResumenAgendaSeries` en shared.

Capturas: `antes-resumen-1440-claro.png` → `despues-resumen-1440-claro.png` (y `-2`, `-3` al bajar), igual en oscuro y en 390 px.

## 3. Colores claro y oscuro: antes → después

| Qué | Antes | Después (este PR) |
|---|---|---|
| Franja del estado en la rejilla (claro) | pendiente 2.00, completada 2.36, cancelada 2.39 : 1 | `border-l-k-legible`: k + 18 % negro, ≥ 3.35 : 1 (COL-AG-001) |
| Franja del estado (oscuro) | 3.45–6.81 | k + 15 % blanco, 4.5–7.7 |
| Fondo de la cita en oscuro | tinte 14 %, gris sucio (1.12–1.28) | tinte 20 % (COL-AG-009) |
| «Por cobrar», «Cobrada», festivo, «vivo», Repetir, cierre, contactado | `text-aviso`/`text-ok`/`text-info` crudos, 2.6–3.5 | variantes `-texto`, 5.4–7.6 (COL-AG-002) |

Quedan (tanda M): tokens `--estado-*` por tema en lugar de hex en `shared/agenda.ts` (COL-AG-004), avatar con `#2563eb`
(§9 «Antes», COL-AG-007), paleta de médicos con `usePaleta().series` (COL-AG-006), pastillas `bg-white/20` de la tarjeta
rápida (COL-AG-005), separar «En sala» del festivo y «Cancelada» de «No laborable» (decisión de tono).

## 4. Seguridad (detalle en el anexo)

Hecho en este PR:
- **SEG-AG-003** montos del resumen solo con «Ver facturas» (borrados en el servidor).
- **SEG-AG-001** «Reporte anual sin conexión» pide «Ver facturas», queda en la bitácora y el menú lo oculta sin permiso.

Abiertos, por orden:
1. **SEG-AG-004** el precio de cada estudio lo manda el navegador: tomarlo del catálogo y pedir permiso para descuentos.
2. **SEG-AG-006** reservas web con hora quedan confirmadas al instante: tope por teléfono/documento y día, y «pendiente»
   hasta confirmar por WhatsApp o correo.
3. **SEG-AG-005** enlace de la Pantalla TV sin vencimiento ni bitácora, con nombre y estudio: vencimiento, rotar y
   «solo iniciales» por defecto.
4. **SEG-AG-002** `pacientes?id=N` y `seguros?paciente=N` con solo «Ver citas»: hecho en la tanda S (ver §5).
5. Mejoras: correo a cualquier dirección desde la reserva (007), código de «Mi cita» sin vencimiento y con la clave del JWT
   (008), cuerpos sin tope propio (009), límite por IPv6 /64 (010), filtros en la bitácora de exportar (011), carga de la
   recepcionista (012).
6. **SEG-AG-013 hecho (Carlos, 29-dic: «Solo las suyas»):** el rol «medico» unido a una ficha ve solo sus citas en el
   calendario, la búsqueda, el detalle, el Resumen, el Año, el cierre y la exportación (`propias.ts`, filtro en el servidor).
   El reporte anual y la producción de todos los médicos le responden 403. Superadmin y los demás roles ven todo.

## 5. Funciones y tandas

**S (hecha el 29-dic, segundo PR):**
- Reservas: si la configuración no carga, el paciente ve «No pudimos abrir la reserva» con «Intentar de nuevo» (sin código
  de error; sin datos no hay teléfono que ofrecer) (UI-RS-002). Esqueleto con la forma del paso 1 (003). Botones de 48 px
  en /mi-cita y la confirmación (005). Boleto sin caja dentro de caja, con el radio de la superficie (007).
- Recepcionista: «Faltan las claves del captcha» y el error al guardar con `Aviso` (UI-IA-014). Las líneas de ayuda de 10
  dígitos llevan +1 y las cortas se marcan tal cual (UI-IA-002, parcial: el 911 queda fijo, es el número nacional de RD).
- Color: pastillas de la tarjeta rápida sobre negro al 20 % (005); avatar M con el info del kit e inicial legible en claro
  y oscuro (007); tarea alta y hecha con `--ck-danger`/`--ck-ok` y su variante `-texto` (008).
- SEG-AG-002: la ficha y los seguros de un paciente por id salen a quien ve pacientes o agenda citas; los demás, solo si el
  paciente tiene una cita que pueden ver (al médico con «solo las suyas», una de las suyas). SEG-AG-011: la bitácora de
  «Exportar citas» guarda estado, médico, origen y la búsqueda enmascarada.

**M (primera parte, hecha el 29-dic):**
- SEG-AG-004 parcial: el historial de la cita guarda el precio de catálogo y el cobrado cuando difieren (el permiso para
  cambiar precios y descuentos espera la decisión de Carlos). SEG-AG-005: el enlace de la pantalla vence a los 180 días, tiene
  tope por IP y el estudio sale apagado por defecto. SEG-AG-006: máximo 2 citas futuras activas por teléfono o documento en
  la reserva web. SEG-AG-008: `MI_CITA_SECRET` opcional y máximo 3 cambios por cita desde «Mi cita».
- COL-AG-004 (completo, 30-dic): estados como tokens `--estado-*` con su tono para el tema oscuro; la cita toma su color de
  `data-estado-cita` (sin `style={{'--k'}}`) y las leyendas de Totales y Resumen del año usan `bg-k`. COL-AG-006: médicos con las series
  de Personalizar. UI-IA-003: botón flotante fijo de la recepcionista. UI-IA-001: una sola `BurbujaChat` (kit) en /reservar y
  Conversaciones. UI-RS-008: «Mi cita» reprograma con la misma `Semana` y `GruposHoras` (solo horas libres).
  COL-AG-010: pieza del kit `BarraApilada` en el pie, Cierre › Métodos y Producción. UI-RS-001: `Boton` del kit en las acciones
  de /reservar, /mi-cita y la recepcionista Los enlaces van con `BotonEnlace` y los botones de ícono con `BotonIcono` (30-dic).

**M (lo que queda):**
- Tokens de estado por tema (COL-AG-004/006) y pieza del kit «BarraApilada» para Pie, Cierre›Métodos y Producción (COL-AG-010).
- Reservas: `Boton` del kit en vez de `Button` (UI-RS-001), reprogramar con la misma `Semana` (UI-RS-008).
- Recepcionista: una sola `BurbujaChat` para /reservar y Conversaciones (UI-IA-001), botón flotante fijo (UI-IA-003).
- SEG-AG-004, 005, 006, 008.

**L (hecha el 29-dic):**
- Agenda: ocupación por médico, meta de citas por día (`agenda_meta_citas_dia`) y Resumen en PDF con bitácora. Permiso
  «Cambiar precios y descuentos» (`puede_cambiar_precios`, decisión de Carlos en la tarjeta) en servidor y formulario.
- Reservas: lista de espera pública (`POST /api/publico/espera`, captcha, 3 por IP cada 10 min, sin repetir teléfono) y
  enlace a Google Calendar. «Lo antes posible» ya existía («El primer turno libre es…»).
- Bandeja: respuestas rápidas de la clínica (`chat_respuestas_rapidas`, las cambia `puede_cfg_asistente`) y filtro por canal.
- Recepcionista: gráfica de 30 días (2D · 3D) y «Probar aquí».

**L (funciones nuevas para proponer):**
- Agenda: ocupación por médico (horas libres vs. agendadas), meta del período en la serie, exportar el Resumen a PDF.
- Reservas: «Lo antes posible», lista de espera pública, paciente que vuelve, varios estudios, inglés, confirmar con Sí/No
  por WhatsApp, agregar a Google Calendar.
- Bandeja: respuestas rápidas, crear cita desde la conversación, vincular paciente, filtro por canal.
- Recepcionista: gráfica de 30 días (2D · 3D) y «Probar aquí» en su configuración.

## 6. Cómo se midió
- Código leído con tres auditores (seguridad, tokens y paleta, interfaz) y revisión directa del módulo.
- Entorno local con datos **ficticios** (`sembrar-demo.mjs` + 260 citas inventadas en 6 semanas), capturas con Playwright
  en 1440 y 390 px, claro y oscuro; sin desbordes en ningún ancho.
- Contraste calculado con los valores reales de `tono-claro.css` y `03-ck-base.css`.
- No se usó ni copió ningún dato real de pacientes.
