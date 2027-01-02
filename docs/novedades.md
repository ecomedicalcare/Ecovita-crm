# Novedades de Ecognia

> Lo que lee la gente de la clínica en **Novedades** (menú de la cuenta, campana y Centro de ayuda). Carlos, 29-dic-2026:
> «que cada optimización o mejora que se haga se vea ahí registrada» y que se avise. **Cada PR que cambie algo que se
> vea o se use agrega su línea aquí** en el día en que se fusiona (si el día no existe, se crea arriba, debajo de
> «En camino»). Lo interno (planes, auditorías, pruebas, agentes) no va aquí: va en `docs/CHANGELOG.md`.
>
> Formato (lo revisa `packages/shared/test/novedades.test.ts`, el CI queda en rojo si una línea no lo sigue):
> `## 29-dic-2026` para el día y `- Nuevo · Dónde: qué cambia`, con tipo `Nuevo`, `Mejora` o `Arreglo`. Una línea
> larga sigue en la de abajo con dos espacios. Palabras de la clínica: sin códigos de ronda, números de PR ni migraciones.
> «En camino» es lo que falta por mejorar o se está haciendo; se quita de ahí cuando se publica.

## En camino
- Mejora · Vista Aplicaciones: los demás módulos irán recibiendo su menú propio, uno a la vez.
- Nuevo · PACS: visor avanzado de imágenes en la nube, con su propia dirección y avisos al administrador.
- Mejora · Todo Ecognia: prueba de carga para confirmar que todo responde rápido con 1.000 personas conectadas.

## 2-ene-2027
- Nuevo · Comunicación: los recordatorios, confirmaciones y cambios de cita que Ecognia envía por WhatsApp, SMS o correo se leen dentro
  de la conversación del paciente, y se ve si alguno no salió.
- Nuevo · Comunicación: si una persona escribe por WhatsApp y también por Instagram o Messenger, se pueden unir sus conversaciones para
  leerlas juntas. Se elige por dónde contestar y se pueden separar.
- Mejora · Papelera: 16 módulos mandan lo eliminado a la Papelera de Gestión. En el menú «⋯» de cada módulo, «Ver la papelera»
  abre su pestaña; las papeleras sueltas de Empresas, Ítems, Recetas y Órdenes, y la lista del zafacón de la Agenda ya no hacen falta.
- Mejora · Todo Ecognia: al eliminar, el aviso trae «Deshacer» en todos esos módulos, también cuando eliminas varios a la vez.
- Mejora · Agenda: si deshaces y otra cita ya tomó esa hora, Ecognia pregunta si la devuelves como sobrecupo.
- Mejora · Papelera: la búsqueda encuentra un ítem por su SKU, referencia o código de barras, y una cuenta por su correo. Al abrir una
  cuenta eliminada se ven los permisos que recupera.
- Nuevo · ARS: se puede eliminar una ARS creada por error o repetida. Si ya tiene pacientes, citas o reclamos, se desactiva.
- Mejora · Médico-legales: al enviar un documento a la papelera puedes escribir el motivo.
- Arreglo · Papelera: al buscar enseguida de cambiar de pestaña, la búsqueda ya no vuelve sola a «Todo».

## 1-ene-2027
- Mejora · Asistente de IA: en modo claro, el icono del asistente se ve un poco más oscuro y con más color para que se
  distinga bien sobre el fondo.
- Mejora · Pacientes: «Borrar para siempre (prueba)» ya no acepta a un paciente con algo firmado o emitido, y dice qué tiene.
- Nuevo · Papelera: el superadministrador puede borrar para siempre uno o varios elementos, y vaciar de una vez los que ya pasaron su
  plazo. Pide escribir el nombre (o BORRAR) y la contraseña. Lo atendido, emitido o firmado se conserva 5 años; lo cobrado o
  facturado y las evaluaciones anuladas no se borran nunca.
- Mejora · Papelera: cada elemento dice hasta qué fecha está protegido, o que no se borra.
- Mejora · Ítems: su papelera ya solo restaura; borrar para siempre se hace en la Papelera de Gestión.
- Arreglo · Pacientes: al borrar para siempre un paciente de prueba se quitan también los archivos de las imágenes de sus estudios.
- Nuevo · Papelera: en el menú, Gestión, un solo lugar con lo eliminado en cada módulo, una pestaña para cada uno. Se busca por nombre,
  código o paciente, se ve quién lo borró, cuándo y por qué, y se restaura uno o varios a la vez.
- Mejora · Papelera: una cita puede volver a su hora aunque ya la tenga otra, como sobrecupo, si tienes ese permiso. Y una cuenta o
  un ítem que estaba desactivado vuelve desactivado.
- Nuevo · Base de datos: una vez al mes Ecognia prueba sola que el respaldo se puede restaurar, sin tocar los datos de la clínica, y
  avisa por correo si falla. También se puede pedir con el botón «Probar restauración».
- Nuevo · Pacientes: el superadministrador puede borrar para siempre un paciente de prueba desde el menú ⋯ de la fila.
  Pide su contraseña y escribir el nombre completo; se borra con todo lo suyo, y no se puede si tiene facturas o cobros.
- Nuevo · Recetas y Órdenes: al corregir un documento ya emitido se guarda cómo estaba antes, con la fecha y quién lo corrigió.
  Se ve al abrir el documento, en «Versiones anteriores».
- Mejora · Mi perfil: si cambias tu correo, el nuevo empieza a valer cuando abres el enlace que te llega. Un error al escribirlo ya no
  deja la cuenta sin recuperación.
- Arreglo · Entrada: en un equipo lento, el cursor ya no salta al campo «Usuario» cuando alguien está escribiendo su contraseña.
- Mejora · Médicos: el perfil de médico que una persona crea para sí queda inactivo hasta que alguien del centro lo active. Llega un
  aviso de seguridad cuando hay uno por activar, y un médico inactivo no puede emitir documentos.
- Mejora · Entrada: verificación en dos pasos, con 7 días de aviso. Después, los administradores la activan al entrar y las demás
  personas solo para abrir un módulo delicado: Contabilidad, Tesorería, Compras, Nómina, Reportes, Certificación e-CF, Usuarios, Seguridad y
  Base de datos. Agenda, Pacientes, Ventas, Caja y lo demás siguen igual. Se activa una vez con una app del teléfono y se guardan 10 códigos de respaldo.
- Mejora · En vivo: arriba, lo cobrado hoy frente al mismo día de la semana pasada a esta misma hora, los pacientes atendidos,
  quién espera en sala y lo atendido que falta por cobrar. Nuevos bloques «Cómo va el día», «Cobros por hora» y «Citas de hoy
  por hora», aviso si alguien lleva más de 30 minutos en sala, y cada cobro nuevo destella al llegar. La pantalla entra en orden.
- Mejora · Panel TV: nueva tarjeta «Ahora en la clínica» (sala de espera, atendidos y la barra del día) y «Citas de hoy por hora».
  Las tarjetas entran con un fundido, las cifras cuentan y las barras crecen; los puntos de abajo llevan a cada tarjeta y
  muestran el tiempo que falta, y en pantallas táctiles se pasa deslizando el dedo. Se actualiza cada minuto.
- Mejora · Comunicación: el menú Conversaciones ahora se llama Comunicación y reúne las conversaciones, la recepcionista y los canales
  (WhatsApp, Instagram y Messenger). Recepción sigue viendo solo las conversaciones; la recepcionista y los canales son del superadministrador.
- Nuevo · Conversaciones: la recepcionista también contesta por Messenger, la mensajería de la página de Facebook, y sus mensajes llegan
  a la misma bandeja. Viene apagado y se conecta en Comunicación, Canales.
- Mejora · Aviso de privacidad: ahora dice que los mensajes también pueden pasar por Instagram y Messenger.
- Mejora · Seguridad: Ecognia pide tu contraseña antes de crear usuarios, cambiar permisos o accesos, exportar la lista de
  pacientes o bajar varias historias juntas. Después de ponerla no la vuelve a pedir en 10 minutos.
- Mejora · Mi perfil: para quitar la verificación en dos pasos o crear códigos de respaldo nuevos hace falta también un código.
- Nuevo · Configuración: en el monitor de seguridad se pueden cerrar las sesiones de todos a la vez, menos la tuya.
- Mejora · Asistente: hablarle con el micrófono ya no descarga ningún archivo. Lo que dices lo pasa a texto ElevenLabs, si la clínica
  puso su clave, o el dictado gratis del navegador. Se elige en Configuración, Asistente IA, Voz y nombre.
- Nuevo · Recepcionista: el paciente termina su cita dentro del chat, en la página de reservas, WhatsApp e Instagram, y recibe la
  preparación y cómo llegar. Viene apagado y se enciende en Comunicación, Recepcionista.
- Nuevo · Recepcionista: por WhatsApp el paciente cambia o cancela su cita, solo desde el mismo teléfono y escribiendo el nombre. Si
  no hay hora, queda en la lista de espera de la Agenda.
- Mejora · Contraseñas: al crear o cambiar una, Ecognia rechaza las que ya se filtraron en internet. Una frase de 15 caracteres
  o más vale sin mayúsculas, números ni símbolos.
- Nuevo · Recepcionista: puede entender frases como «una sono de la barriga, el sábado temprano» con ayuda de la IA. Los precios y las
  horas salen siempre de Ecognia. Viene apagada y se enciende en Comunicación, Recepcionista.
- Nuevo · Recepcionista: se puede conversar con ella en Comunicación antes de encenderla y ver qué entendió de cada frase.
- Arreglo · Configuración: en Avisos al administrador, el interruptor «Resumen diario» ahora sí enciende el resumen
  de cada mañana (es el mismo de su tarjeta) y se quitó «Correo al administrador», que no hacía nada.
- Mejora · Configuración: la tarjeta del resumen diario dice cuándo salió el último y avisa si los envíos automáticos
  de la Agenda están apagados; si un envío falla, se vuelve a intentar a la media hora.
- Nuevo · Conversaciones: cada conversación puede tener una persona que la lleva, etiquetas y notas internas que el paciente no ve. Se
  busca también por lo que dijo y se ve cuánto lleva esperando.
- Nuevo · Conversaciones: la cita se crea al lado, sin salir del mensaje. Pasadas 24 horas se puede escribir por WhatsApp con una
  plantilla aprobada.
- Nuevo · Conversaciones: los mensajes aparecen al momento y hay cifras de la semana. La IA puede sugerir una respuesta, que nunca se
  envía sola; viene apagada.
- Arreglo · Asistente de IA: en una computadora lenta, un «sí» o un «no» corto por el micrófono ya se oye.
- Nuevo · Base de datos: el superadministrador ve con qué versión de Node.js corre Ecognia y en qué carpeta está.
- Nuevo · Informes de imágenes: el chat con la IA va escribiendo la respuesta delante de ti. Se puede parar, pedir de nuevo o
  cambiar la pregunta, dictarla y tener varias conversaciones por estudio.
- Mejora · Informes de imágenes: el asistente de IA está en un solo panel al lado del informe. Antes de pasar un texto enseña
  cómo queda, y se le puede decir si una respuesta sirvió para que recuerde cómo la prefieres.
- Nuevo · Bitácora: cada día se sella con una huella. Si alguien altera los registros por fuera de Ecognia, sale un aviso.
- Mejora · Informes de imágenes: al asistente de IA tampoco le llegan los nombres de otras personas, como el médico que refiere
  o un familiar. Al volver la respuesta, todo queda en su sitio.
- Nuevo · Configuración: en IA y APIs se ve cuánto va gastado en el mes por módulo y quién la usa. Cada módulo tiene su tope en
  dólares y se avisa por correo al 80 %.
- Nuevo · Configuración: se puede elegir una IA de respaldo para cuando la principal no pueda contestar.
- Mejora · Bitácora: ahora queda anotado quién abrió la ficha, la historia, una evaluación, una nota o un documento de un
  paciente. Lo anotado no se puede cambiar ni borrar.
- Nuevo · Avisos de seguridad: avisan si alguien exporta la lista completa de pacientes, exporta fuera de horario o hace
  muchas exportaciones seguidas.
- Mejora · Recordatorios de citas: cada recordatorio sale una sola vez, aunque el sistema lo intente dos veces seguidas.
- Mejora · Informes de imágenes: el asistente de IA ya no recibe el nombre, el documento, el teléfono ni las fechas que
  estén escritos en el informe. Al volver la respuesta, todo queda en su sitio.
- Mejora · Enviar al paciente: hay un tope de envíos por persona y hora, para frenar un uso indebido de la cuenta.
- Mejora · Fotos y estudios: al subir una imagen se le quita la ubicación y los datos del teléfono. La foto se ve igual.
- Mejora · Exportar a Excel: los textos que parecen fórmulas se abren como texto en todas las exportaciones.
- Nuevo · Médicos: en la ficha, pestaña «Foto, firma y sello», cada médico elige quién más puede emitir a su nombre.
- Mejora · Recetas, certificados e informes: salen a nombre de un médico solo si los emite esa persona o alguien a quien
  autorizó. Los borradores se siguen preparando igual.
- Arreglo · Acceso: al terminar un bloqueo por intentos fallidos, la cuenta vuelve a tener todos sus intentos.
- Mejora · Configuración: en Seguridad se avisa si falta la clave que cifra la verificación en dos pasos.
- Nuevo · Base de datos: los respaldos ahora se pueden copiar solos en el OneDrive de la clínica, cifrados, junto con las
  imágenes, los PDF y los demás archivos subidos. Se conecta con un botón y avisa por correo si se atrasa.
- Mejora · Acceso: nuevos textos del panel de Ecognia («Toda la gestión médica, en un solo sistema»), «Te damos la
  bienvenida» y el botón «Entrar».
- Nuevo · Ayuda: tarjeta «Soporte de Ecognia» en Contacto. En Configuración, tarjeta «Acerca de Ecognia».
- Mejora · Todo Ecognia: se dice «Configuración» y «Ayuda» en todas partes, como en el menú.
- Mejora · Privacidad: la cabecera muestra la clínica y «Con tecnología de Ecognia», y hay una sección nueva, «Plataforma
  Ecognia», que explica cómo se protegen los datos.
- Mejora · Correos de seguridad: los avisos de contraseña, inicio de sesión y verificación en dos pasos llegan con la marca
  y el remitente de Ecognia.
- Mejora · Correos al paciente: las citas confirmadas, recordatorios y cancelaciones llegan sin emojis, con los datos de
  la clínica abajo, tratando al paciente de usted y con la hora como «9:30 a. m.».
- Nuevo · Todo Ecognia: al compartir el enlace por WhatsApp, correo o Teams sale una tarjeta con el logo y la descripción
  de Ecognia.
- Mejora · App instalable: nueva descripción, color de barra de Ecognia y accesos directos al mantener pulsado el ícono.
- Arreglo · Pestañas: el carnet, la historia clínica y la firma de documentos ya no muestran el nombre ni el expediente
  del paciente en la pestaña del navegador.
- Mejora · Acceso: el panel de Ecognia muestra la red neuronal arriba a la derecha y dice «Gestión médica integral» bajo el
  nombre.
- Arreglo · Agenda: al deshacer el borrado de una cita que paga la ARS, vuelven también su reclamo y sus estudios.
- Arreglo · Historia clínica: al devolver una alergia o una vacuna quitada, el expediente deja de decir que el paciente no tiene.

## 31-dic-2026
- Mejora · Configuración: en Correo, SMS y WhatsApp, los campos de usuario y clave dicen entre paréntesis qué va en cada
  uno según el proveedor (por ejemplo, en Mailjet «API Key» y «Secret Key») y dónde se consigue.
- Nuevo · Configuración: atajos de Mailjet y Resend entre los servidores de correo.
- Arreglo · Configuración: el navegador ya no rellena solo el usuario del correo con tu propio correo.
- Mejora · Configuración: en Horarios, la tabla de horas exactas ya no va en una caja dentro de otra.
- Arreglo · Todo Ecognia: cuando el texto elegido en una lista desplegable no cabe, termina en «…» en vez de cortarse de golpe.
- Mejora · Configuración: más aire entre una tarjeta y la siguiente, y espacios y esquinas parejos en todas las secciones.
- Arreglo · Configuración: al tocar una opción del índice de una sección, el título ya no queda tapado por la barra de arriba.
- Mejora · Configuración: el canal de correo sin configurar ya no se pinta de naranja fuerte; se ve como aviso suave.
- Mejora · Configuración: en el celular, los filtros de la bitácora y los colores de los documentos legales son más fáciles
  de tocar, y los nombres de los módulos en Permisos ya no se cortan.
- Arreglo · Panel principal: al elegir un período personalizado, los números no cambian hasta que aplicas las dos fechas,
  y la instantánea avisa cuando se descargó.
- Mejora · Panel principal: la parte de arriba es más limpia y las cifras se ven antes; el saludo y sus botones van
  en una fila y el período en otra, con «Ver como» en un solo botón.
- Mejora · Panel principal: los accesos rápidos muestran su nombre y, en el celular, las cifras ya se ven en la primera pantalla.
- Mejora · Panel principal: la frase del día solo sale cuando explica algo nuevo y ya no repite las cifras de «Hoy».
- Mejora · Panel principal: espacios más parejos, letra pequeña más legible y tarjetas de gráficas con el mismo margen
  en los cuatro lados en todo Ecognia.
- Mejora · Panel principal: imprimir el panel queda anotado en la bitácora, igual que exportarlo.
- Arreglo · Vista Aplicaciones: en la tablet, el menú de arriba empieza a la misma altura que el título de la página.
- Mejora · Vista Aplicaciones: el menú de arriba de cada módulo tiene un poco más de aire entre sus opciones.
- Mejora · Vista Aplicaciones: en la tablet, lo que no cabe en el menú de arriba pasa a «Más ▾», y el menú marca
  la sección también cuando cambias de pestaña dentro de la página.
- Nuevo · Vista Aplicaciones: Consultorio, Médicos, Usuarios, Mi perfil, Evaluación médica, Vademécum e Ítems también
  tienen su propio menú arriba, con su botón de crear donde hace falta.
- Nuevo · Vista Aplicaciones: PACS, Nómina y Tareas tienen su propio menú arriba con sus listas y secciones;
  PACS y Tareas, con su botón «Nuevo estudio» y «Nueva tarea».
- Nuevo · Vista Aplicaciones: Inventario, Contactos y Reportes tienen su propio menú arriba con sus listas y secciones;
  Inventario y Contactos, con su botón «Nuevo artículo» y «Nuevo contacto».
- Nuevo · Vista Aplicaciones: Compras, Tesorería y Contabilidad tienen su propio menú arriba con sus secciones (en
  Contabilidad, los libros juntos en «Libros») y Configuración.
- Nuevo · Vista Aplicaciones: Recetas y Órdenes tienen su propio menú arriba (cada tipo, Configuración) y su botón
  principal: «Nueva receta» y «Nueva orden».
- Mejora · Recetas: el tipo elegido (Reposo, Dieta…) queda en la dirección, como ya pasaba en Órdenes.
- Nuevo · Vista Aplicaciones: Certificados y Médico-legales tienen su propio menú arriba (listas por estado, Por vencer
  o Por firmar y Configuración) y su botón principal: «Nuevo certificado» y «Nuevo documento».
- Nuevo · Vista Aplicaciones: Historia clínica tiene su propio menú arriba (Expedientes, Mis pacientes, Control
  pendiente, Nueva historia y Configuración) y el botón «Atender paciente».
- Nuevo · Vista Aplicaciones: Pacientes tiene su propio menú arriba (listas, Incompletos, Con saldo, formulario
  completo, Informes y Configuración) y el botón «Nuevo paciente». En el celular se abre tocando «Pacientes» arriba.
- Mejora · Pacientes: la lista elegida (por ejemplo, Con saldo) queda en la dirección: al recargar o compartir el
  enlace se abre la misma.
- Nuevo · Vista Aplicaciones: la Agenda tiene su propio menú arriba (Calendario, Lista, Médicos, Sala de espera,
  Tareas, Informes y Configuración) y el botón «Nueva cita». En el celular se abre tocando «Agenda» arriba.
- Arreglo · Vista Aplicaciones: «Configuración» del menú de Facturación abre los ajustes de la factura.
- Nuevo · PACS › Estudio: «Descargar los informes del día en un PDF» junta en un solo archivo los informes firmados
  del paciente en el mismo día (por ejemplo, el Doppler arterial y el venoso, cada uno con su mapa).
- Mejora · Agenda › Nueva cita: el tiempo del mapeo se suma al de su Doppler, porque se hacen en la misma sesión.
- Mejora · Ítems: el Doppler y el mapeo dicen su región y si son arterial, venoso o ambos (en «Estudio vascular»).
- Mejora · Ventas y Agenda: cada mapeo va con su Doppler de la misma región y sistema; un mapeo solo, sin su Doppler,
  ya no se factura ni se agenda.
- Mejora · PACS › Mapa vascular: el mapa se abre solo en el estudio de su Doppler y empieza con lo que se cobró
  (venoso, arterial o ambos). Al firmar sin el mapa cobrado, Ecognia avisa antes.
- Nuevo · Asistente IA: Eco recuerda cómo te gusta trabajar («recuerda que prefiero las tareas a las 8»); lo ves y lo borras
  cuando quieras, y solo lo ves tú. Se aplica con la IA de pago.
- Nuevo · Configuraciones: guías de trabajo en Asistente IA › IA de pago: escribes qué hacer cuando pasa algo, por ejemplo
  si alguien falta a su cita, y Eco lo sigue sin que se lo repitan.
- Arreglo · PACS: el mapeo ya no crea un estudio vacío propio al completar la cita.
- Nuevo · Vista Aplicaciones: Facturación tiene su propio menú arriba (Documentos, Caja, Equipos, Clientes, Informes
  y Configuración) y el botón «Nueva factura»; al tocar su nombre se ven los otros módulos de Finanzas. En el celular
  se abre tocando el título.

## 30-dic-2026
- Mejora · Agenda › Nueva cita: la cédula y el teléfono se escriben con sus guiones solos (001-1234567-8, 809-555-0000).
- Mejora · Agenda › Nueva cita: el sexo se sugiere por el nombre (se avisa para revisarlo) y la nacionalidad sigue al sexo:
  Dominicana o Dominicano. Sexo, nacionalidad y dirección ya se ven sin abrir «Más datos».
- Mejora · Agenda › Zafacón: dice hasta qué día se puede sacar cada cita borrada. Las guarda 30 días y el plazo se
  cambia en Configuración › Horarios; después quedan archivadas, no se borran.
- Nuevo · Mantenimiento: cuando Ecognia se pone en pausa, se ve una página con la identidad de Ecognia que avisa
  sola cuando vuelve y, mientras tanto, un juego con Eco: salta los nudos y junta las luces del hilo neuronal.
- Mejora · Inicio: al entrar, el panel se arma pieza por pieza mientras se abre el telón: primero la frase y las
  cifras, luego las tarjetas, que se llenan y sus barras crecen. Los bloques de abajo entran igual al bajar.
- Nuevo · Avisos al celular: WhatsApp como canal (al teléfono de tu perfil), solo para lo urgente y el cierre del día.
- Nuevo · Avisos al celular: el cierre del día llega con su PDF adjunto, listo para imprimir o guardar.
- Nuevo · Avisos al celular: aviso al momento cuando un turno de caja cierra con sobrante o faltante, y cuando un
  supervisor aprueba la diferencia.
- Mejora · Avisos al celular: los cobros de citas sin factura en la Agenda también avisan y suman en «En vivo», igual que en
  el cierre del día.
- Nuevo · Configuración › Notificaciones: «Ajustes de los avisos» para elegir la hora del cierre, el resumen de los
  lunes, desde cuánto efectivo o descuento se avisa al momento y el horario de la clínica.
- Mejora · Aplicaciones: arriba pregunta «¿Quieres volver al menú lateral?» con un botón para volver a la vista normal.
  La rejilla es más corta: Configuración se abre desde una sola aplicación, y en el celular Novedades y Privacidad
  pasan a la tarjeta Cuenta, sin repetir Mi perfil ni Ayuda.
- Arreglo · Celular: con el teléfono de lado el menú lateral deja ver más módulos, y en pantallas muy chicas las cifras
  de arriba ya no se salen de su recuadro.
- Mejora · Inicio: el panel cambia entre claro y oscuro casi el doble de rápido y abre antes al recargar. Los bloques
  de abajo (mapa de calor, Explorar y Tus módulos) se arman al bajar hasta ellos.
- Mejora · Menú lateral y Aplicaciones: el menú del celular se usa con teclado y no se sale de pantallas chicas;
  «Vista aplicaciones» ya no saca del módulo abierto, la barra de módulos se desliza con la rueda del mouse y
  /apps se llama igual en todos lados: «Aplicaciones».
- Mejora · Todo Ecognia: los íconos pesan menos y Configuración, las fichas de pacientes y médicos y las listas
  largas solo dibujan lo que está cerca de la pantalla, así cambiar entre claro y oscuro es más rápido.
- Nuevo · Todo Ecognia: cada persona elige cómo navegar en Personalizar › Menú: «Menú lateral» o «Aplicaciones». Con
  Aplicaciones, en la computadora no hay barra lateral y los módulos se abren desde la cuadrícula; «Volver a la barra
  lateral» la trae de nuevo.
- Arreglo · Celular: el menú lateral se vuelve a abrir. Con el menú lateral, la última pestaña de abajo es «Menú»; con
  Aplicaciones, se abre desde el botón junto al buscador de Apps.
- Nuevo · Vista Aplicaciones: en la computadora y la tablet, cada módulo trae arriba una barra con los demás módulos de
  su área (por ejemplo Pacientes, Médicos, Historia clínica y PACS) para pasar de uno a otro sin volver a Apps.
- Nuevo · Aplicaciones: saludo con el nombre de la clínica y «Primeros pasos» mientras falten (datos de la empresa,
  primer paciente, primera factura e invitar al equipo), cada uno con un toque para hacerlo.
- Mejora · Celular: Inicio lleva una casa en la barra de abajo, para no confundirse con la cuadrícula de Apps.
- Arreglo · Asistente de IA: en el celular, la esfera vuelve a flotar en su sitio y, al tocarla, el asistente se abre
  otra vez desde ella con su efecto en vez de aparecer de golpe.
- Mejora · Pacientes: al abrir el expediente desde la lista, la cara del paciente viaja hasta la cabecera de su ficha
  con un movimiento corto, para no perder de vista a quién se abrió.
- Mejora · Todo Ecognia: los selectores de dos o tres opciones y las pestañas responden en cuanto se apoya el dedo,
  sin esperar a que la sección nueva se dibuje.
- Mejora · Todo Ecognia: el cambio entre módulos es más suave: al volver a uno ya abierto entra con un fundido corto, y las
  pestañas, el punto del menú, las gráficas y las tarjetas de cifras se mueven más rápido y con menos rebote.
- Mejora · Todo Ecognia: mientras abre un módulo, la pantalla de espera ya tiene su forma (pestañas, cifras y lista en
  su lugar) y la cruza un solo brillo suave; al aparecer, los bloques entran uno tras otro en menos de medio segundo.
- Nuevo · Mi perfil: pestaña Avisos para elegir qué avisos recibir por correo (cobros, caja, asistencia, ponche y
  seguridad) y cada cuánto: al momento, cada hora o en el cierre del día; con «Enviar una prueba».
- Nuevo · Configuración › Notificaciones: «Avisos al equipo» con quién recibe qué y perfiles listos (Dueño,
  Administrador, Recursos Humanos) que se asignan de un toque. El privilegio se da por persona en los permisos.
- Nuevo · Inicio › En vivo: los cobros de hoy, el total por método de pago, las anulaciones y notas de crédito, la
  caja y quién llegó, al día cada 30 segundos. Cada quien ve solo lo que le dieron.
- Nuevo · Mi perfil › Avisos: notificación en el celular (con la app instalada) además del correo. Cada cobro,
  anulación, nota de crédito y descuento avisa; un efectivo grande o un cobro fuera de horario llega al momento.
- Nuevo · Avisos al celular: cierre automático del día a las 8:00 p. m. por correo (y resumen en el celular) con el
  total por método de pago, seguros por ARS, notas de crédito, anulaciones, descuentos por persona, turnos de caja
  abiertos o con diferencia, citas atendidas sin cobrar, quién agendó y el ponche. Llega también en días sin ventas, y
  los lunes llega el resumen de la semana. «Enviarme el cierre de hoy» en Configuración › Notificaciones lo muestra.
- Nuevo · Avisos al celular: asistencia en vivo para Recursos Humanos (quién entró y salió, y a qué hora) y avisos del
  ponche fuera del CRM: tardanzas, faltas, jornadas sin cerrar, marcas corregidas a mano y relojes sin conexión.
- Nuevo · Avisos al celular: avisos de seguridad al momento cuando se cambian permisos, se borra algo para siempre o
  alguien entra fuera del horario de la clínica (o en domingo).
- Nuevo · Agenda: el Resumen muestra quién agendó las citas: por canal (personal, reserva en línea, recepcionista en
  línea, Eco, Conversaciones, punto de venta) y por persona del equipo. Cada cita dice quién la registró y se puede
  filtrar por canal.
- Mejora · Agenda: los colores de cada estado de la cita se ajustan solos al tema oscuro, más vivos y fáciles de
  distinguir.
- Nuevo · Agenda: el paciente confirma su cita contestando SÍ al recordatorio por WhatsApp; si contesta NO, la
  conversación pasa a la clínica para cambiarla (nada se cancela solo).
- Nuevo · Conversaciones: se ve si el número ya es de un paciente, con enlace a su ficha, y el botón «Agendar cita»
  abre la cita nueva con sus datos.
- Nuevo · Reservar en línea: «Recordar mis datos en este equipo» para no escribirlos otra vez (nunca el documento ni el
  seguro).
- Nuevo · Reservar en línea: el paciente puede agregar hasta dos estudios más a la misma cita; la duración y el precio se
  suman y las horas se ajustan a la duración total.
- Nuevo · Reservar en línea: la reserva también en inglés, con el botón ES · EN arriba del paso.
- Nuevo · Reservar en línea: quien reserva en inglés recibe en inglés la confirmación y los recordatorios (correo,
  WhatsApp y SMS), puede contestar YES o NO, y la página «Mi cita» para cambiarla o cancelarla también sale en inglés.
- Nuevo · Reservar en línea: la recepcionista en línea también entiende y contesta en inglés, y reconoce en inglés las
  señales de emergencia para mandar al 911.

## 29-dic-2026
- Nuevo · Reservar en línea: quien no encuentra horario deja su nombre y teléfono para que le avisen si se libera uno
  (llega a la lista de espera de la Agenda), y la cita se puede agregar a Google Calendar.
- Nuevo · Conversaciones: respuestas rápidas con un toque y filtro por WhatsApp o Instagram cuando los dos están
  encendidos.
- Nuevo · Recepcionista: gráfica de lo que atendió cada día en los últimos 30 días y botón «Probar aquí».
- Nuevo · Agenda: el resumen muestra la ocupación de cada médico (horas de citas frente a su horario), una meta de
  citas por día en la gráfica y se descarga en PDF.
- Mejora · Agenda: cobrar un precio distinto al del catálogo o dar descuento en una cita pide el permiso «Cambiar precios
  y descuentos», que se da en Usuarios.
- Mejora · Reservar en línea: botón fijo para hablar con la recepcionista, horarios en Mañana y Tarde, y menos reservas
  repetidas desde un mismo teléfono o documento.
- Mejora · Pantalla de turnos: el enlace de la televisión vence a los 180 días y ya no muestra el estudio por defecto.
- Arreglo · Eco: el asistente habla siempre con la voz elegida en Configuración, desde que se abre hasta que se cierra.
- Mejora · Agenda y Ventas: al elegir el servicio para facturar, si el nombre no cabe en el campo se ve completo debajo.
- Nuevo · Novedades: esta pantalla. Aquí queda cada mejora que se publica, y la campana avisa cuando hay algo nuevo
  desde tu última visita. En «En camino» se ve lo que se está preparando.
- Mejora · Agenda: el resumen de la vista se abre en un panel lateral con gráficas 2D y 3D, mapa de calor, cobros,
  estudios, médicos y tiempos, comparado con el período anterior.
- Mejora · Agenda: los montos del resumen solo los ve quien tiene permiso de ver facturas, y el reporte anual queda en
  la bitácora.
- Mejora · Reservar en línea: si algo falla sale «Intentar de nuevo», el primer paso carga sin saltos y los botones son
  más fáciles de tocar en el celular.
- Mejora · Eco: el asistente se ve sin fondo detrás del icono, las listas se desvanecen suave en el borde y el campo
  para escribir queda centrado bajo la esfera.
- Mejora · Todo Ecognia: las animaciones duran lo mismo en todas las pantallas y los adornos dejan de girar sin fin.

## 28-dic-2026
- Nuevo · Todo Ecognia: la dirección nueva ecognia.ecomedicc.do, con conexión segura (candado https).
- Nuevo · Inicio de sesión: se puede entrar con la cuenta de Google o de Microsoft.
- Mejora · Inicio: el Dashboard abre y responde más rápido, también al abrir o cerrar el menú lateral.
- Mejora · Todo Ecognia: una sola hoja de estilos para todo el CRM; el navegador la guarda una vez y las pantallas
  cargan más rápido.
- Mejora · Todo Ecognia: mientras se muestra el telón de entrada ya se van cargando la pantalla y sus datos.
- Nuevo · Eco: el asistente saluda al abrirse, contesta desde la esfera y trae 19 recorridos guiados nuevos. Al
  terminar un recorrido pregunta si sirvió.
- Mejora · Inventario: sus pestañas cargan juntas en una sola consulta.

## 27-dic-2026
- Nuevo · Nómina: «Enlace para la tableta» en Ponche. Cada sede tiene su enlace con código QR; los empleados marcan con
  PIN y foto sin iniciar sesión.
- Arreglo · Ponchar: el teléfono ya puede leer la ubicación para marcar.
- Mejora · Todo Ecognia: las ventanas protegen lo escrito: preguntan una sola vez antes de cerrar con cambios.
- Mejora · Seguridad: el inicio de sesión y la recuperación de contraseña son más seguros, y quien tenga la verificación
  en dos pasos puede usarla también al entrar con Google o Microsoft.
- Mejora · Agenda: carga en una sola petición y responde más rápido con muchas personas conectadas.
- Mejora · Pacientes: la lista carga sin saltos.

## 25-dic-2026
- Nuevo · Inicio: panel de Recepción con llegadas y sala, por cobrar antes de atender, citas de mañana por confirmar,
  riesgo de no venir y tareas. Se marca la llegada sin salir de Inicio.
- Nuevo · Gestión de usuarios: el superadministrador elige qué tarjetas del panel ve cada usuario y cada perfil.
- Nuevo · Certificados: en el laboral con reposo, las fechas y el diagnóstico pasan solos al texto.
- Arreglo · Consultorio: borrar la fecha ya no pierde lo escrito y «Atender siguiente» salta a quien no está registrado.
- Arreglo · Certificados: un certificado «No apto» ya no puede salir con el texto «apto para viajar».
- Mejora · Recetas, Órdenes y Certificados: sus ventanas usan el diseño del resto de Ecognia, marcan en rojo lo que
  falta y avisan de los signos fuera de rango.
- Mejora · Todo Ecognia: salir de una pantalla con algo sin guardar siempre pregunta.
- Arreglo · Agenda: marcar la llegada solo vale para las citas de hoy.

## 22-dic-2026
- Nuevo · PACS: «Capturar desde el equipo» con una capturadora USB, para los equipos sin DICOM: imágenes y clips de
  hasta 60 segundos.
- Nuevo · PACS: las medidas del ecógrafo llegan al informe y llenan los campos de la plantilla con un toque.
- Nuevo · PACS: los clips del ecógrafo se reproducen en el visor del estudio.
- Nuevo · PACS: «Imágenes sin asignar», para unir al estudio correcto las imágenes que llegan sin número.
- Nuevo · PACS: hallazgo crítico con aviso registrado: a quién se avisó, por qué medio y cuándo.
- Nuevo · PACS: adenda firmada aparte, debajo del informe en el PDF, sin cambiar el informe.
- Nuevo · PACS: frases rápidas con «/» en el informe y aviso de campos vacíos o fuera de rango antes de firmar.

## 21-dic-2026
- Nuevo · PACS: hoja única del informe con títulos fijos, campos que se recorren con Tab y cambio entre mm y cm.

## 19-dic-2026
- Nuevo · PACS: envío completo de imágenes al paciente (collages, todas o solo el informe) con enlace seguro.
- Mejora · PACS: lo firmado queda fijo, con su QR por versión y el PDF marcado.

## 18-dic-2026
- Nuevo · Documentos médicos: certificados, recetas y órdenes con el mismo motor de documentos.
- Nuevo · Plantillas: los correos al paciente se pueden editar en Plantillas › Correos.
- Nuevo · Validar: cualquiera puede verificar un documento escaneando su QR, y el paciente tiene su portal.

## 13-dic-2026
- Nuevo · Nómina: nómina completa (conceptos, préstamos, quincenas, banco, declaraciones, regalía, vacaciones y salidas).
- Nuevo · Ponche: horarios, zona permitida y kiosco con PIN.
- Nuevo · Reservar en línea: nueva reserva de citas con el consentimiento de la Ley 172-13.
