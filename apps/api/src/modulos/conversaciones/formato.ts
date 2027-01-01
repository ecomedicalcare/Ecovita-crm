import type { CanalChat, ConfigReserva, RespuestaRecepcion } from '@ecovita/shared';
import { decirDia, decirHora, dinero } from '../recepcion/frases';

/**
 * eco-8b · La respuesta de la recepcionista, dicha como la enseña cada canal: botones y listas en WhatsApp, respuestas rápidas en
 * Instagram y Messenger (allí, además, numeradas, porque en la computadora no se ven). Puro. El `id` de cada opción lleva la acción.
 */
export interface OpcionChat { id: string; titulo: string; detalle?: string; grupo?: string }
export interface Saliente { texto: string; opciones: OpcionChat[]; enlace?: { titulo: string; url: string };
  /** Ronda 3: plantilla aprobada por Meta, para pasadas las 24 horas. `nombres`: cuando sus espacios van con nombre. */
  plantilla?: { nombre: string; idioma: string; valores: string[]; nombres?: string[] } }
export type Accion = { que: 'texto'; texto: string } | { que: 'servicio'; id: number } | { que: 'turno'; item: number; fecha: string; hora: string } | { que: 'persona' }
  /** Ronda 5: un botón de la reserva, de «mi cita» o de la lista de espera. Lo que vale lo decide el estado guardado, no el botón. */
  | { que: 'cita'; id: string };

export const PERSONA: OpcionChat = { id: 'p', titulo: 'Hablar con alguien' };
export const ESPERAR: OpcionChat = { id: 'c:espera', titulo: 'Lista de espera' };
/** El botón de WhatsApp admite 20 letras: las preguntas largas llevan un nombre corto. */
const CORTO: Record<string, string> = { '¿Qué servicios tienen?': 'Servicios', '¿Cuál es su horario?': 'Horario', '¿Dónde están?': 'Dirección', '¿Qué preparación lleva?': 'Preparación' };
export const recortar = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`);

export function leerAccion(id: string): Accion | null {
  if (id === 'p') return { que: 'persona' };
  if (id.startsWith('t:')) return { que: 'texto', texto: id.slice(2) };
  if (/^c:[\w:-]{1,60}$/.test(id)) return { que: 'cita', id: id.slice(2) };
  const s = /^s:(\d{1,9})$/.exec(id), h = /^h:(\d{1,9}):(\d{4}-\d{2}-\d{2}):(\d{2}:\d{2})$/.exec(id);
  if (s) return { que: 'servicio', id: Number(s[1]) };
  return h ? { que: 'turno', item: Number(h[1]), fecha: h[2]!, hora: h[3]! } : null;
}

export function armar(r: RespuestaRecepcion, clinica: ConfigReserva['clinica']): Saliente {
  const lineas = [r.texto];
  if (r.linea) lineas.push(`${r.linea.nombre}: ${r.linea.numero}`);
  if (r.contacto && clinica.telefono) lineas.push(`Teléfono de la clínica: ${clinica.telefono}`);
  const servicios: OpcionChat[] = (r.servicios ?? []).map((s) => ({ id: `s:${s.id}`, titulo: s.nombre, detalle: s.precio > 0 ? dinero(s.precio) : undefined }));
  const dias = r.turnos ?? [], porDia = dias.length > 1 ? 3 : 6;
  const horas: OpcionChat[] = dias.flatMap((d) => d.horas.slice(0, porDia).map((h) => ({ id: `h:${r.contexto.item}:${d.fecha}:${h}`, titulo: decirHora(h), grupo: decirDia(d.fecha) })));
  const lista = [...servicios, ...horas], resto = r.opciones.map((t) => ({ id: `t:${t}`, titulo: CORTO[t] ?? t }));
  // WhatsApp admite 10 filas: primero lo que se pidió, después las preguntas
  const opciones = [...lista.slice(0, r.espera ? 8 : 9), ...(r.espera ? [ESPERAR] : []), ...(r.llamada ? [PERSONA] : []), ...resto].slice(0, lista.length ? 10 : r.urgente ? 0 : 3);
  return { texto: lineas.join('\n\n'), opciones };
}

/** Cuerpo de WhatsApp Cloud API: enlace, hasta 3 botones o lista. */
export function aWhatsapp(m: Saliente): Record<string, unknown> {
  const t = m.plantilla;
  if (t) return { type: 'template', template: { name: t.nombre, language: { code: t.idioma },
    ...(t.valores.length && { components: [{ type: 'body', parameters: t.valores.map((text, i) => ({ type: 'text', ...(t.nombres && { parameter_name: t.nombres[i] }), text })) }] }) } };
  const inter = (max: number, i: Record<string, unknown>) => ({ type: 'interactive', interactive: { body: { text: recortar(m.texto, max) }, ...i } });
  if (m.enlace) return inter(1024, { type: 'cta_url', action: { name: 'cta_url', parameters: { display_text: recortar(m.enlace.titulo, 20), url: m.enlace.url } } });
  if (!m.opciones.length) return { type: 'text', text: { body: recortar(m.texto, 4096), preview_url: false } };
  if (m.opciones.length <= 3 && m.texto.length <= 1024 && m.opciones.every((o) => o.titulo.length <= 20 && !o.detalle && !o.grupo))
    return inter(1024, { type: 'button', action: { buttons: m.opciones.map((o) => ({ type: 'reply', reply: { id: recortar(o.id, 200), title: o.titulo } })) } });
  const grupos = [...new Set(m.opciones.map((o) => o.grupo ?? ''))];
  const fila = (o: OpcionChat) => {
    const largo = o.titulo.length > 24, detalle = [largo ? o.titulo : '', o.detalle ?? ''].filter(Boolean).join(' · ');
    return { id: recortar(o.id, 200), title: recortar(o.titulo, 24), ...(detalle && { description: recortar(detalle, 72) }) };
  };
  // Con varias secciones, WhatsApp exige título en todas
  return inter(4096, { type: 'list', action: { button: 'Ver opciones', sections: grupos.map((g) => ({ ...(grupos.length > 1 && { title: recortar(g || 'Otras opciones', 24) }), rows: m.opciones.filter((o) => (o.grupo ?? '') === g).map(fila) })) } });
}

const bytes = (s: string) => Buffer.byteLength(s, 'utf8');
/** Corta por bytes sin partir una letra: Instagram admite 1000. */
export function recortarBytes(s: string, max: number): string {
  if (bytes(s) <= max) return s;
  let r = [...s];
  while (bytes(r.join('')) > max - 3) r = r.slice(0, -Math.max(1, Math.ceil((bytes(r.join('')) - max + 3) / 4)));
  return `${r.join('').trimEnd()}…`;
}
/** Cómo se lee una opción en la lista numerada de Instagram y Messenger (Messenger admite más letras; sirve el mismo corte). */
const renglon = (o: OpcionChat, n: number) => `${n}. ${o.grupo ? `${o.grupo}, ` : ''}${o.titulo}${o.detalle ? ` (${o.detalle})` : ''}`;
export function textoInstagram(m: Saliente): string {
  if (m.enlace) return `${recortarBytes(m.texto, 990 - bytes(m.enlace.url))}\n\n${m.enlace.url}`;
  if (!m.opciones.length) return recortarBytes(m.texto, 1000);
  const lista = `${m.opciones.map((o, i) => renglon(o, i + 1)).join('\n')}\n\nToque una opción o escriba su número.`;
  return `${recortarBytes(m.texto, Math.max(200, 990 - bytes(lista)))}\n\n${recortarBytes(lista, 780)}`;
}
export function aInstagram(m: Saliente): Record<string, unknown> {
  const rapida = (o: OpcionChat, i: number) => ({ content_type: 'text', title: recortar(`${i + 1}. ${o.grupo ? `${o.grupo.split(' ')[0]!.slice(0, 3)} ` : ''}${o.titulo}`, 20), payload: o.id });
  return { text: textoInstagram(m), ...(!m.enlace && m.opciones.length && { quick_replies: m.opciones.map(rapida) }) };
}

/** El enlace «Mi cita» deja cambiarla sin entrar: es del paciente. Ni la bandeja ni la IA lo ven. */
export const sinEnlaceCita = (t: string) => t.replace(/\S*\/mi-cita\?c=\S*/g, '[enlace de la cita]');
/** Lo que queda escrito en la bandeja de la clínica. */
export const textoGuardado = (m: Saliente, canal: CanalChat) =>
  canal !== 'whatsapp' ? textoInstagram(m) : `${m.texto}${m.enlace ? `\n\n${m.enlace.url}` : m.opciones.length ? `\n\n${m.opciones.map((o) => `• ${o.grupo ? `${o.grupo}, ` : ''}${o.titulo}`).join('\n')}` : ''}`;
