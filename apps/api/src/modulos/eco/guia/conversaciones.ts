import type { Tema } from '../motor';

const con = { modulo: 'conversaciones', permiso: 'puede_atender_conversaciones' } as const;
const CON = { tipo: 'ir', ruta: '/conversaciones', txt: 'Abrir Conversaciones' } as const;

/** eco-8b · Guía de Conversaciones: WhatsApp e Instagram. */
export const CONVERSACIONES: Tema[] = [
  { ...con, id: 'conversaciones.contestar', titulo: 'Contestar un WhatsApp o un Instagram',
    frases: ['contestar un whatsapp de un paciente', 'contestar los mensajes de instagram', 'leer los whatsapp de los pacientes', 'quien escribio por whatsapp', 'responderle a un paciente por whatsapp', 'mensajes de pacientes sin contestar'],
    texto: 'La recepcionista contesta primero. Los que piden a una persona salen en **Por contestar**.',
    pasos: ['En Conversaciones abre la del paciente.', 'Escribe tu respuesta y pulsa **Enviar**. La recepcionista se calla en esa conversación.', 'Cuando termines, pulsa **Devolver a la recepcionista** o **Marcar atendida**.'],
    acciones: [CON], relacionadas: ['conversaciones.ventana', 'conversaciones.conectar'] },
  { ...con, id: 'conversaciones.ventana', titulo: 'No me deja escribirle a un paciente',
    frases: ['no me deja escribirle a un paciente por whatsapp', 'pasaron 24 horas del whatsapp', 'por que no puedo contestar un mensaje de instagram'],
    texto: 'Meta solo deja contestar dentro de las 24 horas del último mensaje del paciente. Después hay que esperar a que vuelva a escribir, o llamarle.',
    acciones: [CON], relacionadas: ['conversaciones.contestar'] },
  { ...con, permiso: 'puede_gestionar_usuarios', soloSuper: true, id: 'conversaciones.conectar', titulo: 'Conectar WhatsApp o Instagram',
    frases: ['conectar whatsapp', 'conectar instagram', 'que la recepcionista conteste por whatsapp', 'que la recepcionista conteste por instagram', 'encender whatsapp', 'apagar la recepcionista de whatsapp'],
    texto: 'En Configuraciones, Asistente IA, pestaña **Recepcionista**, busca WhatsApp e Instagram y pulsa **Configurar**. Ahí están los pasos de Meta y dónde pegar cada clave.',
    acciones: [{ tipo: 'ir', ruta: '/configuracion/inteligencia?s=asistente', txt: 'Abrir Asistente IA' }], relacionadas: ['conversaciones.contestar'] },
];
