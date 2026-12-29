# Auditoría de interfaz: reservas públicas y recepcionista IA (29-dic-2026)

Alcance: `apps/web/src/modulos/reservar/**`, `reservar/recepcion/**`, `reservar/mi-cita/**`, `conversaciones/**`,
`configuracion/eco/Recepcionista.tsx` y la pieza compartida `components/ecognia/Validacion.tsx`.
Fuentes: lectura del código, `npm run auditar-kit` (reservar 83 %: ⚠ Estados y «0 botones del kit»; conversaciones 100 %;
configuracion 100 %) y una pasada de Playwright con datos ficticios. El coordinador pidió detener los servidores a mitad
de la pasada, así que solo quedaron las medidas del primer recorrido (`cap/medidas.txt`) y una captura
(`cap/r1-servicio-240-light.png`, que muestra el estado de error). Lo demás sale del código. Ya detuve los servidores y
borré la base temporal.

Medidas que quedaron (240–1440, claro):
- No hay scroll horizontal en la página en ningún ancho de los pasos 1 y 2.
- El buscador de servicios mide 36 px de alto por dentro de un grupo de 48 en todos los anchos (UI-RS-006).
- «Con tecnología de» salió como texto cortado, pero es `sr-only`: es un falso positivo.

Archivos de apoyo: `scratchpad/cap/medidas.txt` y `scratchpad/cap/r1-servicio-240-light.png`.

## A. Formulario externo de reservas (UI-RS)

| ID | Sev. | Archivo:línea | Hoy | Propuesta |
|---|---|---|---|---|
| UI-RS-001 | Importante | `reservar/Accion.tsx:18-39`, `Listo.tsx:101-117`, `mi-cita/PaginaMiCita.tsx:96-136`, `Semana.tsx:49-68`, `SinReserva.tsx:20-26` | Todo el módulo usa el `Button` de shadcn directo. `auditar-kit` lo marca: «0 del kit». Conversaciones y Configuración usan `Boton`/`BotonIcono`, así que la misma función tiene dos sistemas de botón. | Pasar a `Boton`/`BotonIcono` de `@/kit`, o que Carlos apruebe por escrito que las páginas públicas usan `components/ui/button` y documentarlo en el §1b de `flujo-migracion.md`. |
| UI-RS-002 | Importante | `PaginaReservar.tsx:93-97` + `Validacion.tsx:183` (captura 240 claro) | Si la API falla, se ve «No se pudo abrir la reserva · **Error 500**»: el mensaje técnico crudo, sin «Reintentar» ni botón de llamar. | `ErrorValidacion` con una acción: `Boton` «Reintentar» (`c.recargar`) y «Llamar»/«WhatsApp» si hay datos en caché. Mensaje para el paciente: «No pudimos cargar los horarios. Inténtelo de nuevo o llame a la clínica.» Nada de códigos HTTP. |
| UI-RS-003 | Importante | `PaginaReservar.tsx:99` | Al cargar sale `CargandoValidacion` con el texto «Cargando…» genérico (⚠ Estados en `auditar-kit`). | El esqueleto del paso 1 (`Skeleton` con la forma de `GrupoOpciones`, 2 columnas), o el estado de carga de `Vacio`/`Estados` del kit. |
| UI-RS-004 | Importante | `components/ecognia/Validacion.tsx:105-106` (captura) | Sin datos de la clínica, el pie dice «Reservas de **el centro médico** · República Dominicana». Tiene dos fallas: «de el» en vez de «del», y el país está escrito en el código (rompe la regla multiempresa, marca §2). Además, el logo de Ecognia sale arriba y abajo a la vez. | Si no hay nombre, quitar la línea «Reservas de…» y dejar solo el pie de plataforma. El país, de Mi empresa. Que solo quede el logo de Ecognia del pie cuando la cabecera ya cae a Ecognia. |
| UI-RS-005 | Importante | `components/ui/button.tsx:32` (`lg` = `h-10`); `PaginaMiCita.tsx:96-136`, `Listo.tsx:14` | En /mi-cita todos los botones miden 40 px, también en táctil. En «Listo» suben a 48 solo con `pointer-coarse`. E5 pide `h-12` en las páginas públicas. | `className="h-12"` en todas las acciones de /mi-cita y de Listo, o una variante `publica` del botón del kit que fije 48 px. |
| UI-RS-006 | Mejora | `PasoServicio.tsx:47-58` | Medido: el `<input>` mide 36 px dentro de un `InputGroup h-12`, en todos los anchos. | `InputGroupInput className="h-full"` para que toda la franja de 48 px reciba el toque. |
| UI-RS-007 | Importante | `Listo.tsx:51` + `:68` | Caja dentro de caja: el «boleto» (`rounded-lg border bg-card`) va dentro de la tarjeta `VIDRIO rounded-3xl`. El radio externo, `rounded-3xl`, tampoco es el de `VIDRIO` (`rounded-2xl`, T4). | Quitar el borde del boleto: dividirlo con `border-t border-dashed` dentro de la misma superficie, sin fondo propio. Usar el radio de `VIDRIO` sin cambiarlo. |
| UI-RS-008 | Importante | `mi-cita/NuevoHorario.tsx:29-69` | Para reprogramar se usa `Calendario` (un mes entero) y se muestran las horas ocupadas con «Ocupada». En /reservar, la misma tarea usa `Semana`, el conteo de turnos, «El primer turno libre» y la división Mañana/Tarde. Son dos piezas para lo mismo. | Reutilizar `Semana` + los grupos de `PasoHorario` (sacarlos a una pieza `ElegirTurno` en `reservar/`) y mostrar solo las horas libres. |
| UI-RS-009 | Mejora | `mi-cita/PaginaMiCita.tsx:67-71` | Después de cambiar: «Cita cambiada. La clínica ya recibió el aviso.» No hay botón de calendario. Después de cancelar no hay cómo reservar otra cita, y no se pide el motivo. | Tras cambiar: `Boton` «Agregar a mi calendario» con un `.ics` nuevo (mismo UID, `SEQUENCE+1`). Tras cancelar: «Reservar otra cita» (enlace a /reservar). Motivo opcional con `Alternar`/chips: «No puedo ese día», «Ya me atendí», «Otro». |
| UI-RS-010 | Mejora | `Semana.tsx:47` | El rótulo dice «Diciembre de 2026» aunque la semana llega a enero (vista a 375 px: del 29-dic al 2-ene). | Si la semana cruza de mes: «Dic. 2026 – ene. 2027». |
| UI-RS-011 | Mejora | `PasoHorario.tsx:69-88` | El atajo más útil, «El primer turno libre…», va en un `Aviso tono="info"` (azul `--info`, ícono rayo) y se ve como una alerta. | Ponerlo como primera opción de la rejilla: `Opcion` destacada «Lo antes posible · mar 29, 2:30 p. m.», con el acento `var(--ck-acc)`. |
| UI-RS-012 | Mejora | `PasoDatos.tsx` + `DatosContacto.tsx` | El paso 3 tiene unos 12 controles seguidos: para quién, nombres, apellidos, nacimiento, sexo, documento, teléfono, WhatsApp, correo, seguro, nota y 2 casillas. En el celular es muy largo. | Que «Seguro médico» y «Nota» sean una línea plegable «Agregar seguro o nota (opcional)». Pedir sexo y nacimiento solo si el servicio lo necesita (indicación por servicio). |
| UI-RS-013 | Mejora | `CabeceraReserva.tsx:56`, `Movil.tsx:16` | Márgenes negativos (`-mx-6 -mt-6`, `-mx-4 -mt-4`) para que la cabecera llegue al borde. Dependen del `p-6` del padre. | `VIDRIO` sin relleno arriba y una ranura `cabecera` en la pieza; nada de márgenes negativos (E3). |
| UI-RS-014 | Mejora | `Validacion.tsx:90-91`, `ResumenReserva.tsx:28` | Medidas fuera de la escala: `gap-1.5`, `size-3.5`, `gap-1`, `min-h-6` (E1). | `gap-2`, `size-4`, `min-h-8`. |
| UI-RS-015 | Mejora | `DatosContacto.tsx:129`, `ResumenReserva.tsx:28`, `QueMeLlamen.tsx:52`, `Recepcionista.tsx:27`, `BotonRecepcion.tsx:8` | La cadena `text-primary dark:text-primary-claro underline…` se repite a mano en 6 lugares. | Una clase o pieza de enlace del kit (`ENLACE` en `components/ecognia/Bloques`) o un token `text-acento` que ya resuelva el oscuro. |
| UI-RS-016 | Mejora | `Listo.tsx:27-45, 100-120` | Solo hay un `.ics`. | Agregar «Google Calendar» (enlace `calendar.google.com/render`), «Compartir por WhatsApp» (texto con día, hora y dirección) y «Recibir confirmación por WhatsApp» si no marcó recordatorios. |

**Funciones modernas que faltan en reservas** (para proponérselas a Carlos):
- **Lista de espera:** cuando el día o la semana no tiene turnos, «Avísenme si se libera un turno».
- **Filtros de hora:** «Lo antes posible» y un filtro Mañana/Tarde antes de los días.
- **Paciente que vuelve:** que el teléfono o la cédula llenen sus datos, siempre que la API no revele nada sin verificar.
- **Varios estudios en una visita.**
- **Elegir médico** cuando el servicio lo permite.
- **Idioma inglés** para turistas (`?lang=en`).
- **Recordatorio por WhatsApp:** confirmar con «Sí/No» en lugar de solo enviarlo.
- **Accesibilidad:** «Texto más grande» y alto contraste en las páginas públicas (no hay Personalizar).
- **Volver después:** guardar el borrador del paso en `sessionStorage` para no perderlo al recargar.

## B. Recepcionista IA (UI-IA)

| ID | Sev. | Archivo:línea | Hoy | Propuesta |
|---|---|---|---|---|
| UI-IA-001 | Importante | `recepcion/Recepcion.tsx:78`, `recepcion/Respuesta.tsx:66`, `conversaciones/Mensajes.tsx:20` | Hay tres maneras de dibujar un mensaje. Lo que escribe el paciente: burbuja `rounded-xl bg-primary`. La respuesta: texto suelto, sin burbuja ni avatar. La bandeja: `rounded-md border bg-primary/10`. | Una pieza `BurbujaChat` en `components/ecognia` (autor, hora, estado; `rounded-lg`, acento con `bg-primary/10` y `text-foreground`), usada en los dos lados. La recepcionista con su avatar (ícono `headset` en `CajaIcono`). |
| UI-IA-002 | Importante | `recepcion/Respuesta.tsx:57` | `href={\`tel:+1${…}\`}`: el prefijo de país está escrito en el código. El «911» también (`Respuesta.tsx:54`, `Recepcion.tsx:93`, `QueMeLlamen.tsx:46`). | Que el número de emergencia y el prefijo salgan de Mi empresa (país). Hoy solo funciona en República Dominicana o EE. UU. |
| UI-IA-003 | Importante | `PaginaReservar.tsx:137` y `:142` | El botón «¿Dudas? Pregunte a la recepcionista» cambia de lugar: en el paso 1 va entre el título y los servicios, y en los pasos 2 y 3 va al final. Además, empuja la lista hacia abajo. | Un botón flotante del kit (`components/ecognia/Flotantes`) abajo a la derecha. En el celular, encima del `BotonFijo`, con 48 px y `aria-label`. |
| UI-IA-004 | Mejora | `recepcion/Respuesta.tsx:79-90` | Las horas que ofrece la IA son `Button outline` en `flex-wrap`. En el paso 2 son `GrupoOpciones`/`Opcion` (radio). | Usar `GrupoOpciones` + `Opcion` (2 a 4 columnas): se ven iguales que en la reserva y se manejan con el teclado como radios. |
| UI-IA-005 | Mejora | `recepcion/Recepcion.tsx:84` | Mientras espera, un texto «Buscando…» que late. Si falla, no hay «Reintentar»: solo se repite la opción. | Indicador de «escribiendo» (tres puntos del kit, se pausa con movimiento reducido) y, en el error, `Boton` «Reintentar». |
| UI-IA-006 | Mejora | `recepcion/Recepcion.tsx:59-66` | La cabecera solo tiene el título y la X. No se puede empezar de nuevo ni pasar a una persona. La conversación se pierde al recargar (es a propósito) y no se avisa. | En la cabecera, un menú con «Empezar de nuevo» y «Hablar con una persona» (WhatsApp o llamada). Una línea al pie: «Esta conversación no se guarda.» |
| UI-IA-007 | Mejora | `recepcion/QueMeLlamen.tsx:55` | El captcha va con `accion="reserva"`. | `accion="llamada"`: las métricas y la puntuación quedan separadas. |
| UI-IA-008 | Mejora | `recepcion/QueMeLlamen.tsx:46-58` | No pregunta cuándo llamar, y el botón dice «Enviar». | Agregar «¿Cuándo le llamamos?» con `Alternar` Mañana · Tarde · Cuanto antes. Que el botón diga «Pedir la llamada» (verbo concreto, marca §8). |
| UI-IA-009 | Mejora | `recepcion/Recepcion.tsx:65, 91` | `size-12 min-h-12` es redundante. El ícono de la cabecera se esconde en `xxs`. | Solo `size-12`. Revisar a 240 px que el título no se parta en 3 líneas. |
| UI-IA-010 | Mejora | `conversaciones/Chat.tsx:61` | Los mensajes van en una caja de altura fija (`max-h-112 min-h-64`) dentro de la `Card`. En el celular eso deja una ventanita con scroll dentro de la página. | En el celular, que la conversación ocupe el alto disponible (`h-[calc(100dvh-…)]` con un token, o `flex-1` en un `Panel` a pantalla completa), con la caja de respuesta fija abajo. |
| UI-IA-011 | Mejora | `conversaciones/FilaChat.tsx:14,20`, `Mensajes.tsx:12-22` | Medidas fuera de la escala: `gap-1`, `mt-1`, `ml-8`/`mr-8` (E1/T1). | `gap-2`. Quitar el `mt-1` (lo da el `gap`). Que el margen lateral sea un 15 % con `max-w-5/6`, igual que en la recepcionista. |
| UI-IA-012 | Mejora | `conversaciones/Mensajes.tsx:15` | Si el mensaje no tiene autor se lee «Desde la app de Instagram», también en WhatsApp. | `Desde ${NOMBRE_CHAT[d.canal]}`. |
| UI-IA-013 | Mejora | `conversaciones/Chat.tsx:25` | Pasadas 24 horas se ve un texto gris sin ninguna acción. | Un `Aviso tono="info"` con «Llamar» (si hay teléfono) y, más adelante, «Enviar plantilla aprobada» de WhatsApp. |
| UI-IA-014 | Importante | `configuracion/eco/Recepcionista.tsx:28` y `:34` | El aviso de que faltan las claves del captcha y el error de guardado son `<p>` sueltos: sin tono, sin ícono y sin salida. | `Aviso tono="aviso"` con un `BotonEnlace` a la sección del captcha, y el error dentro de un `Aviso tono="peligro"`. |
| UI-IA-015 | Mejora | `configuracion/eco/Recepcionista.tsx:89-91` | Solo hay 4 `TarjetasCifra`, sin tendencia, y no hay forma de probar la recepcionista en el panel (el enlace abre otra pestaña). | Una gráfica de barras de 30 días (preguntas, citas, llamadas) con `kit/graficas`, `Alternar` 2D · 3D y la burbuja de estado (regla 28-nov). Al lado, «Probar aquí»: un `Panel` con la misma `Recepcion`. |
| UI-IA-016 | Mejora | `configuracion/eco/Recepcionista.tsx:30` | «Si lo dejas vacío, usa el suyo»: no se entiende cuál. | Poner el saludo predeterminado como `placeholder` y la ayuda «Si lo dejas vacío, usa el saludo de arriba». |

**Funciones que faltan en la bandeja:**
- Respuestas rápidas, insertando las «Tus respuestas» de la recepcionista.
- «Crear cita» desde la conversación, que abra la Agenda con el teléfono ya puesto.
- «Vincular paciente».
- «Marcar como no leída».
- Filtro por canal.
- El número de pendientes en el menú.
- Adjuntos e imágenes.
- Sonido o aviso del navegador en mensajes nuevos, con permiso.

## C. Identidad Ecognia (marca §10)

| Punto | Estado |
|---|---|
| Acento de la paleta (`primary` / `var(--ck-acc)`), semánticos fijos | ✓ Se usan 19 veces y no hay colores fijos en TSX (grep y `auditar-kit`). |
| Colores de la columna «Antes» (§9), azules sueltos, «ECOMEDICC», Plus Jakarta | ✓ No aparece ninguno en los 3 módulos ni en `Validacion*`. |
| Respaldo si falta la clínica | ⚠ La cabecera cae a Ecognia, pero el pie dice «el centro médico» (UI-RS-004). |
| Capa correcta | ✓ La clínica arriba y Ecognia en el pie. Nunca están los dos logos en el mismo bloque. |
| Logo claro y oscuro, tamaño | ✓ `logoSinPunto` / `logoBlancoSinPunto` + `PuntoLuz` a `h-5` (20 px de alto). |
| Sin ECG ni cruz | ✓ Íconos `headset`, `siren` (emergencia, semántico) y `calendar-*`. |
| Una sola letra y cifras tabulares | ✓ Sin letras externas; `tabular-nums` en horas, precios y números. |
| Voz | ✓ Usted al paciente y tú en el CRM. ⚠ Verbos genéricos («Enviar») y un error técnico crudo (UI-RS-002). |
| Claro y oscuro | ✓ Clases con `dark:`; captcha con `oscuro`. No se pudo comprobar en pantalla porque las capturas se cortaron. |
| Movimiento reducido | ✓ Todo con `animable:`. |

Nada de la columna «Antes» del §9: no hay hallazgos Importantes de marca por esa vía.

## D. Antes → Después (los 6 cambios de estilo más visibles)

1. **Mensajes del chat.** Hoy la pregunta es una burbuja verde rellena, la respuesta es texto suelto y la bandeja usa otra burbuja con borde. Después: una sola pieza `BurbujaChat` (fondo `primary/10`, `rounded-lg`, avatar `headset` en la IA) en /reservar y en Conversaciones. Por qué: P3 consistencia, y se distingue quién habla sin depender del color.
2. **Error al abrir la reserva.** Hoy: «Error 500», sin salida y con el logo de Ecognia dos veces. Después: un mensaje para el paciente, «Reintentar» como acción principal más «Llamar»/«WhatsApp», y un solo logo en el pie. Por qué: marca §8 (errores con salida) y P1 claridad.
3. **Botones de /mi-cita y de la confirmación.** Hoy miden 40 px (solo «Listo» sube a 48 en táctil). Después: `h-12` siempre en las páginas públicas. Por qué: E5 y el pulgar del paciente.
4. **Reprogramar en /mi-cita.** Hoy: un calendario de mes con las horas ocupadas mezcladas. Después: la misma `Semana` con conteo de turnos, «Lo antes posible» y Mañana/Tarde de /reservar. Por qué: una pieza por tarea, y menos toques.
5. **Boleto de la confirmación.** Hoy: una tarjeta con borde dentro de la tarjeta de vidrio `rounded-3xl`. Después: una sola superficie con el radio de `VIDRIO` y una línea discontinua que separa el día y la hora del detalle. Por qué: la regla de no poner cajas dentro de cajas, y T4.
6. **Botón de la recepcionista.** Hoy es un botón ancho que cambia de lugar en cada paso y empuja los servicios. Después: un botón flotante abajo a la derecha (encima de la barra fija en el celular), de 48 px. Por qué: la acción principal sigue siendo reservar (una sola principal) y la ayuda está siempre en el mismo lugar.
