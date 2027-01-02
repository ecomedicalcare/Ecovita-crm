# Eco gratis: el asistente propio de Ecognia (Carlos, 25-dic-2026)

**Regla vigente y aprobada.** Eco contesta sin depender de un gasto diario de IA: usa su propia guía, un buscador propio y
los datos de Ecognia que el permiso de cada quien deja ver. La IA de pago es una opción que se enciende después, con
permiso y con tope. Donde choque con `plan-asistente-ia.md` o `plan-eco-jarvis.md`, manda este plan.

## Lo que pidió Carlos
- Que cualquier usuario pregunte lo que necesite de Ecognia sin pagar, con la opción de la versión pagada.
- Guía de recorrido, recepcionista, facturación electrónica y reportes financieros, y lo más autónomo posible.
- Se consultó el Eco del CRM anterior solo para tomar ideas (excepción de Carlos para Eco). El código es nuevo.

## Rondas
| Ronda | Qué trae | Estado |
|---|---|---|
| eco-1 | Chat, buscador, guía de Agenda, Pacientes y Ventas, y panel de preguntas pendientes | Hecha y aprobada por Carlos (PR #582) |
| eco-1b | Pantalla completa con la esfera, el resultado de cada módulo y la voz del equipo; el chat queda como modo | Publicada (25-dic-2026, PR #584) |
| eco-2 | Finanzas y e-CF: ventas, por cobrar, ITBIS, NCF, estado de los e-CF. Las cifras salen de la misma cuenta que su pantalla o reporte | Publicada (26-dic-2026), PR #587 |
| eco-3 | Recorridos: se elige un módulo y Eco lo enseña en su propia pantalla, paso a paso. Carlos la pidió antes que eco-2 (25-dic-2026) | Construida; Carlos pidió el desglose del módulo en un panel lateral en pantallas grandes (hecho). Publicada, PR #586 |
| eco-4 | Guía del resto de los módulos | Publicada (26-dic-2026), PR #589, con las cifras del negocio solo para quien tenga el permiso |
| eco-5 | Autonomía: el resumen del día, lo que queda por la tarde, la semana del negocio (con permiso) y lo nuevo, dentro de Ecognia | Publicada (26-dic-2026), PR #594 |
| eco-6 | Acciones, siempre con confirmación «Sí, hazlo»: tareas propias y citas (confirmar, llegada) | Aprobada por Carlos (26-dic-2026), PR #600 |
| eco-7 | IA de pago opcional, con permiso por persona y tope. Apagada de fábrica | Aprobada por Carlos (26-dic-2026), PR #602 |
| eco-7b | La IA de pago como una IA completa (Carlos, 26-dic-2026: «como cualquier IA de pago, como Claude o ChatGPT»): conversa de cualquier tema con memoria del hilo, busca en internet, escribe documentos que se descargan en PDF con el membrete y crea imágenes con la clave de Gemini o de ChatGPT | Publicada (26-dic-2026), PR #603 |
| eco-8 | Recepcionista en la página de reservas: contesta con reglas propias y sin gasto, busca turnos reales, manda al 911 si hay una alarma y ofrece «Que me llamen» (ficha en `modulos/eco.md`) | Publicada (26-dic-2026), PR #605 |
| eco-8b | La misma recepcionista por WhatsApp e Instagram, directo con Meta (lo eligió Carlos el 26-dic-2026), y la bandeja Conversaciones (ficha en `modulos/conversaciones.md`) | Aprobada por Carlos (26-dic-2026), PR #609; falta probarla con cuentas reales |
| eco-9 | Voces y nombre (Carlos, 26-dic-2026): ElevenLabs, 13 voces gratuitas (Kokoro y Supertonic 3) o la del equipo, con respaldo automático; personalidades y nombre a gusto | Aprobada por Carlos (26-dic-2026), PR #607 |
| eco-10 | Globito que siempre enseña mensajes, con los de la clínica, y dónde se ve Eco en cada equipo | Aprobada por Carlos con capturas el 26-dic, PR #608 |
| eco-11 | Recorridos: quién los terminó, obligatorios por rol, textos editables, bienvenida y lectura en voz alta | Aprobada por Carlos con capturas el 26-dic, PR #610 |
| eco-12 | Esfera a gusto (color, estilo, tamaño, brillo, movimiento), saludo con horario y ajustes de cada persona | Aprobada por Carlos con capturas el 26-dic, PR #611 |
| eco-13 | Hablarle por voz, sin costo y sin que el audio salga del equipo, y más acciones con «Sí, hazlo»: crear, mover y cancelar citas y registrar pacientes. Cobrar, facturar y lo clínico quedan fuera | Publicada el 26-dic, PR #612; falta probar el micrófono en un celular real |
| eco-14 | Puntas y ecos espigados que siguen la voz de Eco cuando habla | Aprobada por Carlos con video el 27-dic, PR #616; falta oírla en un celular real |
| eco-15 | Saluda en vez de recitar el estado, voz encendida de fábrica, «¿Te sirvió?» con aviso real al superadministrador, lenguaje más fino (`docs/voz-eco.md`) y la esfera que flota y guía los recorridos (migración 172) | Aprobada por Carlos con video el 28-dic, fusionada en el PR #626; falta oírla en un celular real |
| eco-16 | Al tocar la esfera pregunta en qué ayuda, sin decir montos; al abrir sale de su botón al centro y al cerrar regresa, como un telón; ondas de la voz en el icono fijo mientras muestra un mensaje | Aprobada por Carlos con video el 28-dic, fusionada en el PR #630 |
| eco-17 | La misma esfera de red en todos los iconos; contesta desde la esfera escribiendo a medida que habla y abre el chat solo con pasos u opciones; lista de todas las preguntas; 19 recorridos nuevos; distingue «informe médico», «reporte médico» y otras parecidas; el recorrido y el chat se cierran al tocar fuera | Aprobada por Carlos con video el 28-dic, PR #635; falta oírla en un celular real |
| eco-18 | El cerebro (Carlos, 28-dic-2026: «Ok hazlo», después de ver los proyectos Jarvis): lo que Eco no entiende pasa solo a la IA, que escribe los pasos; Ecognia los hace con los permisos de la persona y pide el sí. Los datos no vuelven a la IA | Aprobada por Carlos con video (28-dic); falta probarla con una clave real de Claude |
| eco-19 | Estilo (Carlos, 29-dic-2026: «continuar con las mejoras de style del asistente»): el chat, las listas de recorridos y preguntas, el detalle y el panel del recorrido se desvanecen en el borde en vez de cortarse en seco (`useDesvanecer(ref, 'y')` del kit); en escritorio, con la lista abierta, el campo queda centrado bajo la esfera (PR #641). El icono queda libre, sin el cristal oscuro, el aro ni el brillo cortado en disco detrás (Carlos: «que el icono se vea sin fondo atrás»; `eco-orbe` sin fondo, sin `pintarCuerpo`, `Esfera.halo` 1,1 en el icono) Una sola voz (Carlos: «al abrir usa una voz y luego otra»): la primera frase espera la configuración en vez de salir con la de fábrica, y en una computadora que puede hacer la voz elegida se espera por ella en vez de pasar a la del equipo; en el celular la del equipo sigue de respaldo | Icono y listas publicados (PR #641 y #642); la voz, en su PR |
| eco-20 | Celular (Carlos, 30-dic-2026: «el icono en cell no hace su efecto de moverse y al abrirse tampoco»): la esfera flota sin fin otra vez (mov-4 la dejaba quieta tras una vuelta) y se para con movimiento reducido o con el movimiento de la esfera en 0; el telón (`eco-telon`) espera a que la pantalla se arme (`data-telon` tras dos cuadros, tope 400 ms) para que un celular no se coma la apertura; la pantalla de Eco se baja en segundo plano a los 5,5 s; el desvanecido del borde mide los cambios de texto cada 150 ms en vez de en cada cuadro | En su PR |
| eco-21 | Icono en claro (Carlos, 1-ene-2027: «en modo claro el icono se ve muy claro», eligió la opción A entre dos tonos): `eco-orbe` fuera de lo oscuro lleva `saturate(1.35) brightness(0.78) contrast(1.15)`, con cualquier color de esfera; en oscuro y dentro de Eco no cambia | En su PR |
| eco-21 | Memoria y guías (Carlos, 29-dic-2026: «si» a la muestra): Eco recuerda cómo le gusta trabajar a cada persona y sigue las guías que escribe el superadministrador, sin que se las repitan. Las aplica la IA de pago; ni una ni otra admiten nombres, cédulas ni teléfonos (migración 179) | Aprobada por Carlos el 31-dic-2026 (PR #667) |

## Reglas
1. **No adivina.** Si dos temas se parecen, pregunta cuál; si no lo sabe, lo dice y lo anota.
2. **Permisos.** Cada tema lleva su permiso `puede_*`, revisado en la API antes de leer un dato o contar los pasos.
3. **Nada sale de Ecognia, salvo con la IA de pago.** Si está encendida y la persona le escribe a la IA, o Eco le
   pasa lo que no resolvió (eco-18, se apaga en el panel), sale lo que la persona escribió, lo hablado antes con la IA, los temas de la guía que puede ver y, desde eco-21, las guías de trabajo de la clínica y lo que esa persona pidió recordar. Los nombres, correos, cédulas, teléfonos y
   expedientes se tapan ([nombre 1]) y Ecognia los vuelve a poner en la respuesta. Nunca sale una cifra ni un dato del centro:
   si los pide, contesta Eco con el permiso de la persona, y eso no vuelve a la IA. Si no se pueden tapar los nombres, no sale nada.
   **Y con ElevenLabs (eco-9):** si se elige como voz, solo salen los recorridos y lo que Eco firmó como apto: la guía y los
   saludos. Nunca nombres, cédulas ni teléfonos; el dinero, solo si se enciende. Lo demás lo lee la voz gratuita.
4. **Privacidad.** Solo se guarda el texto de lo que no supo, dudó o no sirvió; se le quitan correos, números largos y los
   nombres que reconoce (con mayúscula). Se borra a los 90 días. La conversación vive solo en la memoria de la pestaña.
5. **La guía dice lo que la pantalla dice.** Quien cambie un botón o un flujo de Agenda, Pacientes o Ventas actualiza su
   tema en `apps/api/src/modulos/eco/guia/`.

Ficha del módulo: `docs/modulos/eco.md`.
