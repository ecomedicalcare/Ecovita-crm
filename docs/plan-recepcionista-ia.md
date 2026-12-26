# Plan · Recepcionista IA por WhatsApp (parte de Eco)

> **Estado (26-dic-2026): la primera parte, en la página de reservas y sin gasto, está construida como eco-8 (`docs/modulos/eco.md`). WhatsApp e Instagram, directo con Meta, son eco-8b (`docs/modulos/conversaciones.md`).** Pedido de Carlos (21-nov-2026): tomar como referencia el flujo
> «Recepcionista IA para clínicas dentales» (n8n, de alvarolazarus.com: WhatsApp + Claude + Google Calendar + Sheets) y
> **adaptarlo al centro médico dentro de Eco**, conectado a la Agenda real y al resto de los procesos. Se sistematiza paso a
> paso cuando toque Eco (`docs/plan-asistente-ia.md`, fase E3 · Canales) y el Communication Hub
> (`docs/plan-communication-hub.md`). El JSON de n8n es solo **referencia de funciones**: en Ecognia no se usa n8n,
> Google Calendar ni Google Sheets; todo vive en la Agenda, Pacientes y el Hub, con los mismos permisos y la bitácora.

## 1. Qué hace el flujo de referencia (lo que muestra el video)
| Paso | En el flujo de n8n | Detalle |
|---|---|---|
| 1 · Escucha | WhatsApp Trigger → «Lee el mensaje» → «Tipo de mensaje» | Un mensaje limpio por cada WhatsApp entrante (se descartan los «entregado/leído»). Tres caminos: **texto**, **nota de voz** y **toque en un botón de horario** (el botón trae la cita en su `id`: inicio, urgente, motivo, nombre). |
| 1b · Voz | Obtén el audio → Descarga → Nombra el audio → Transcribe (Whisper) | La nota de voz (OGG/MP3/M4A…) se descarga de Meta y se transcribe; si falla, se le pide con amabilidad que la escriba. |
| 2 · Entiende | Agente «Recepcionista IA» (Claude) + Memoria (12 mensajes por teléfono) + herramienta «Agenda» + salida con formato fijo | Entiende lo que pide aunque escriba informal, **detecta urgencias** (dolor fuerte, sangrado, inflamación, golpe, fiebre), pide el nombre, **revisa la agenda real** antes de ofrecer, no diagnostica ni receta, no inventa precios ni horarios, deriva lo que no puede resolver. Responde un JSON: `respuesta`, `accion` (responder · ofrecer_horarios · reservar · derivar), `botones` (2–3 horarios), `urgente`, `motivo`, `nombre_paciente`, `cita_inicio`. |
| 3 · Agenda | «Prepara la respuesta» → «¿Qué hace?» → botones / reservar / responder | Ofrece horarios con **botones de WhatsApp** (máx. 3, título ≤ 20 caracteres); al elegir uno, **vuelve a comprobar que sigue libre** y que no es pasado, **crea la cita**, guarda la ficha, **confirma** y manda la **ubicación**. Si se ocupó, ofrece otro. Si la IA falla, responde con un mensaje cortés y deriva. |
| 3b · Aviso | «¿Avisar a la clínica?» → plantilla `aviso_clinica` | Urgencias y casos derivados avisan al WhatsApp de la clínica. |
| 4 · Reporta | Cada mañana 08:00 | **Resumen** a la doctora de las citas nuevas que agendó la IA (plantilla `resumen_diario`) y **recordatorio** a quien tiene cita mañana (plantilla `recordatorio_cita` con botones «Confirmo» / «Cambiar hora»; la respuesta vuelve al agente). |

Requisitos del original: WhatsApp Business Cloud API (número, Phone Number ID, token, app de Meta con webhook), clave de
Anthropic (Claude), clave de OpenAI (solo para transcribir), plantillas de Meta aprobadas (categoría Utilidad, `es`).
Recomendaciones del autor: memoria persistente (Postgres/Redis) en producción y un modelo más económico para bajar el costo.

## 2. Cómo se adapta a Ecognia (centro médico, no dental)
| Pieza del original | En Ecognia | Ya existe hoy |
|---|---|---|
| WhatsApp Trigger (webhook de Meta) | Ruta pública firmada `/api/hub/whatsapp/webhook` (verificación de firma de Meta, sin sesión, con límite de velocidad) | Envío por WhatsApp: `agenda/avisos/canales.ts` (`whatsapp`, `e164`, registro de envíos) |
| «Datos de la clínica» (fijos en el flujo) | Configuraciones: nombre, dirección y coordenadas, horario, feriados, zona horaria `America/Santo_Domingo`, servicios y precios del catálogo de Ítems, médicos y especialidades | Ajustes de la clínica, horarios y catálogo (Ítems por migrar) |
| Transcripción (Whisper) | El mismo proveedor de voz que Eco (decisión de Carlos en `plan-asistente-ia.md` §4); el audio no se guarda | — |
| Agente + memoria | Eco con un **rol «recepcionista»**: memoria por paciente/teléfono **en PostgreSQL** (no en memoria del proceso), ventana corta y resumen | — |
| Herramienta «Agenda» (Google Calendar) | Herramientas de Eco sobre la Agenda real: **horas libres y primer hueco por médico/especialidad y duración del estudio** | `agenda/disponibilidad.ts` (`disponibilidad`, `huecos`, `primerHueco`, `conflicto`) |
| «¿Sigue libre?» + «Crea la cita» | Reservar con la **misma validación** que la reserva web (conflicto, horario, feriado, duración, médico), con candado contra dobles reservas | `agenda/web/reserva.ts` (`reservarDesdeWeb`) |
| «Guarda ficha» (Google Sheets) | Paciente en **Pacientes** (buscar por teléfono/cédula, si no existe se crea como prospecto con lo que dio) y la cita con origen «WhatsApp · IA» | Alta de pacientes y duplicados (`pacientes/`) |
| Confirmación + ubicación | Mensaje de confirmación con la plantilla de la clínica y la ubicación | Plantillas de avisos (`agenda/avisos/plantillas.ts`, `disparos.ts`) |
| `aviso_clinica` | Aviso al equipo **dentro del CRM** (notificación + tarea en Tareas) y, si se configura, WhatsApp al número de guardia | Notificaciones y Tareas |
| `resumen_diario` | El **resumen diario** ya existente, con una sección «Agendadas por la recepcionista IA» | `agenda/avisos/resumenDiario.ts` |
| `recordatorio_cita` con «Confirmo / Cambiar hora» | Los **recordatorios programados** ya existentes; la respuesta del botón **cambia el estado de la cita** (confirmada) o abre el flujo de reprogramar | `agenda/avisos/programados.ts` (`correrRecordatorios`) |
| Urgencias dentales | **Triage médico** adaptado: señales de alarma (dolor torácico, dificultad para respirar, sangrado abundante, pérdida de conciencia, fiebre alta en niños…) → **indicar emergencias de inmediato** y avisar al equipo; nunca diagnosticar ni recetar | — |

## 3. Esquema del proceso en Ecognia (para construirlo paso a paso)
1. **Entrada.** Webhook de Meta → se valida la firma → un registro por mensaje en el Hub (texto, voz, botón, otros). Los estados
   (enviado/entregado/leído) actualizan el envío, no despiertan a la IA.
2. **Identificar al paciente.** Por teléfono en Pacientes; si hay varios o ninguno, la IA pide nombre (y cédula si va a agendar).
   Consentimiento de WhatsApp y opción de baja (Ley 172-13).
3. **Voz → texto** (si es nota de voz).
4. **Eco · rol recepcionista.** Contexto: datos de la clínica, horario, servicios y precios **del catálogo**, médicos y
   especialidades, citas del paciente, memoria de la conversación. Herramientas (solo lectura salvo «reservar»):
   `horas_libres`, `primer_hueco`, `citas_del_paciente`, `reservar`, `pedir_cambio`, `derivar`. Salida con formato fijo
   (como el original) + validación en el servidor (fechas reales, dentro del horario, no en el pasado, botones ≤ 3 y ≤ 20 caracteres).
5. **Decidir.** Responder · ofrecer horarios (botones) · reservar · derivar. Urgencia → mensaje de emergencias + aviso al equipo.
6. **Reservar.** Comprobar de nuevo que sigue libre (con candado) → crear la cita (origen WhatsApp · IA, estado «pendiente» o
   «confirmada» según ajuste) → confirmación + ubicación → queda en la Agenda, en la bitácora y en la memoria.
7. **Cambios y cancelaciones.** Por política de la clínica: la IA puede proponer otro horario o derivar; nunca cancela sin regla clara.
8. **Cada mañana.** Resumen al equipo (incluye lo que agendó la IA y lo derivado) y recordatorios con botones; las respuestas vuelven al paso 4.
9. **Supervisión.** Bandeja en el Hub con cada conversación, lo que decidió la IA y por qué; el equipo puede **tomar la conversación**
   (la IA se calla) y devolverla. Métricas: citas agendadas, derivadas, urgencias, tiempo de respuesta, costo por conversación.

## 4. Reglas y límites (no negociables, alineados con Eco)
- No da diagnósticos ni recomienda medicamentos; ante señales de alarma, indica acudir a emergencias y avisa al equipo.
- No inventa precios, servicios ni horarios: solo lo que está en el catálogo, los horarios y la Agenda.
- Mensajes iniciados por la clínica solo con **plantillas aprobadas** (fuera de la ventana de 24 h de WhatsApp).
- Datos clínicos: nunca por WhatsApp salvo lo que el paciente autorizó (resultados listos sí; el contenido, por el canal seguro).
- Todo queda en la bitácora; las claves (Meta, IA, voz) solo en el `.env` del servidor (ver `pendientes-produccion.md`).
- Interruptor general en Configuraciones (apagada por defecto) y horario en que contesta (24 h o solo fuera de horario).

## 5. Decisiones que tendrá que tomar Carlos (cuando se construya)
1. Número de WhatsApp: el mismo de la clínica (Cloud API) o uno nuevo; proveedor (Meta directo o Twilio).
2. Modelo de Eco para la recepcionista (calidad vs. costo) y proveedor de transcripción.
3. ¿La cita que agenda la IA entra como «pendiente» (la confirma recepción) o «confirmada»?
4. ¿Qué servicios puede agendar sola (consultas, estudios de imagen, laboratorio, evaluaciones de empresa) y cuáles deriva?
5. ¿Puede reprogramar o cancelar sola, o siempre deriva?
6. Número o grupo de guardia para urgencias y casos derivados.
7. Textos de las plantillas de Meta (aviso al equipo, resumen, recordatorio con botones, confirmación).

## 6. Dónde entra en el orden
Después de terminar la migración: **Eco** (fase E3 · Canales, `plan-asistente-ia.md` §8) y el **Communication Hub**
(`plan-communication-hub.md`, plan de implementación · comunicación). No se adelanta: la regla de Carlos es terminar cada
módulo completo antes de pasar al siguiente.

## 7. Lo que ya existe y lo que queda pendiente para automatizar (Carlos, 10-dic-2026)
Carlos quiere automatizar más las citas: reservas, cambios y confirmaciones por WhatsApp con la Recepcionista IA, dentro
de Eco y del modo Jarvis (`plan-eco-jarvis.md`). Lo que ya está hecho se reutiliza; no se hace una segunda versión:
- **Reserva pública** (lim-3): `/reservar` y el script `reservar.js` de la página web. La regla de reservar está en
  `modulos/agenda/web/reserva.ts` (`reservarDesdeWeb`, `revisarDia`, `revisarTope`) y las horas libres en `horasReserva`. La
  herramienta `reservar` de la IA (§3, paso 6) llama a esto mismo.
- **«Mi cita»** (lim-3b): enlace firmado en el correo para que el paciente cambie el día y la hora o cancele, con aviso si la
  hora está ocupada (`modulos/agenda/web/miCita*.ts`). La herramienta `pedir_cambio` de la IA (§3, paso 7) usa las mismas
  reglas (`motivoBloqueo`, choque por médico, sala o equipo, candado del día) y el mismo enlace puede ir en la plantilla de
  WhatsApp del recordatorio.

**Pendiente de decisión (se decide al construir la automatización):**
1. **¿Una cita que el paciente cambia vuelve a «Por confirmar»?** Hoy, si el paciente la cambia con el enlace del correo, la
   cita conserva su estado: si estaba confirmada, sigue confirmada. La otra opción es que vuelva a «Por confirmar» para que
   recepción la revise. Se decide junto con el punto 3 y el 5 de §5 (qué estado da la IA y si puede reprogramar sola), para
   que la regla sea la misma por correo, por WhatsApp y con la IA.
2. Confirmación automática: un recordatorio de WhatsApp con botones «Confirmo» / «Cambiar» / «Cancelar» que actualiza la
   cita sola (los recordatorios programados ya existen en `avisos/programados.ts`, apagados hasta el corte).
3. Lista de espera: cuando el paciente cancela o cambia, ofrecer la hora libre a quien espera (`agenda/espera.ts`).
