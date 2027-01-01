import type { Tema } from '../motor';

const con = { modulo: 'conversaciones', permiso: 'puede_atender_conversaciones' } as const;
const CON = { tipo: 'ir', ruta: '/conversaciones', txt: 'Abrir Conversaciones' } as const;

/** eco-8b · Guía de Conversaciones: WhatsApp, Instagram y Messenger. */
export const CONVERSACIONES: Tema[] = [
  { ...con, id: 'conversaciones.contestar', titulo: 'Contestar un WhatsApp, un Instagram o un Messenger',
    frases: ['contestar un whatsapp de un paciente', 'contestar los mensajes de instagram', 'contestar los mensajes de facebook', 'contestar un messenger', 'leer los whatsapp de los pacientes', 'quien escribio por whatsapp', 'responderle a un paciente por whatsapp', 'mensajes de pacientes sin contestar'],
    texto: 'La recepcionista contesta primero. Los que piden a una persona salen en **Por contestar**.',
    pasos: ['En Conversaciones abre la del paciente.', 'Escribe tu respuesta y pulsa **Enviar**. La recepcionista se calla en esa conversación.', 'Cuando termines, pulsa **Devolver a la recepcionista** o **Marcar atendida**.'],
    acciones: [CON], relacionadas: ['conversaciones.ventana', 'conversaciones.conectar'] },
  { ...con, id: 'conversaciones.ventana', titulo: 'No me deja escribirle a un paciente',
    frases: ['no me deja escribirle a un paciente por whatsapp', 'pasaron 24 horas del whatsapp', 'por que no puedo contestar un mensaje de instagram', 'por que no puedo contestar un mensaje de messenger'],
    texto: 'Meta solo deja escribir libremente dentro de las 24 horas del último mensaje del paciente. Después, en WhatsApp se puede enviar una **plantilla** aprobada por Meta. En Instagram y Messenger hay que esperar a que vuelva a escribir, o llamarle.',
    pasos: ['Abre la conversación. Si ya pasaron las 24 horas, abajo sale la lista de plantillas.', 'Elige una y llena sus datos. Ahí mismo dice si tiene costo.', 'Lee cómo queda y pulsa **Enviar mensaje**.'],
    acciones: [CON], relacionadas: ['conversaciones.contestar', 'conversaciones.conectar'] },
  { ...con, id: 'conversaciones.asignar', titulo: 'Repartir las conversaciones entre el equipo',
    frases: ['asignar una conversacion', 'repartir las conversaciones', 'pasarle una conversacion a otra persona', 'quien lleva esta conversacion', 'ver mis conversaciones', 'conversaciones sin asignar'],
    texto: 'Cada conversación puede tener una persona que la lleva. **Mías** enseña las tuyas y **Sin asignar** las que no ha tomado nadie.',
    pasos: ['Abre la conversación y mira la ficha del paciente. En el celular, pulsa **Ver ficha**.', 'En **Quién la lleva** elige a la persona.', 'Si pulsas **Contestar yo**, queda a tu nombre.'],
    acciones: [CON], relacionadas: ['conversaciones.notas', 'conversaciones.contestar'] },
  { ...con, id: 'conversaciones.notas', titulo: 'Notas y etiquetas de una conversación',
    frases: ['dejar una nota interna en una conversacion', 'nota que no vea el paciente', 'ponerle una etiqueta a una conversacion', 'etiquetar un chat', 'clasificar las conversaciones'],
    texto: 'La nota interna solo la ve el personal, nunca le llega al paciente. Las etiquetas dicen de qué trata: precio, seguro, cita.',
    pasos: ['En la conversación elige **Nota**, escríbela y pulsa **Guardar nota**.', 'Para etiquetarla, toca la etiqueta en la ficha del paciente.', 'Las etiquetas se cambian en Configuraciones, Asistente IA, pestaña **Recepcionista**.'],
    acciones: [CON], relacionadas: ['conversaciones.asignar', 'conversaciones.contestar'] },
  { ...con, id: 'conversaciones.cifras', titulo: 'Cuánto se tarda en contestar a los pacientes',
    frases: ['cuanto tardamos en contestar los whatsapp', 'cifras de las conversaciones', 'cuantas citas salieron de whatsapp', 'tiempo de respuesta a los pacientes'],
    texto: 'En Conversaciones, el botón **Cifras de la semana** enseña el tiempo en contestar, cuántas resolvió la recepcionista sola y cuántas terminaron en cita.',
    acciones: [CON], relacionadas: ['conversaciones.asignar', 'conversaciones.contestar'] },
  { ...con, permiso: 'puede_gestionar_usuarios', soloSuper: true, id: 'conversaciones.conectar', titulo: 'Conectar WhatsApp, Instagram o Messenger',
    frases: ['conectar whatsapp', 'conectar instagram', 'conectar messenger', 'conectar la pagina de facebook', 'que la recepcionista conteste por whatsapp', 'que la recepcionista conteste por instagram', 'encender whatsapp', 'apagar la recepcionista de whatsapp'],
    texto: 'En Configuraciones, Asistente IA, pestaña **Recepcionista**, busca WhatsApp, Instagram y Messenger y pulsa **Configurar**. Ahí están los pasos de Meta y dónde pegar cada clave.',
    acciones: [{ tipo: 'ir', ruta: '/configuracion/inteligencia?s=asistente', txt: 'Abrir Asistente IA' }], relacionadas: ['conversaciones.contestar'] },
];
