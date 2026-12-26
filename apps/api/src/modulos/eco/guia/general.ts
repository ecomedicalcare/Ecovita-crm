import { PREGUNTAS_AYUDA } from '@ecovita/shared';
import type { Tema } from '../motor';

/** El texto sale del Centro de ayuda, para que los dos digan siempre lo mismo. */
const ayuda = (pregunta: string) => {
  const p = PREGUNTAS_AYUDA.find(([t]) => t === pregunta);
  if (!p) throw new Error(`Eco: falta en PREGUNTAS_AYUDA «${pregunta}»`);
  return p[1];
};
const PERFIL = { tipo: 'ir', ruta: '/perfil', txt: 'Abrir mi perfil' } as const;
const base = { modulo: 'general' } as const;

/** eco-1 · Lo que vale para todo el sistema. */
export const GENERAL: Tema[] = [
  { ...base, id: 'general.eco', titulo: 'Qué puede hacer Eco',
    frases: ['que puedes hacer', 'que sabes hacer', 'quien eres', 'que eres', 'como funcionas', 'para que sirves', 'ayuda', 'en que me ayudas', 'que preguntas contestas', 'eres una ia'],
    texto: 'Soy Eco. Te digo cómo se hace cada cosa y dónde está, y te doy algunas cifras del día. Conozco todos los módulos: **Agenda**, **Pacientes**, la consulta, los documentos, las imágenes, las finanzas, el inventario, la nómina y la configuración. También te enseño cualquier módulo con un **recorrido** en su propia pantalla. También anoto tareas y confirmo citas, siempre que me digas **Sí, hazlo**. Nunca cobro ni borro nada.',
    relacionadas: ['general.acciones', 'agenda.crear', 'consultorio.atender', 'ventas.crear', 'general.buscar'] },
  { ...base, id: 'general.acciones', titulo: 'Lo que Eco hace por ti',
    frases: ['que puedes hacer por mi', 'que acciones haces', 'eco hazlo tu', 'puedes crear tareas', 'dar ordenes a eco', 'puedes confirmar una cita', 'que te puedo pedir que hagas'],
    texto: 'Pídemelo como se lo dirías a un compañero. Te enseño lo que voy a hacer y solo lo hago si tocas **Sí, hazlo**. Después lo puedes deshacer.',
    pasos: ['**Anotar una tarea:** «recuérdame llamar al laboratorio mañana a las 9».', '**Marcarla como hecha:** «marca como hecha la tarea del laboratorio».', '**Cambiarla de día:** «pasa la tarea del laboratorio para el lunes».', '**Confirmar una cita:** «confirma la cita de las 10».', '**Marcar la llegada:** «llegó el paciente de las 10».'],
    relacionadas: ['tareas.crear', 'agenda.confirmar', 'general.eco'] },
  { ...base, id: 'general.ia', titulo: 'La IA de pago de Eco',
    frases: ['preguntarle a la ia', 'usar la ia de pago', 'activar la ia de pago', 'cuanto cuesta la ia', 'tope de la ia', 'por que no me sale la ia', 'crear un documento con la ia', 'crear una imagen con la ia', 'hacer un pdf con la ia'],
    texto: 'Yo contesto con la guía de Ecognia, sin costo. Quien tenga el permiso puede cambiar a **IA** en el chat y conversar de cualquier tema, buscar en internet y pedir documentos en PDF o imágenes. Sale lo que escribes sin nombres, cédulas ni teléfonos, nunca los datos del centro.',
    pasos: ['El superadministrador la enciende en **Configuraciones › Asistente IA › IA de pago** y pone el tope del mes.', 'En **Usuarios**, da el permiso **Puede preguntarle a la IA de pago** a cada persona.'], relacionadas: ['general.eco'] },
  { ...base, id: 'general.recepcionista', titulo: 'La recepcionista en línea', soloSuper: true,
    frases: ['recepcionista en linea', 'encender la recepcionista', 'apagar la recepcionista', 'asistente de la pagina de reservas', 'contestarle a los pacientes en la pagina de reservas', 'que me preguntan los pacientes en linea'],
    texto: 'Contesta a los pacientes en la página de reservas, sin costo: servicios, precios, horario y turnos libres. No da consejos médicos ni enseña datos de nadie, y si alguien cuenta una emergencia lo manda al 911.',
    pasos: ['Entra a **Configuraciones › Asistente IA › Recepcionista** y enciende **Recepcionista en la página de reservas**.', 'Elige **Quién llama a los pacientes**: le llega una tarea cuando alguien pide que lo llamen.', 'En **Sin respuesta**, toca **Contestar** para enseñarle lo que no supo.'], relacionadas: ['general.eco'] },
  { ...base, id: 'general.avisos_eco', titulo: 'Los avisos de Eco',
    frases: ['apagar los avisos de eco', 'encender los avisos de eco', 'que eco no me avise', 'quitar los avisos del asistente', 'por que eco me avisa', 'cuando avisa eco'],
    texto: 'Te digo cómo empieza tu día, lo que te queda por atender desde las 5:00 p. m. y lo nuevo que aparezca. Si puedes ver las cifras del negocio, también el resumen de la semana. Solo te digo lo que tu usuario puede ver.',
    pasos: ['Abre a Eco.', 'Toca la **campana** de arriba para apagarlos o encenderlos. Solo cambia para ti.'], relacionadas: ['general.eco'] },
  { ...base, id: 'general.recorrido', titulo: 'Ver un recorrido',
    frases: ['ver un recorrido', 'recorrido del sistema', 'recorrido guiado', 'hacer un tour', 'ensename a usar el sistema', 'soy nuevo aqui', 'como empiezo a usar el sistema'],
    texto: 'Elige un módulo y te lo enseño en su propia pantalla: ilumino cada parte y te digo para qué sirve. No cambia nada, y puedes salir cuando quieras.',
    acciones: [{ tipo: 'recorrido', clave: null, txt: 'Elegir un recorrido' }, { tipo: 'recorrido', clave: 'general', txt: 'Conocer Ecognia' }], relacionadas: ['general.buscar', 'general.eco'] },
  { ...base, id: 'general.saludo', titulo: 'Hola',
    frases: [], texto: '¡Hola! Pregúntame cómo se hace algo o dónde está, con tus palabras. Por ejemplo: «cómo muevo una cita» o «cuántas citas hay mañana».',
    relacionadas: ['general.eco'] },
  { ...base, id: 'general.gracias', titulo: 'Gracias',
    frases: [], texto: 'A la orden. Aquí estoy si necesitas algo más.' },
  { ...base, id: 'general.buscar', titulo: 'Encontrar un módulo',
    frases: ['buscar un modulo', 'donde estan los modulos', 'no encuentro un modulo', 'abrir el menu', 'donde esta el menu', 'fijar el menu lateral'],
    texto: 'Todos están en el menú de la izquierda; en el celular, en la barra de abajo. Lo más rápido es **Ctrl + K** (o la lupa): escribe el nombre del módulo o de lo que quieres hacer.',
    relacionadas: ['general.permiso', 'general.atajos'] },
  { ...base, id: 'general.permiso', titulo: 'No veo un módulo', texto: ayuda('No veo un módulo en el menú'),
    frases: ['no veo un modulo en el menu', 'no tengo permiso', 'no me deja entrar a un modulo', 'me falta una opcion', 'pedir acceso a un modulo', 'dar permisos a un usuario'], relacionadas: ['general.buscar'] },
  { ...base, id: 'general.atajos', titulo: 'Atajos de teclado',
    frases: ['atajos de teclado', 'teclas rapidas', 'usar el teclado'],
    texto: '**Ctrl + K** abre el buscador y **/** va al buscador de la pantalla. Con **G** y una letra saltas a un módulo: **G** y **A** abre la Agenda, **G** y **P** abre Pacientes. La lista completa está en Ayuda › Atajos.',
    acciones: [{ tipo: 'ir', ruta: '/ayuda#atajos', txt: 'Ver los atajos' }] },
  { ...base, id: 'general.clave', titulo: 'Cambiar mi contraseña',
    frases: ['cambiar mi contrasena', 'cambiar mi clave', 'poner una clave nueva'],
    texto: 'En **Mi perfil › Seguridad** escribes la contraseña actual y la nueva. Si no recuerdas la actual, sal y usa **«¿Olvidaste tu contraseña?»** en la pantalla de inicio.',
    acciones: [PERFIL], relacionadas: ['general.olvide', 'general.2fa'] },
  { ...base, id: 'general.olvide', titulo: 'Olvidé mi contraseña', texto: ayuda('Olvidé mi contraseña, ¿cómo entro?'),
    frases: ['olvide mi contrasena', 'olvide la clave', 'no puedo entrar', 'mi cuenta esta bloqueada', 'recuperar mi contrasena'], relacionadas: ['general.clave'] },
  { ...base, id: 'general.2fa', titulo: 'Verificación en dos pasos', texto: ayuda('¿Cómo activo la verificación en dos pasos?'),
    frases: ['activar la verificacion en dos pasos', 'no me llega el codigo', 'codigos de respaldo', 'activar 2fa', 'google authenticator'], acciones: [PERFIL], relacionadas: ['general.clave'] },
  { ...base, id: 'general.tema', titulo: 'Cambiar el tema o los colores', texto: ayuda('¿Cómo cambio el tema o los colores?'),
    frases: ['poner modo oscuro', 'cambiar los colores', 'cambiar el tema', 'personalizar la apariencia', 'letra mas grande'] },
  { ...base, id: 'general.sesion', titulo: 'La sesión se cerró sola', texto: ayuda('La sesión se cerró sola'),
    frases: ['la sesion se cerro sola', 'el sistema me saca solo', 'se cierra la sesion', 'me desconecta'] },
  { ...base, id: 'general.recuperar', titulo: 'Recuperar algo eliminado', texto: ayuda('Eliminé algo por error, ¿se puede recuperar?'),
    frases: ['recuperar algo eliminado', 'elimine algo por error', 'donde esta la papelera', 'borre algo sin querer'], relacionadas: ['agenda.eliminar', 'pacientes.eliminar'] },
  { ...base, id: 'general.qr', titulo: 'Verificar un documento con su QR', texto: ayuda('¿Cómo verifica un tercero un documento?'),
    frases: ['verificar un documento', 'para que es el qr', 'validar un certificado', 'codigo qr del documento', 'saber si un certificado es valido'] },
  { ...base, id: 'general.canales', titulo: 'El WhatsApp o el correo no salen', texto: ayuda('El WhatsApp o el correo no salen'),
    frases: ['no sale el whatsapp', 'no llegan los correos', 'el correo no se envia', 'error al enviar un correo', 'configurar el whatsapp'], relacionadas: ['agenda.recordar'] },
  { ...base, id: 'general.imprimir', titulo: 'No me sale la impresión',
    frases: ['la impresora no imprime', 'no imprime', 'no me deja imprimir', 'el ticket sale cortado', 'no se abre el pdf', 'la impresion sale mal'],
    texto: 'Los documentos se abren en una ventana aparte, lista para imprimir.',
    pasos: ['Si no se abre nada, el navegador bloqueó la ventana: permite las ventanas emergentes de este sitio.', 'En la ventana de imprimir revisa que esté elegida la impresora correcta.', 'Si sale cortado, revisa que el tamaño del papel sea el de esa impresora.'] },
  { ...base, id: 'general.pdf', titulo: 'Un PDF no muestra mis cambios', texto: ayuda('¿Por qué un PDF no muestra mis cambios?'),
    frases: ['el pdf no muestra mis cambios', 'el documento impreso sale viejo', 'el pdf sale sin los cambios'] },
];
