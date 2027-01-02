# Comunicación (Conversaciones, eco-8b)

Carlos, 26-dic-2026: «si quiero que conteste por whatsapp y no se si se puede hacer que conteste por instagram». Eligió «Directo con Meta».
El 1-ene-2027 pidió unir WhatsApp, Instagram, Messenger y la recepcionista en un solo módulo, construido dentro de Ecognia; Messenger es la ronda 1 y
el menú único, la ronda 2.

## Un solo menú (Comunicación, ronda 2, 1-ene-2027)
- **Menú «Comunicación», `/comunicacion`:** Conversaciones (la bandeja), Recepcionista (`?s=recepcionista`: encenderla, probarla, lo que no supo) y Canales
  (`?s=canales`: las cuentas de Meta, los ajustes de la bandeja y el camino a recordatorios, correo y SMS).
- **Permisos sin cambios:** la bandeja pide `puede_atender_conversaciones`; Recepcionista y Canales son del superadministrador, y la API lo exige en cada
  ruta. Quien solo tiene la bandeja no ve pestañas; si escribe `?s=canales`, abre la bandeja.
- **Nada se rompe:** `/conversaciones?ver=` (tareas y correos ya enviados) abre la misma conversación. En Asistente IA › Recepcionista quedan los enlaces.

## Qué hace
- **La misma recepcionista de `/reservar`** contesta por WhatsApp, Instagram y Messenger con reglas propias; si se enciende en
  Comunicación › Recepcionista, la IA interpreta la frase que las reglas no entienden (ronda 4, `docs/modulos/eco.md`). Se presenta como asistente
  automática, no da consejos médicos ni datos de nadie y trata de usted.
- **Reservar:** enseña horas libres y manda el enlace `/reservar?item=&fecha=&hora=`, que abre «Sus datos» con el turno elegido. Los
  datos del paciente nunca se piden en el chat.
- **Citas dentro del chat (ronda 5, 1-ene-2027):** con el interruptor encendido, por WhatsApp se reserva sin salir: pide el nombre, enseña el
  aviso de privacidad y confirma con un botón; la cita usa el teléfono desde el que se escribe. «Cambiar o cancelar mi cita» busca solo las citas de
  ese teléfono y pide el nombre antes de enseñar algo. Sin horas libres, guarda en la lista de espera. Por Instagram y Messenger el teléfono lo escribe
  la persona, así que la cita queda por confirmar y no se pueden cambiar citas. Estos pasos son fijos, sin IA (`pasos.ts`, `citas.ts`, `miCita.ts`), y una emergencia los interrumpe siempre.
- **Emergencias:** manda al 911 siempre, aunque la conversación la lleve una persona, y avisa a la clínica.
- **Una persona:** si el paciente la pide, la recepcionista se calla 12 horas y le llega la tarea a quien atiende los avisos.
- **Bandeja `/comunicacion`:** por contestar y todas, buscar, leer, contestar, «Contestar yo», «Devolver a la recepcionista» y
  «Marcar atendida». Se escribe hasta 24 horas después del último mensaje del paciente (regla de Meta).
- **Conectar:** Comunicación › Canales. Apagados de fábrica; solo el superadministrador. El token se comprueba
  con Meta antes de encender.

## Messenger (Comunicación, ronda 1, 1-ene-2027)
- Funciona igual que Instagram: opciones numeradas, el teléfono lo escribe la persona y la cita queda por confirmar. Sin costo de Meta y sin plantillas:
  pasadas las 24 horas hay que esperar a que vuelva a escribir.
- Solo entra lo de la página conectada. «Empezar» abre como un saludo; otro botón de la página vale como si lo hubiera escrito. Lo que alguien conteste desde la página de Facebook queda en la bandeja y calla
  a la recepcionista; por eso hay que apagar las respuestas automáticas de Meta Business Suite.
- El token se comprueba al encender: averigua la página y se suscribe a sus mensajes (`messages`, `messaging_postbacks`, `message_echoes`, `message_deliveries`).
- El nombre sale del perfil o, si Meta no lo da, de la conversación de la página.
- **Cinco preguntas de seguridad:** el mismo permiso y la misma firma que los otros canales; el dato es del equipo de la bandeja; sale hacia Meta solo lo
  que se contesta; queda anotado quién enciende o apaga, sin las claves; contra el abuso, 30 mensajes por hora por persona y lo repetido se ignora.

## Para un equipo (ronda 3 de la IA, 1-ene-2027)
- **Filtros:** Por contestar · Mías · Sin asignar · Todas, con la ayuda del buscador por nombre, teléfono o lo que se dijo. Las urgencias salen
  aparte y arriba. Cada fila dice cuánto lleva esperando, y se marca al pasar el límite que fija el superadministrador.
- **Tres columnas** en pantalla grande (lista, conversación, ficha) y una a la vez en el celular.
- **Ficha:** quién la lleva, etiquetas, paciente, próximas citas y seguro. Si varios pacientes comparten el teléfono, lo avisa.
- **Nota interna:** solo la ve el personal; nunca sale a Meta ni a la IA.
- **Después de 24 horas (WhatsApp):** plantillas aprobadas por Meta, con sus datos y el tipo de costo. Necesita el identificador de la cuenta
  de WhatsApp Business en el canal.
- **Agendar cita** en un panel al lado, con el nombre y el teléfono puestos, sin tapar la conversación. Cuenta como cita salida del chat.
- **Al momento:** `novedades` espera hasta que haya un cambio (con respaldo cada 30 segundos).
- **Cifras de la semana:** tiempo en contestar, resueltas sin una persona y las que terminaron en cita.
- **Sugerir y resumir con la IA:** apagados de fábrica (Comunicación › Canales). Nada se envía solo; avisa si propone un
  precio que la clínica no tiene. Van con los nombres tapados y por `conTope`.

### Cinco preguntas de seguridad
1. **¿Quién entra?** `puede_atender_conversaciones` en cada ruta; agendar pide además el permiso de crear citas; los ajustes, solo el superadministrador.
2. **¿De quién es el dato?** La bandeja es de todo el equipo con ese permiso. Solo se asigna a quien lo tiene y las etiquetas salen de la lista de la clínica.
3. **¿Qué sale?** Hacia Meta, lo que la persona envía. Hacia la IA (si se enciende), los últimos mensajes con nombres, teléfonos y documentos tapados, sin las notas.
4. **¿Qué queda anotado?** Asignar, enviar plantilla y pedir ayuda a la IA, con quién y qué conversación, sin el texto.
5. **¿Cómo se abusa?** El tope mensual de Meta cuenta también las plantillas; y las frena al llegar; cada persona manda hasta 30 por hora y un envío repetido no sale dos veces. La IA, su tope en dólares. Solo se aceptan plantillas aprobadas y con todos sus datos.

## Todo en el mismo hilo (Comunicación, ronda 3, 2-ene-2027)
- **Avisos de Ecognia:** confirmación, recordatorio, cambio, cancelación, inasistencia y agradecimiento de los últimos 90 días salen en su momento dentro de la
  conversación, con el texto (del correo, el asunto), por dónde salieron, si fallaron y el enlace a la cita. Se buscan por el teléfono del WhatsApp; el
  correo, por el teléfono de su cita o de su ficha.
- **Documentos por WhatsApp** (informe, factura, receta…): solo dice «Documento». Los enviados por correo no salen: quedan en el historial de cada módulo.
- **Unir:** en la ficha, «Unir conversación» propone las del mismo nombre en otro canal y deja buscar. Nunca se une sola: alguien confirma que es la misma
  persona. Una por canal. Unidas, se leen juntos sus mensajes, notas, avisos, paciente y citas; cada mensaje dice su canal.
- **Contestar:** se elige el canal; cada uno conserva sus 24 horas, su borrador, quién lo lleva y si está por contestar. En la lista siguen siendo una fila por canal.
- **Separar** la deja como estaba. No se borra nada.
- **Cinco preguntas de seguridad:** mismo permiso de la bandeja; los avisos de citas piden «Ver la agenda» y cada médico ve los de las suyas; los enlaces
  se quitan (el de «Mi cita» deja cambiarla) y a la IA solo va el canal abierto; unir y separar quedan en la bitácora; la recepcionista no usa la unión: por
  Instagram o Messenger sigue sin enseñar citas.

## Reglas
- Permiso `puede_atender_conversaciones` para leer y contestar; el administrador no lo trae de fábrica.
- Entra solo lo firmado por Meta (`X-Hub-Signature-256`). Token y clave secreta cifrados; nunca vuelven a la pantalla.
- Un mensaje repetido no se contesta dos veces. Más de 30 por hora, el tope del mes o más de 10 minutos de atraso: se calla y espera la clínica.
- Fotos, notas de voz y documentos no se descargan: solo queda anotado que llegaron.
- Se borra todo a los 90 días.

## Costos (Meta, 26-dic-2026)
WhatsApp: 1,000 mensajes gratis al mes por número y después US$0.0113 cada uno en RD. Instagram y Messenger: sin costo.

## Piezas
`apps/api/src/modulos/conversaciones/`, `api/publico/meta`, `api/conversaciones/[accion]`, tablas `sistema.conversaciones` y
`sistema.conversacion_mensajes` (migraciones 165, 186, 189 y 195), web `modulos/comunicacion/`, `modulos/conversaciones/` y `configuracion/eco/{Recepcionista,Canales,Bandeja}.tsx`. Pruebas:
`eco-8b-conversaciones.test.ts` y `ia-3-conversaciones.test.ts` y flujos 65, 82 y 92 (Meta de mentira en 127.0.0.1:4800).

## Falta
Probar con cuentas reales. En Instagram y Messenger, comprobar si Meta exige su revisión de la app para contestar a personas que no tienen un rol en ella.
