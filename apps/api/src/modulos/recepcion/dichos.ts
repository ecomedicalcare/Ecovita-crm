import type { HorarioReserva } from '@ecovita/shared';
import { decirDia, decirHora, dinero, listar, textoHorario } from './frases';

/**
 * Reserva en inglés (Carlos, 30-dic-2026): lo que dice la recepcionista, en español (`ES`, lo de siempre) y en inglés
 * (`EN`, si el paciente eligió English en /reservar). Las mismas claves en los dos; responder.ts no lleva textos.
 */
type Turno = '' | 'manana' | 'tarde';
const DIAS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MESES_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const diaEn = (f: string) => `${DIAS_EN[new Date(`${f}T00:00:00Z`).getUTCDay()]}, ${MESES_EN[Number(f.slice(5, 7)) - 1]} ${Number(f.slice(8, 10))}`;
const horaEn = (h: string) => { const n = Number(h.slice(0, 2)); return `${n % 12 || 12}:${h.slice(3, 5)} ${n < 12 ? 'AM' : 'PM'}`; };
const listarEn = (l: readonly string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
function horarioEn(h: readonly HorarioReserva[]): string {
  if (!h.length) return 'The clinic will confirm its opening hours by phone.';
  const orden = [...h].sort((a, b) => ((a.dia + 6) % 7) - ((b.dia + 6) % 7));
  return `We are open ${orden.map((x) => `${DIAS_EN[x.dia]} ${horaEn(x.abre)} to ${horaEn(x.cierra)}`).join('; ')}. Hours may change on holidays.`;
}

export const ES = {
  inicio: ['Quiero una cita', '¿Qué servicios tienen?', '¿Cuál es su horario?', '¿Dónde están?'],
  otro: 'Otro servicio', verHoras: 'Ver horas libres', quieroCita: 'Quiero una cita', queServicios: '¿Qué servicios tienen?',
  cualHorario: '¿Cuál es su horario?', quePrep: '¿Qué preparación lleva?',
  escriba: 'Escriba su pregunta.', apagada: 'La recepcionista en línea está apagada. Llame a la clínica.',
  saludo: (n: string) => `¡Hola! Le ayudo a reservar su cita${n ? ` en ${n}` : ''} y a resolver sus dudas. ¿Qué necesita?`,
  gracias: 'Con gusto. Si necesita algo más, aquí estoy.',
  persona: 'Soy una asistente automática. Si prefiere hablar con una persona, puede comunicarse con la clínica.',
  miCita: 'Para cambiar o cancelar una cita, use el botón «Cambiar o cancelar» del correo de confirmación que recibió. Si no lo tiene, la clínica lo hace por usted. Por seguridad, aquí no puedo ver las citas de nadie.',
  resultados: 'Por seguridad, aquí no puedo ver resultados ni datos de pacientes. La clínica se los entrega.',
  clinico: 'No puedo decirle qué tiene ni qué tomar: eso lo valora un médico. Si se siente mal ahora mismo, vaya a la emergencia más cercana o llame al 911. Si puede esperar, le ayudo a sacar una cita.',
  ubicacion: (d: string) => `Estamos en ${d}.`, sinDireccion: 'La clínica le da la dirección por teléfono.',
  contacto: (hay: boolean): string => (hay ? 'Puede comunicarse con la clínica por aquí:' : 'La clínica no ha publicado su teléfono en esta página.'),
  medico: 'En línea se reserva el servicio, el día y la hora. Si quiere que le atienda un médico en particular, la clínica se lo coordina.',
  encontre: 'Encontré este. ¿Es el que necesita? Si no, escriba su nombre completo o llame a la clínica.',
  busque: ' Toque uno o escriba su nombre.',
  variosPrecio: 'Tengo varios que se parecen. ¿Cuál necesita?', cualPrecio: (b: string) => `¿De qué servicio quiere saber el precio?${b}`,
  precio: (n: string, p: number, d: number) => `${n}: ${p > 0 ? `${dinero(p)}${d ? `, y dura unos ${d} minutos` : ''}. Con seguro, lo que paga depende de su cobertura.` : 'el precio se lo confirma la clínica.'}`,
  variosPrep: 'La preparación depende del servicio. ¿Cuál se va a hacer?', cualPrep: (b: string) => `La preparación depende del servicio. ¿Cuál se va a hacer?${b}`,
  prep: (n: string, p: string) => `Preparación para ${n}: ${p}`,
  sinPrep: (n: string) => `La clínica no ha publicado una preparación para ${n}. Confírmelo por teléfono antes de venir.`,
  variosReservar: '¿Cuál de estos servicios necesita?',
  cualReservar: (b: string, f: string) => `Con gusto. ¿Qué servicio necesita?${b}${f ? ` Después le busco hora para el ${decirDia(f)}.` : ''}`,
  espera: 'Si no encuentra una hora que le sirva, puede dejar sus datos en la lista de espera: la clínica le avisa si se libera una.',
  otroServicio: 'Ese servicio no está entre los que se reservan en línea. La clínica le confirma si lo hace. Estos sí los puede reservar aquí:',
  noSe: 'Eso no lo sé contestar. Puedo ayudarle con las citas, los servicios, los precios y el horario, o puede hablar con la clínica.',
  catVacio: 'La clínica no ha publicado sus servicios en línea. Llámela para reservar.',
  catTodos: 'Estos son los servicios que puede reservar en línea:',
  catMuchos: (n: number, g: string[]) => `Tenemos ${n} servicios en línea${g.length > 1 ? `, entre ellos ${listar(g.slice(0, 5))}` : ''}. Estos son algunos; si busca otro, escriba su nombre.`,
  notaSeguro: 'La cobertura de cada estudio se la confirma la clínica.',
  seguroSi: (n: string, nota: string) => `Sí, trabajamos con ${n}. ${nota}`,
  seguroSinArs: 'La clínica le confirma por teléfono con qué seguros trabaja.',
  seguroLista: (n: string[], nota: string) => `Trabajamos con ${n.length > 12 ? `${n.slice(0, 12).join(', ')} y ${n.length - 12} más` : listar(n)}. Si no ve la suya, pregunte a la clínica. ${nota}`,
  horario: (h: readonly HorarioReserva[]) => textoHorario(h),
  noAtendemos: (f: string, g: string) => `El ${decirDia(f)} no atendemos. ${g}`,
  atendemos: (f: string, a: string, c: string) => `El ${decirDia(f)} atendemos de ${decirHora(a)} a ${decirHora(c)}`,
  porTelefono: (n: string) => `Las citas de ${n} se reservan por teléfono o WhatsApp por ahora.`,
  parte: (t: Turno): string => (t === 'manana' ? ' en la mañana' : t === 'tarde' ? ' en la tarde' : ''),
  yaPaso: 'Ese día ya pasó. ', hasta: (f: string) => `En línea se reserva hasta el ${decirDia(f)}. `,
  libre: (f: string, h: string, n: string) => `Sí, el ${decirDia(f)} a las ${decirHora(h)} está libre para ${n}. Tóquela para reservarla.`,
  estas: (f: string, parte: string, n: string, h: string | null) => `${h ? `A las ${decirHora(h)} no hay turno, pero` : 'Para'} ${h ? '' : `${n}, `}el ${decirDia(f)}${parte} tengo estas horas:`,
  sinDia: (f: string, parte: string, n: string) => `El ${decirDia(f)}${parte} no quedan turnos para ${n}. `,
  sinSemanas: (antes: string, parte: string) => `${antes}No encontré turnos libres${parte} en las próximas semanas. La clínica puede buscarle un espacio.`,
  proximos: (antes: string, parte: string, n: string) => `${antes}${antes ? 'Los más cercanos son:' : `Estos son los próximos turnos${parte} para ${n}:`}`,
};
export type Dichos = typeof ES;

export const EN: Dichos = {
  inicio: ['I want an appointment', 'What services do you offer?', 'What are your hours?', 'Where are you?'],
  otro: 'Another service', verHoras: 'See free times', quieroCita: 'I want an appointment', queServicios: 'What services do you offer?',
  cualHorario: 'What are your hours?', quePrep: 'What preparation does it need?',
  escriba: 'Type your question.', apagada: 'The online receptionist is turned off. Please call the clinic.',
  saludo: (n) => `Hello! I can help you book your appointment${n ? ` at ${n}` : ''} and answer your questions. What do you need?`,
  gracias: 'You are welcome. If you need anything else, I am here.',
  persona: 'I am an automated assistant. If you prefer to talk to a person, you can contact the clinic.',
  miCita: 'To change or cancel an appointment, use the “Change or cancel” button in the confirmation email you received. If you do not have it, the clinic can do it for you. For security, I cannot see anyone’s appointments here.',
  resultados: 'For security, I cannot see results or patient data here. The clinic will give them to you.',
  clinico: 'I cannot tell you what you have or what to take: a doctor needs to assess that. If you feel unwell right now, go to the nearest emergency room or call 911. If it can wait, I can help you book an appointment.',
  ubicacion: (d) => `We are at ${d}.`, sinDireccion: 'The clinic can give you the address by phone.',
  contacto: (hay) => (hay ? 'You can contact the clinic here:' : 'The clinic has not published its phone number on this page.'),
  medico: 'Online you book the service, day and time. If you want a specific doctor, the clinic will arrange it.',
  encontre: 'I found this one. Is it the one you need? If not, type its full name or call the clinic.',
  busque: ' Tap one or type its name.',
  variosPrecio: 'I have several that look alike. Which one do you need?', cualPrecio: (b) => `Which service do you want the price of?${b}`,
  precio: (n, p, d) => `${n}: ${p > 0 ? `${dinero(p)}${d ? `, and it takes about ${d} minutes` : ''}. With insurance, what you pay depends on your coverage.` : 'the clinic will confirm the price.'}`,
  variosPrep: 'The preparation depends on the service. Which one are you having?', cualPrep: (b) => `The preparation depends on the service. Which one are you having?${b}`,
  prep: (n, p) => `Preparation for ${n}: ${p}`,
  sinPrep: (n) => `The clinic has not published a preparation for ${n}. Please confirm by phone before coming.`,
  variosReservar: 'Which of these services do you need?',
  cualReservar: (b, f) => `Sure. Which service do you need?${b}${f ? ` Then I will look for a time on ${diaEn(f)}.` : ''}`,
  espera: 'If no time works for you, you can leave your details on the waiting list and the clinic will let you know if one opens up.',
  otroServicio: 'That service is not among the ones booked online. The clinic can tell you if they offer it. You can book these here:',
  noSe: 'I do not know how to answer that. I can help with appointments, services, prices and opening hours, or you can talk to the clinic.',
  catVacio: 'The clinic has not published its services online. Please call to book.',
  catTodos: 'These are the services you can book online:',
  catMuchos: (n, g) => `We have ${n} services online${g.length > 1 ? `, including ${listarEn(g.slice(0, 5))}` : ''}. Here are some; if you are looking for another, type its name.`,
  notaSeguro: 'The clinic will confirm the coverage for each study.',
  seguroSi: (n, nota) => `Yes, we work with ${n}. ${nota}`,
  seguroSinArs: 'The clinic will confirm by phone which insurers it works with.',
  seguroLista: (n, nota) => `We work with ${n.length > 12 ? `${n.slice(0, 12).join(', ')} and ${n.length - 12} more` : listarEn(n)}. If you do not see yours, ask the clinic. ${nota}`,
  horario: horarioEn,
  noAtendemos: (f, g) => `We are closed on ${diaEn(f)}. ${g}`,
  atendemos: (f, a, c) => `On ${diaEn(f)} we are open from ${horaEn(a)} to ${horaEn(c)}`,
  porTelefono: (n) => `${n} appointments are booked by phone or WhatsApp for now.`,
  parte: (t) => (t === 'manana' ? ' in the morning' : t === 'tarde' ? ' in the afternoon' : ''),
  yaPaso: 'That day has passed. ', hasta: (f) => `Online booking goes up to ${diaEn(f)}. `,
  libre: (f, h, n) => `Yes, ${diaEn(f)} at ${horaEn(h)} is free for ${n}. Tap it to book it.`,
  estas: (f, parte, n, h) => `${h ? `There is no slot at ${horaEn(h)}, but` : 'For'} ${h ? '' : `${n}, `}on ${diaEn(f)}${parte} I have these times:`,
  sinDia: (f, parte, n) => `On ${diaEn(f)}${parte} there are no slots left for ${n}. `,
  sinSemanas: (antes, parte) => `${antes}I found no free slots${parte} in the coming weeks. The clinic can find you a spot.`,
  proximos: (antes, parte, n) => `${antes}${antes ? 'The closest ones are:' : `These are the next slots${parte} for ${n}:`}`,
};
