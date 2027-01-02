import { asignarChatSchema, contestarChatSchema, etiquetarChatSchema, idDe, llenarPlantilla, notaChatSchema, plantillaChatSchema, type DetalleConversacion } from '@ecovita/shared';
import type { ZodType } from 'zod';
import { env } from '@/lib/env';
import { HttpError } from '@/lib/http';
import { ej, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import type { Quien } from '../agenda/comun';
import { olvidarContadores } from '../marco/contadores';
import { registrarLog } from '../perfil/registro';
import { tareaRecepcion } from '../recepcion/mensaje';
import { permitir } from '@/lib/limites';
import { cuentaDe, enviadosMes, topeMes } from './ajustes';
import { abrir, personasChat } from './bandeja';
import { SIN_CITA, cargar, mandar, soltar } from './datos';
import type { Saliente } from './formato';
import { NO_ESTA } from './hilo';
import { ajustesBandeja } from './panel';
import { leerPlantillas } from './plantillas';
import { anunciar } from './vivo';

/** Conversaciones: lo que hace el personal. Cada acción queda en la bitácora, sin lo que se escribió. */
const leer = <T>(z: ZodType<T>, cuerpo: unknown): T => {
  const v = z.safeParse(cuerpo);
  if (!v.success) throw new HttpError(422, v.error.issues[0]!.message, String(v.error.issues[0]!.path[0] ?? 'datos'));
  return v.data;
};
const anotar = (q: Quien, accion: string, id: number, que: string, p: Peticion) => registrarLog(q.uid, accion, 'conversaciones', `Conversación #${id}: ${que}`, p, { referencia: id });
/** El cambio se ve en todas las pantallas y en la campana. */
const listo = (mensaje: string) => { olvidarContadores(); anunciar(); return { ok: true as const, mensaje }; };

const ultimoVisto = (d: DetalleConversacion) => d.mensajes.filter((m) => m.autor === 'paciente' && m.canal === d.canal).at(-1)?.id ?? 0;
async function mandarPersona(q: Quien, d: DetalleConversacion, m: Saliente, p: Peticion, que: string, visto = 0) {
  const c = await cargar(d.id), cuenta = c && (await cuentaDe(c.canal));
  if (!c) throw NO_ESTA();
  if (!cuenta) throw new HttpError(409, 'Este canal está apagado. Se enciende en Comunicación › Canales.', 'apagado');
  // Primero se calla la recepcionista: si el paciente escribe mientras sale el mensaje, no contestan las dos
  await ej(`UPDATE sistema.conversaciones SET estado = 'persona', persona_en = now(), ${SIN_CITA}, atiende_id = coalesce(atiende_id, :u) WHERE id = :id`, { id: d.id, u: q.uid });
  const r = await mandar(cuenta, c, m, 'persona', q.uid, d.espera ? Math.max(0, Math.round((Date.now() - new Date(d.espera).getTime()) / 1000)) : null);
  await anotar(q, 'enviar', d.id, r.ok ? que : 'el mensaje no salió', p);
  if (!r.ok) { anunciar(); throw new HttpError(502, r.error, 'envio'); }
  await soltar(d.id, visto || ultimoVisto(d));
  return listo('Enviado.');
}

export async function contestarPersona(q: Quien, cuerpo: unknown, p: Peticion) {
  const { id, texto, visto } = leer(contestarChatSchema, cuerpo), d = await abrir(q, id);
  if (!d.hasta) throw new HttpError(409, 'Pasaron más de 24 horas desde su último mensaje. Meta ya no deja escribirle por aquí.', 'ventana');
  return mandarPersona(q, d, { texto, opciones: [] }, p, 'mensaje enviado', visto);
}

/** Pasadas las 24 horas: una plantilla aprobada por Meta. El texto sale de la plantilla de Meta, no de lo que manda la pantalla. */
export async function mandarPlantilla(q: Quien, cuerpo: unknown, p: Peticion) {
  const v = leer(plantillaChatSchema, cuerpo), d = await abrir(q, v.id);
  if (d.canal !== 'whatsapp') throw new HttpError(409, 'Las plantillas solo existen en WhatsApp.', 'canal');
  const t = (await leerPlantillas()).plantillas.find((x) => x.nombre === v.nombre && x.idioma === v.idioma);
  if (!t) throw new HttpError(404, 'Esa plantilla ya no está aprobada en Meta.', 'nombre');
  if (t.campos.length !== v.campos.length) throw new HttpError(422, 'Llena todos los espacios.', 'campos');
  // Cada plantilla puede costar: el tope del mes también la frena, y nadie manda decenas seguidas
  if (Number(await enviadosMes()) >= (await topeMes())) throw new HttpError(409, 'Se llegó al tope de mensajes de WhatsApp de este mes. El superadministrador lo cambia en Comunicación › Canales.', 'tope');
  if (!(await permitir(`chat-plantilla:${q.uid}`, 30, 3600))) throw new HttpError(429, 'Llegaste al máximo de plantillas por hora. Inténtalo más tarde.', 'limite');
  return mandarPersona(q, d, { texto: llenarPlantilla(t, v.campos), opciones: [], plantilla: { nombre: t.nombre, idioma: t.idioma, valores: v.campos, nombres: t.nombrados ? t.campos : undefined } }, p, `plantilla «${t.nombre}» enviada`);
}

const CAMBIOS = {
  tomar: [`estado = 'persona', persona_en = now(), ${SIN_CITA}, atiende_id = :u`, 'La recepcionista ya no contesta aquí. Contesta tú.', 'la atiende una persona'],
  devolver: [`estado = 'auto', persona_en = NULL, atiende_id = NULL`, 'La recepcionista vuelve a contestar.', 'vuelve a la recepcionista'],
  atendida: [`ultimo_en = ultimo_en`, 'Marcada como atendida.', 'marcada como atendida'],
} as const;
export type Cambio = keyof typeof CAMBIOS;
export async function cambiar(q: Quien, que: Cambio, cuerpo: unknown, p: Peticion) {
  const id = idDe((cuerpo as { id?: unknown })?.id), [set, mensaje, log] = CAMBIOS[que];
  if (!(await ej(`UPDATE sistema.conversaciones SET ${set} WHERE id = :id`, { id, ...(que === 'tomar' && { u: q.uid }) }))) throw NO_ESTA();
  if (que !== 'tomar') await soltar(id, idDe((cuerpo as { visto?: unknown }).visto) || Number.MAX_SAFE_INTEGER);
  await anotar(q, 'editar', id, log, p);
  return listo(mensaje);
}

/** A quién le toca. No calla a la recepcionista. Si es otra persona, le llega como tarea de hoy. */
export async function asignar(q: Quien, cuerpo: unknown, p: Peticion) {
  const { id, usuario } = leer(asignarChatSchema, cuerpo), quien = usuario ? (await personasChat()).find((x) => x.id === usuario) : null;
  if (usuario && !quien) throw new HttpError(422, 'Esa persona no tiene el permiso «Atender conversaciones».', 'usuario');
  const c = await uno<{ nombre: string; antes: number | null }>(`UPDATE sistema.conversaciones c SET atiende_id = :u FROM (SELECT id, atiende_id FROM sistema.conversaciones WHERE id = :id FOR UPDATE) v
    WHERE c.id = v.id RETURNING c.nombre, v.atiende_id::int AS antes`, { id, u: usuario });
  if (!c) throw NO_ESTA();
  if (c.antes === usuario) return listo(quien ? `Ya la tiene ${quien.nombre}.` : 'No la tenía nadie.');
  if (quien && quien.id !== q.uid)
    await tareaRecepcion(quien.id, `Atender a ${c.nombre || 'un paciente'} en Comunicación`, `Te asignaron esta conversación.${env().APP_URL ? `\n\n${env().APP_URL.replace(/\/$/, '')}/comunicacion?ver=${id}` : ''}`, false);
  await anotar(q, 'editar', id, quien ? `asignada a ${quien.nombre}` : 'sin asignar', p);
  return listo(quien ? (quien.id === q.uid ? 'Ahora es tuya.' : `Asignada a ${quien.nombre}. Le llega como tarea.`) : 'Ya no la tiene nadie.');
}

export async function etiquetar(q: Quien, cuerpo: unknown, p: Peticion) {
  const { id, etiqueta: e, poner } = leer(etiquetarChatSchema, cuerpo);
  if (poner && !(await ajustesBandeja()).etiquetas.includes(e)) throw new HttpError(422, 'Esa etiqueta ya no está en la lista.', 'etiqueta');
  // De una en una: si dos personas etiquetan a la vez, no se pierde la de ninguna
  if (!(await ej(`UPDATE sistema.conversaciones SET etiquetas = array_remove(etiquetas, :e::text)${poner ? ' || ARRAY[:e::text]' : ''} WHERE id = :id`, { id, e }))) throw NO_ESTA();
  await anotar(q, 'editar', id, `etiqueta «${e}» ${poner ? 'puesta' : 'quitada'}`, p);
  return listo(poner ? 'Etiqueta puesta.' : 'Etiqueta quitada.');
}

export async function ponerNota(q: Quien, cuerpo: unknown, p: Peticion) {
  const { id, texto } = leer(notaChatSchema, cuerpo);
  if (!(await ej('INSERT INTO sistema.conversacion_notas (conversacion_id, usuario_id, texto) SELECT id, :u, :texto FROM sistema.conversaciones WHERE id = :id', { id, u: q.uid, texto }))) throw NO_ESTA();
  await anotar(q, 'crear', id, 'nota interna', p);
  return listo('Nota guardada. El paciente no la ve.');
}
/** Cada quien quita las suyas. */
export async function quitarNota(q: Quien, cuerpo: unknown, p: Peticion) {
  const n = idDe((cuerpo as { nota?: unknown })?.nota), f = await uno<{ id: number }>('UPDATE sistema.conversacion_notas SET deleted_at = now() WHERE id = :n AND usuario_id = :u AND deleted_at IS NULL RETURNING conversacion_id::int AS id', { n, u: q.uid });
  if (!f) throw new HttpError(404, 'Esa nota ya no está, o la escribió otra persona.', 'nota');
  await anotar(q, 'eliminar', f.id, 'nota interna quitada', p);
  return listo('Nota quitada.');
}
