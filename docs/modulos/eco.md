# Eco, el asistente (`eco`)

Plan: `docs/plan-eco-gratis.md`. Sin IA de pago ni servicios externos.

| Parte | Archivo(s) |
|---|---|
| Tipos y esquemas | `packages/shared/src/eco.ts` |
| Entender la pregunta | `apps/api/src/modulos/eco/motor.ts`, `texto.ts`, `palabras.ts` (sinónimos), `fechas.ts` |
| Guía | `apps/api/src/modulos/eco/guia/` (`general`, `agenda`, `pacientes`, `ventas`, `finanzas`, `consulta`, `documentos`, `imagenes`, `catalogos`, `contable`, `personal`, `sistema`); los temas «abrir un módulo» salen solos del menú |
| Datos | `datos.ts`: citas por día, próxima cita, primer espacio libre, pacientes |
| Respuesta y permisos | `responder.ts` |
| Lo que se guarda | `registro.ts`, tablas `sistema.eco_preguntas` y `sistema.eco_frases` (migración 153) |
| Lo que dice por su cuenta | `novedades.ts` (qué, cuándo y a quién), `semana.ts` y tabla `sistema.eco_avisos` (migración 158); en la web, `AvisosEco.tsx` y `Campana.tsx` |
| Acciones | `ordenes.ts` (lee la orden), `cuando.ts` (día y hora), `acciones.ts` (propone, hace y deshace); citas y pacientes en `ordenes-citas.ts`, `acciones-{comun,citas,crear,pacientes}.ts` y `completar.ts` (lo que contestan a lo que Eco preguntó); en la web, `Propuesta.tsx`; tipos en `shared/eco-acciones.ts` |
| Administración | `admin.ts`; pantalla Configuraciones › Inteligencia › Asistente IA (solo superadministrador) |
| Hablarle por voz | Web: `marco/eco/oido/` (`microfono.ts` graba hasta que la persona se calla, `index.ts` elige entre ElevenLabs y el dictado, `useOido.ts`) y `lib/dictado.ts`. API: `POST /api/eco/oir` (`eco/oido.ts`), minutos en `sistema.eco_oido_uso` (`oido-uso.ts`, migración 188). Ajustes `oido`, `oido_motor` y `oido_tope` en `eco_voz`, pantalla `configuracion/eco/Microfono.tsx` |
| Esfera: resultados | `resumen.ts` (qué ve cada quien) y `tarjetas.ts` (la cuenta de cada módulo) |
| Voz y nombre | Tipos en `shared/eco-voz.ts`; cómo se dice cada cosa en `eco-habla.ts` y `eco-fonemas.ts`. API: `voz-ajustes.ts`, `voz-firma.ts`, `voz-uso.ts` y `voz.ts` (tabla `sistema.eco_voz_uso`, migración 162). Web: `marco/eco/voz/` e `identidad.ts`; panel en `configuracion/eco/{VozNombre,VozEleven,Pronunciacion}.tsx` |
| Voces gratuitas | `tools/copiar-voz.mjs` (los modelos, de npm a `public/voz/`, no van al repo) y `tools/grabar-voz.mjs` (los recorridos, a `public/dichos/`); licencias en `tools/voz/LEEME.md` |
| Rutas | `/api/eco/{identidad,voz}`, `/api/eco/admin/{voz,voces,probar_voz}`, `/api/eco/{inicio,resumen,novedades,preguntar,hacer,opinar,visto,ajustar}` (cualquier sesión) y `/api/eco/admin/{panel,ensenar,descartar,quitar}` |
| Pantalla | `apps/web/src/marco/eco/`; se baja al abrirla. `PantallaEco` (vistas), `escena.ts` (dónde va la esfera), `esfera.ts` (el dibujo), `useGuion.ts` y `voz/` (lo que dice). Colores en `estilos/tokens-eco.css` |
| Globito y ubicación | Tipos, turnos y ajustes en `shared/eco-globo.ts`. API: `globo.ts` (qué le dice a cada quien) y `globo-ajustes.ts` (`eco_globo` en configuración y tabla `sistema.eco_mensajes`, migración 163). Web: `marco/eco/{Flotante,Globo,useGlobo}`; panel en `configuracion/eco/{Globito,UbicacionEco,ModalMensaje}.tsx` |
| Esfera, saludo y lo de cada quien | `shared/eco-esfera.ts` (opciones, horario del saludo). API: `aspecto-ajustes.ts` (`eco_aspecto` en configuración; lo personal, en `sistema.eco_avisos`, migración 166); rutas `/api/eco/mio` y `/api/eco/admin/aspecto`. Web: `marco/eco/traje.ts` (viste la página y el lienzo), `ModalMio.tsx`, tonos en `estilos/tokens-eco-esfera.css`; panel en `configuracion/eco/{EsferaEco,SaludoEco}.tsx` |
| Pruebas | `shared/test/eco-15.test.ts`, `apps/web/test/eco-vuelo.test.ts`, `71-eco-guia.spec.ts`, `eco-14-espigas.test.ts`, `70-eco-ondas.spec.ts`, `eco-13-citas.test.ts`, `apps/web/test/eco-13-oido.test.ts`, `68-eco-citas.spec.ts`, `69-eco-microfono.spec.ts` (con grabaciones de `e2e/audios/`), `apps/api/test/eco-12-aspecto.test.ts`, `apps/web/test/eco-esfera.test.ts`, `67-eco-esfera.spec.ts`, `eco-1-motor.test.ts`, `eco-1b-resumen.test.ts`, `eco-2-finanzas.test.ts`, `eco-4-guia.test.ts`, `eco-5-novedades.test.ts`, `eco-6-ordenes.test.ts`, `eco-6-acciones.test.ts`, `eco-11-recorridos.test.ts`, `e2e/flujos/66-eco-recorridos.spec.ts`, `e2e/flujos/55-eco.spec.ts`, `56-recorridos.spec.ts`, `61-eco-acciones.spec.ts`, `eco-9-habla.test.ts`, `eco-9-voz.test.ts`, `64-eco-voz.spec.ts`, `eco-10-globo.test.ts`, `65-eco-globo.spec.ts` |

## Qué hace
- **Dónde se abre:** botón de la cabecera, menú de la cuenta (en el celular, dentro de un módulo) y Ctrl+K.
- **Avisos y resúmenes por su cuenta (eco-5, 26-dic-2026):** una tarjeta abajo a la derecha (en el celular, sobre la barra), una a la
  vez. Dice cómo va el día la primera vez que se entra; desde las 5:00 p. m., lo que queda por atender; y al momento, un e-CF por
  atender, un informe de PACS por firmar o un artículo por reponer que no estaba (se revisa cada 10 minutos). Una vez por semana,
  el resumen de la semana pasada contra la anterior, solo a quien tiene el permiso de cifras del negocio y el de reportes o
  contabilidad; sale tapado hasta tocar «Ver el resumen». En los demás avisos nunca hay dinero. Lo cerrado no se repite. Cada
  quien los apaga en la tarjeta o con la campana de Eco. Usa las cuentas y los permisos de la esfera y no manda nada fuera. Las
  tareas y los cobros no avisan al subir: ya tienen su aviso o cambian con cada paso del trabajo.
- **Acciones (eco-6, 26-dic-2026):** crear una tarea propia, marcarla hecha o pasarla de día, confirmar una cita y marcar la
  llegada. Primero enseña lo que haría y no cambia nada hasta «Sí, hazlo», tocado o escrito; después deja «Deshacer». Si hay
  varias que se parecen, pregunta cuál. Solo entiende órdenes («recuérdame…», «confirma…»); una pregunta nunca cambia datos.
  Usa las funciones de Tareas y Agenda, con sus permisos, sus reglas y su bitácora, y los interruptores de «Asistente IA».
  No cobra, no factura, no borra y no toca lo clínico.
- **IA de pago (eco-7, 26-dic-2026):** opcional y apagada de fábrica. La enciende el superadministrador en Configuraciones ›
  Inteligencia › Asistente IA › «IA de pago», con tope al mes entre todos (US$10 de fábrica), preguntas por persona al día (50) y
  modelo. Usa el proveedor y la clave de «IA y APIs». Pide el permiso `puede_eco_ia`, que no viene en ninguna plantilla. El botón
  «Preguntarle a la IA» solo sale cuando Eco no supo, dudó o la persona dijo que no le sirvió. Si la IA halla el tema, contesta
  Eco con su guía y sus permisos, y la pregunta queda sugerida para enseñársela gratis; si no, contesta la IA con su aviso.
  Antes de preguntar se aparta el costo máximo (`sistema.eco_ia_uso`, sin el texto), para que varias a la vez no pasen del tope.
  Los precios están en `eco/ia-precio.ts`: un modelo que no esté ahí se cuenta como el más caro. En las pruebas el proveedor es
  de mentira (`127.0.0.1:4600`).
- **IA completa (eco-7b, Carlos, 26-dic-2026: «como cualquier IA de pago»):** en el chat, quien tiene el permiso elige «Eco, sin
  costo» o «IA de pago». Con la IA conversa de cualquier tema y recuerda lo hablado hasta «Empezar de nuevo» (solo en memoria:
  nada queda guardado). La IA contesta con marcas que lee `eco/ia-marcas.ts`, iguales con cualquier proveedor:
  - Documento: se ve en el chat y se descarga en PDF carta con el membrete de la clínica (`marco/eco/documentoPdf.ts`). La
    pantalla y el PDF salen de los mismos bloques (`shared/eco-documento.ts`), nunca de HTML.
  - Imagen: la crean Gemini o ChatGPT con su clave (`eco/ia-imagen.ts`); Claude no puede. Cada una cuenta en el tope del mes.
  - Tema o dato de Ecognia: contesta Eco, con sus permisos, y esa respuesta no vuelve a la IA.
  - Internet: con Claude o Gemini, y enseña las páginas que consultó. Internet e imágenes se apagan por separado en el panel.
  Lo que se tapa y cómo vuelve está en `eco/tapar.ts`. No escribe recetas, certificados, órdenes ni facturas: van en su módulo.
- **El cerebro (eco-18, Carlos, 28-dic-2026: «lo más parecido a una inteligencia artificial»):** Eco contesta primero, sin costo. Lo
  que no entiende o donde duda (tres palabras o más), y las frases que piden varias cosas («mira quién faltó ayer y créame una tarea
  para llamarlos»), pasa solo a la IA si está encendida, la persona tiene `puede_eco_ia` y el interruptor «Que ayude sola» está puesto
  (`eco_ia_sola`, de fábrica sí). Si la IA no puede (tope, clave, conexión), queda lo que contestó Eco.
  - La IA solo escribe los pasos, hasta 6, en JSON (`eco/plan.ts`): un tema con cifra, la lista de citas, tareas por cada paciente de esa
    lista, o una orden suelta. Ecognia los corre con los permisos de la persona. **Lo que sale de la base nunca vuelve a la IA**; para
    entender lo que sigue solo recuerda los pasos, con los nombres tapados.
  - Lo que cambia algo va de último y espera el «Sí, hazlo». Varias tareas (hasta 20) se crean y se deshacen de una vez.
  - Registrar a un paciente nunca pasa solo a la IA: ese nombre todavía no está en la base y no se puede reconocer para taparlo.
  - Un plan que no se entiende se descarta y contesta Eco. Los nombres de pacientes nunca se dicen en voz alta.
- **Gasto (IA, ronda 1, 31-dic-2026):** el tope, el registro y la IA de respaldo de Eco son los comunes de `ia/uso.ts` (`modulo = 'eco'`); si la de respaldo no busca
  en internet, sus reglas se lo dicen. Se ve en Configuración › IA y APIs, junto a los demás módulos.
- **Memoria y guías (eco-21, Carlos, 29-dic-2026):** las dos se le dan a la IA de pago al final de sus reglas (`reglasDeCasa`), sin cambiar
  permisos, cuidados ni el «Sí, hazlo». Al guardarlas se rechaza todo lo que parezca nombre, cédula, teléfono o correo, y al salir se
  tapa otra vez. Lo que Eco contesta solo, sin la IA, no las usa.
  - **Lo que recuerda de cada persona** (`eco/memoria.ts`, hasta 30): «recuerda que prefiero…», «olvida lo de…», «¿qué recuerdas de mí?», sin
    gastar IA; o el modal «Lo que recuerdo de ti», desde «Eco a tu manera». Solo lo ve su dueño; a la bitácora va que cambió, no lo
    que dice, y lo olvidado se borra de verdad a los 90 días. Si trae un día, una hora o un «tengo que» es una tarea. La IA puede proponer recordar algo si se lo piden, nunca sola.
  - **Guías de trabajo** (`eco/guias.ts`, hasta 20, superadministrador): cuándo, qué hay que hacer y qué paneles la usan. Si una pregunta
    trae las palabras de «Cuando…», pasa a la IA aunque Eco sepa contestarla (con «Que ayude sola» encendido), y cuenta como una
    pregunta. Una orden que Eco ya entendió («cancela la cita…») se queda con Eco. La respuesta dice qué guía siguió.
    «Prueba con una pregunta», en la guía, dice si esa pregunta la activa (`toca`: tiempos verbales, el «no» y de qué se habla).
  - `{espacio}` en el título de una tarea pone un espacio libre de la Agenda, uno distinto por paciente y después de la hora de llamar. No queda reservado.
- **Hablarle por voz (eco-13; sin descargas desde el 1-ene-2027, Carlos):** el botón del micrófono, junto a «Preguntar». Graba hasta 1.4 s de
  silencio (o un toque, o 25 s). No se descarga nada: lo pasa a texto **ElevenLabs** con la misma clave de la voz o, sin clave, sin minutos
  o si falla, el **dictado gratis del navegador** (Google o Apple; Firefox no tiene). «Solo gratis» usa siempre el dictado.
  - El audio sale de Ecognia y puede llevar nombres: se dice bajo el campo y en el aviso de privacidad. Ecognia no guarda ni el audio ni lo
    dicho; solo quién habló y cuánto duró. Tope de fábrica: 300 minutos al mes (US$1).
  - Si ElevenLabs falla, lo dicho se pierde: se pide repetirlo y durante 10 minutos usa el dictado. El motivo se ve en «Voz y nombre».
  - A Eco se le manda solo; a la IA de pago solo se escribe en el campo, para leerlo antes de que salga.
  - De viva voz hay que decir «sí, hazlo» o «hazlo»: un «sí» o un «dale» solo no hace nada, porque puede ser para otra persona.
- **Citas y pacientes (eco-13):** «agéndale una sonografía a Juan Pérez el jueves a las 3», «mueve la cita de Rosa Pérez para el viernes»,
  «cancela la cita de las 4», «registra un paciente nuevo…». Lo que falta se pregunta de uno en uno, nunca agenda encima de otra cita y
  enseña si al paciente le llega un aviso. Todo se puede deshacer, con los mismos permisos y validaciones de Agenda y Pacientes.
- **Más orgánica (eco-17, Carlos, 28-dic-2026):**
  - **Un solo icono:** `IconoEco` (con `EsferaLienzo`) es la única forma de pintar a Eco en un icono: botón, cabecera, avisos y Configuraciones. Es la
    misma `esfera.ts` de la pantalla y de los recorridos. Nadie dibuja otra.
  - **Contesta desde la esfera** (`Dicho.tsx`) y escribe al paso de su voz (`voz/avance.ts`, `useGuion.ts`). Al chat pasa sola si hay pasos,
    opciones, una acción por confirmar o un texto largo (`pideChat` en `PantallaEco.tsx`).
  - **Todas las preguntas** (`Preguntas.tsx`, `GET /api/eco/preguntas`): por módulo, con buscador, y solo las que permiten sus permisos.
  - **Cerrar al tocar fuera:** el recorrido, al tocar fuera de su panel; Eco, al tocar donde no hay datos ni botones (`vacio.ts`). Con algo
    escrito o mientras escucha, no se cierra.
  - **Distinguir lo parecido:** `distinguir()` en `texto.ts`. «Informe médico» y «reporte médico» son PACS › Nuevo estudio; «reporte» solo
    sigue siendo un reporte. Cada caso real que falle se agrega a `test/eco-17-entiende.test.ts`.
  - **56 recorridos:** los de «Cómo se hace» y los de Configuraciones están en `shared/recorridos/acciones.ts`; las pantallas que no están en
    el menú, en `PANTALLAS_RECORRIDO`.
- **Esfera de ida y vuelta (eco-16, Carlos, 28-dic-2026):** al tocarla pregunta en qué ayuda (`alTocarEco`), ya no cuenta el día; las tarjetas
  de dinero se leen en la pantalla y nunca en voz alta. Al abrir, la esfera sale de su botón y cruza al centro mientras se abre el telón, y al
  cerrar regresa a él (`escena.ts` con `curva` y `estela.ts`). Mientras hay un globito o un aviso, las ondas de la voz salen alrededor de su
  botón (`OndasBoton.tsx`). Con movimiento reducido o la esfera quieta, nada de esto se mueve.
- **Saludo, voz y esfera guía (eco-15, Carlos, 27-dic-2026):** al abrirse saluda (`useSaludo.ts`, frases en `shared/eco-dichos.ts`) y cómo va el
  día lo cuenta al tocar la esfera. La voz viene encendida; apagarla se recuerda por equipo y persona (`voz/encendida.ts`). Al
  terminar un recorrido pregunta «¿Te sirvió?»; un «No» sale en la campanita del superadministrador (`avisosRecorridos`,
  migración 172) hasta que abre Configuraciones › Inteligencia › Asistente IA › Recorridos. La esfera flota en su sitio y, al elegir un recorrido, vuela de su centro
  a la ventana y a cada parte iluminada (`viajera.ts`, `vuelo.ts`); con movimiento reducido no vuela.
- **Puntas y ecos al hablar (eco-14, Carlos, 27-dic-2026, eligió «Los dos juntos» en la muestra):** `espigas.ts` dibuja la corona y las
  ondas espigadas; `voz/medidor.ts` mide lo que suena en una copia del audio, sin tocar por dónde sale la voz. Con la voz del equipo,
  que no se deja medir, y cuando solo escribe, el movimiento es inventado. Los ecos se apagan antes de tapar cifras y texto.
- **Esfera y saludo (eco-12, Carlos, 26-dic-2026: «personalizar la esfera»):** en Configuraciones › Inteligencia › Asistente IA ›
  «Esfera y saludo», solo superadministrador, con vista previa en vivo.
  - Color (el de su personalidad o uno de ocho), estilo (red, ondas o anillos), tamaño, brillo y movimiento. **Un color nuevo** va en
    `COLORES_ESFERA` y en `tokens-eco-esfera.css`; la prueba falla si no contrasta 3 a 1 en claro y en oscuro. El equipo que pide
    menos movimiento manda siempre.
  - Saludo: si dice cómo va el día y entre qué horas, si avisa por la tarde y desde qué hora, qué días y a qué paneles. Lo nuevo y el
    resumen de la semana avisan siempre. Sin saludo, lo que Eco encuentra la primera vez es la medida, no algo nuevo.
  - Cada persona, si la clínica lo permite (de fábrica, sí), silencia la voz, oculta el globito y mueve la esfera para sí misma con el
    botón de ajustes de la pantalla de Eco. Si se deja de permitir, manda la clínica y lo suyo queda guardado.
- **Quién terminó cada recorrido (eco-11, Carlos, 26-dic-2026: «que usuario culmino su recorrido»):** en Configuraciones ›
  Inteligencia › Asistente IA › «Recorridos», solo superadministrador. Por persona: cuántos lleva de los que puede abrir con sus
  permisos, los obligatorios que le faltan, la última vez y, en «Ver», cada uno con su paso y si le sirvió. Se filtra y se exporta
  a CSV (queda en la bitácora). Por recorrido: obligatorio para todos o por panel, apagado, y el texto de cada paso, que se guarda
  por su título (**si se cambia el título de un paso en el código, su texto propio se pierde**). Terminado es haber
  visto todas las partes: si salta al final, Eco dice cuántas faltan y lleva a la primera. Tres interruptores: bienvenida (una
  vez por persona, `eco_avisos.bienvenida`) y sugerirlos en el globito. Los obligatorios pendientes salen en el
  globito y arriba de la lista. Tabla `sistema.eco_recorridos` (migración 164), ajustes en `sistema.configuracion`
  (`eco_recorridos`). Lo que no se pudo anotar queda en el equipo con el
  número del usuario. Lo de antes de esta ronda, que no decía de quién era, se suma a la cuenta de quien entre primero en él, marcado `de_equipo`.
- **Globito y ubicación (eco-10, Carlos, 26-dic-2026):** en Configuraciones › Inteligencia › Asistente IA › «Globito».
  - La esfera va abajo a la derecha (de fábrica), en la cabecera, en los dos lados u oculta, por separado en computadora (desde
    1280 px), tablet y celular (también acostado). Abajo, la página deja sitio al final y los avisos suben (`--eco-piso`), así no tapa el último botón.
  - El globito sale a ratos (cada 5 a 300 s), siempre o nunca. Turna los mensajes de la clínica, lo pendiente de cada quien (sin
    dinero ni nombres) y preguntas y recorridos según sus permisos; al tocarlo, Eco contesta o empieza el recorrido.
  - Se calla si alguien escribe, hay una ventana, un recorrido u otro aviso; la X lo calla 15 minutos y la campana de Eco, siempre.
  - Los mensajes propios llevan fechas y para quién (el panel principal de cada persona en Usuarios). Cada cambio va a la bitácora.
  - **Una invitación nueva** va en `INVITACIONES` (`globo.ts`); la prueba falla si Eco no entiende su pregunta como ese tema.
- **Voces y nombre (eco-9, Carlos, 26-dic-2026):** en Configuraciones › Inteligencia › Asistente IA › «Voz y nombre». Se elige la
  personalidad (Eco, Aura, Nova, Atlas, Vita o una propia) y el nombre, que cambia en todo Ecognia. La voz sale de ElevenLabs,
  de una de las 13 gratuitas o del equipo; si una falla, sigue la próxima sola.
  - Gratuitas: los recorridos van grabados y suenan al instante, también en el celular. Lo que cambia (cifras, respuestas) lo
    hace la propia computadora con el modelo, que baja una vez; en el celular o si es lenta, lo lee la voz del equipo.
  - ElevenLabs: la clave se guarda cifrada y no vuelve a la pantalla. Solo lee recorridos y textos con firma del servidor.
    Cada audio se guarda y se reutiliza, con tope de letras al mes. El plan gratis de ElevenLabs no permite uso comercial.
  - **Si cambia el texto de un recorrido:** correr `node tools/grabar-voz.mjs` y subir lo grabado (`--revisar` dice qué falta).
    Lo que no esté grabado no se calla: lo lee la computadora o la voz del equipo.
- **Recepcionista en línea (eco-8, Carlos, 26-dic-2026: «también trabajarás la eco recepcionista»):** chat en `/reservar` (y `/reservar?ayuda=1`),
  apagado de fábrica. Contesta con reglas (`apps/api/src/modulos/recepcion/`): servicios, precio, preparación, horario, dirección,
  seguros y turnos libres reales. Reglas: primero las señales de alarma (911; crisis, la línea Cuida tu Salud Mental); no da consejos médicos; no
  enseña citas ni resultados; dice que es automática; nunca da turnos de un estudio que el paciente no nombró, pregunta cuál. No pide datos en la
  conversación: al tocar una hora sigue en «Sus datos», con el formulario, el consentimiento y el captcha de siempre. «Que me llamen» crea una
  tarea para la persona elegida (urgente si cuenta una alarma). Configuraciones › Asistente IA › Recepcionista: encender, saludo, quién llama,
  cifras de 30 días, preguntas sin respuesta y respuestas propias. Tablas `sistema.recepcion_uso` (90 días, sin IP ni nombres) y
  `sistema.recepcion_respuestas` (migración 161). Límite: 40 preguntas por IP cada 10 minutos.
  - **Frases libres (ronda 4 del plan de la IA, 1-ene-2027, migración 187):** interruptor «La IA ayuda a entender frases libres», apagado de
    fábrica, también para WhatsApp e Instagram. Orden: alarmas → botones → respuestas de la clínica → reglas → IA solo si las reglas se
    quedaron cortas (`seQuedoCorta`). La IA (`recepcion/ia.ts`) devuelve tema, servicio, día y turno, comprobados contra el catálogo y el
    calendario; **nada de lo que escribe le llega al paciente**. Si falla, tarda 8 segundos o llega al tope, contestan las reglas. Si ve una
    emergencia que las reglas no vieron, manda al 911 y avisa a la clínica. Usa el modelo más barato del proveedor elegido.
  - **Citas dentro del chat (ronda 5 del plan de la IA, 1-ene-2027):** interruptor «Citas dentro del chat», apagado de fábrica, para la página,
    WhatsApp e Instagram. En la página, al tocar una hora se abre el formulario dentro del mismo chat (nombre, teléfono, seguro, correo, consentimiento
    y captcha) y al terminar salen el código, la preparación, cómo llegar y «Cambiar o cancelar». Sin horas libres, «Avisarme si se libera un
    horario» guarda en la lista de espera. Los datos van en el formulario, nunca en la conversación ni hacia la IA. Por chat, `docs/modulos/conversaciones.md`.
  - **Probar la recepcionista** (misma pantalla, solo superadministrador): se conversa con ella apagada o encendida, con IA o sin ella; dice
    quién entendió y qué sacó. No reserva ni cuenta en las cifras. «Pasar las frases» corre el banco (`recepcion/banco.ts`, 30 frases con su
    respuesta correcta): al cambiar de modelo o de instrucciones no puede dar menos que antes. Una frase nueva que falle se agrega ahí.
- **Dinero y e-CF (eco-2, 26-dic-2026):** contesta lo facturado (contra el período anterior), lo cobrado por método, por
  cobrar, por pagar, disponible, gastos, ganancia, ITBIS, comprobantes que quedan y estado de los e-CF. Cada cifra usa la
  cuenta de su pantalla (`eco/datos-finanzas.ts`), con su permiso; lo de meses anteriores en ventas pide «Ver reportes» o
  «Ver contabilidad». Quién debe y a quién se debe no se lee en voz alta. En la esfera salen «Por cobrar» y, solo si hay
  algo que atender, «e-CF». El 607 y el archivo del 608 todavía no existen, y Eco lo dice.
- **Guía de todos los módulos (eco-4, 26-dic-2026):** explica paso a paso la consulta, los documentos, las imágenes, la salud
  ocupacional, los catálogos, la contabilidad, la tesorería, las compras, la nómina, las tareas, los usuarios, el perfil y la
  configuración. Cada tema pide el permiso de su pantalla; lo que ahí solo hace el superadministrador (usuarios, médicos nuevos,
  empresas nuevas, seguridad) lleva `soloSuper: true`. Todo texto en **negrita** es el de la pantalla: `eco-4-guia` lo comprueba.
- **Recorridos (eco-3, Carlos 25-dic-2026):** en la pestaña «Recorridos» se elige un módulo; Eco lo abre, atenúa la pantalla e
  ilumina cada parte con su explicación. Solo enseña: lo de atrás no se puede tocar. Salen solo los módulos y las partes que la
  persona puede ver. También se pide en el chat («recorrido de inventario»). Los pasos están en
  `marco/eco/recorridos/*.ts` y se buscan por el nombre accesible del botón o la zona: **si un módulo cambia ese nombre, se
  actualiza el paso** (el flujo 56 falla solo si se queda con menos de dos pasos; con uno perdido, el paso se salta). Un módulo nuevo agrega su clave en
  `CLAVES_RECORRIDO` (`packages/shared/src/eco.ts`) y sus pasos. Lo ya visto se guarda en su cuenta (eco-11).
- **Panel lateral (Carlos, 25-dic-2026: «parecido al CRM anterior… con desglose de cada cosa del módulo seleccionado»):** desde
  1024 px de ancho (y más de 500 de alto) el recorrido abre un panel a la derecha (`PanelRecorrido.tsx`) con todas las partes del
  módulo y su explicación; tocar una la ilumina, la pantalla se corre para que nada quede debajo y «Todos los recorridos» cambia de
  módulo sin salir. En celular y tablet es una tarjeta (`TarjetaRecorrido.tsx`) que lista las partes y va paso a paso.
- **Esfera (eco-1b, Carlos 25-dic-2026):** pantalla completa que nace del botón. Dice cómo va el día y enseña el resultado de
  cada módulo; tocar uno lo abre de cerca, con su botón. «Esfera · Chat» cambia de modo. Siempre en la noche de Ecognia.
- **Qué ve cada quien:** su permiso y las tarjetas que le otorgaron en el panel. El médico, lo suyo; Recepción, su mostrador.
- **Cifras solo con permiso (Carlos, 25-dic-2026: «algunos usuarios no deben saber, solo si se le da el permiso»):** cada dato del
  centro pide dos permisos: el de su módulo y el de Eco (Usuarios › Permisos › Asistente IA). El dinero pide `puede_eco_finanzas`
  («Le dice las cifras del negocio»); la agenda, tareas, PACS e inventario, el suyo. Va en `cifra` del tema y en `DICE_ECO` de
  `resumen.ts`; la prueba `eco-4-guia` falla si un tema nuevo da un dato sin declararlo. De fábrica lo tienen el superadministrador
  y el administrador; el personal y los visores, no. La guía y los recorridos son de todos. Evaluaciones y Certificados tienen su
  interruptor, pero Eco todavía no da esos datos.
- **Voz:** encendida al abrir (eco-15); se apaga con el icono del sonido. Usa solo voces instaladas en el equipo, sin costo y sin mandar nada fuera, y nunca dice nombres:
  un tema cuya respuesta nombra a un paciente lleva `reservado: true`.
- **Contesta** con pasos, un botón que lleva a la pantalla y preguntas parecidas. Entiende faltas, sinónimos y fechas.
- **Datos en vivo:** cuántas citas hay, quién sigue, primer espacio libre y cuántos pacientes, según el permiso.
- **Aprende:** el superadministrador une una pregunta pendiente con su respuesta y Eco la contesta para todos.

## Agregar un tema
Añade un objeto en el archivo de `guia/` de su módulo: `id`, `titulo`, `permiso` (o `soloSuper`), `cifra` si da un dato del centro, 6 o más `frases` como las diría la gente,
`texto`, `pasos` con el nombre exacto de los botones, `acciones` y `relacionadas`. La prueba comprueba que cada frase
encuentre su tema y no choque con otro.
