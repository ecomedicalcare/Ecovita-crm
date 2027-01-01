import { PREFERENCIAS_IA, camposDeIa, type EstadoPedidoIa, type HistorialIaPacs, type MensajeIaPacs, type ParteIaPacs, type RespChatIaPacs } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import { HttpError, resumenError } from '@/lib/http';
import { avisarError } from '@/lib/alerta';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id, log, puede, s, type Entrada, type Quien } from '../comun';
import { htmlSeguro } from '../informe/html';
import { borrador, preparar, uso } from './asistente';
import { citar, contextoIa } from './biblioteca';
import { preguntarPacs, preguntarPacsVivo } from './llamar';
import { MAX_MEMORIA, listaMemoria } from './memoria';
import { PROMPT_CHAT, aHtml, ficha } from './prompts';
import type { Oyente } from './vivo';

/**
 * Chat con IA sobre un estudio (plan de mejoras de la IA, ronda 2): varias conversaciones por estudio, la respuesta por partes que
 * se puede parar, repetir o pedir con la pregunta editada (`desde`: el mensaje que se cambia; lo que seguía va a la papelera solo
 * cuando la respuesta nueva ya llegó), y cada respuesta marcada como útil o no útil.
 */
const permiso = (q: Quien) => exigir(puede(q, 'puede_informar_pacs'), 'No tienes permiso para usar el asistente de IA.');
const pedidoDe = (i: Entrada) => s(i.pedido).slice(0, 64);
type Fila = { id: number; rol: string; contenido: string };

async function conversacionDe(estudio: number, c: number) {
  if (!(await uno(`SELECT 1 AS x FROM pacs.ia_conversaciones WHERE id = :c AND estudio_id = :e AND deleted_at IS NULL`, { c, e: estudio }))) throw err('Esa conversación ya no existe. Empieza una nueva.', 404, 'no_existe');
}

export async function chat(q: Quien, i: Entrada, p: Peticion, oye?: Oyente): Promise<RespChatIaPacs> {
  const msg = s(i.mensaje).trim();
  if (!msg) throw err('Escribe un mensaje.');
  if (msg.length > 4000) throw err('Mensaje demasiado largo (máximo 4000 caracteres).');
  const { c, e, quien } = await preparar(q, i.estudio_id);
  const conv = id(i.conversacion) || null, desde = conv ? id(i.desde) || null : null;
  if (conv) await conversacionDe(e.id, conv);
  const todos = conv ? await sel<Fila>(`SELECT id, rol, contenido FROM pacs.ia_mensajes WHERE conversacion_id = :c AND deleted_at IS NULL ORDER BY id`, { c: conv }) : [];
  if (desde && !todos.some((m) => m.id === desde && m.rol === 'user')) throw err('Esa pregunta ya no está en la conversación. Vuelve a abrirla.', 404, 'no_existe');
  // La conversación es del estudio: si otra persona escribió después, no se borra lo que esta no ha visto
  const visto = id(i.hasta);
  if (desde && visto && todos.some((m) => m.id > visto)) throw err('Otra persona escribió en esta conversación. Vuelve a abrirla para ver lo nuevo.', 409, 'hay_nuevos');
  const hist = desde ? todos.filter((m) => m.id < desde) : todos;
  const turnos = [...hist.slice(-40).map((h) => ({ rol: h.rol === 'assistant' ? 'assistant' as const : 'user' as const, texto: h.contenido })), { rol: 'user' as const, texto: msg }];
  while (turnos.length && turnos[0]?.rol !== 'user') turnos.shift();
  const ctx = await contextoIa(q, e, borrador(i), msg);
  // Las instrucciones van solas y fijas (la caché del proveedor las cobra menos); el caso, con el último mensaje
  turnos.at(-1)!.texto = `${ctx.texto}Esta es la ficha del estudio sobre el que están conversando:\n${ficha(e, borrador(i))}\n\nEl médico dice:\n${msg}`;
  const pedido = { system: PROMPT_CHAT, turnos, web: true };
  const r = oye ? await preguntarPacsVivo(q, c, quien, pedido, oye) : await preguntarPacs(q, c, quien, pedido);
  const resp = citar(camposDeIa(htmlSeguro(aHtml(r.texto)), 'ia-chat-'), ctx.fuentes);
  // Pararla también gastó: cuenta en el tope del día
  if (r.tokens) await log(q, 'pacs_ia_chat', `Chat IA [${r.c.proveedor} · ${r.c.modelo}] estudio #${e.id} — ${r.tokens} tokens${r.parada ? ' (parada)' : ''}`, p, e.id);
  if (!resp) return { conversacion: conv, pregunta: 0, respuesta: null, uso: await uso(q.uid), proveedor: r.c.proveedor };
  const falta = !!r.parada || !!r.cortada, hasta = todos.at(-1)?.id ?? 0;
  const g = await tx(async (t) => {
    // Si otra persona la borró mientras se respondía, lo ya pagado queda en una conversación nueva
    const sigue = conv && (await uno<{ id: number }>(`SELECT id FROM pacs.ia_conversaciones WHERE id = :c AND deleted_at IS NULL FOR UPDATE`, { c: conv }, t))?.id;
    const cid = sigue || Number((await uno<{ id: number }>(`INSERT INTO pacs.ia_conversaciones (estudio_id, creado_por) VALUES (:e, :u) RETURNING id`, { e: e.id, u: q.uid }, t))!.id);
    if (sigue && desde) await ej(`UPDATE pacs.ia_mensajes SET deleted_at = now(), deleted_by = :u, motivo_borrado = 'Pregunta editada o repetida' WHERE conversacion_id = :c AND id BETWEEN :d AND :h AND deleted_at IS NULL`, { c: cid, d: desde, h: hasta, u: q.uid }, t);
    const meter = (rol: string, m: string, parada: boolean) => uno<{ id: number; creado: string }>(`INSERT INTO pacs.ia_mensajes (estudio_id, conversacion_id, rol, contenido, proveedor, tokens, parada, pedido, creado_en)
      VALUES (:e, :c, :rol, :m, :pv, :t, :pa, :pe, now()) RETURNING id, to_char(creado_en, 'YYYY-MM-DD HH24:MI:SS') AS creado`, { e: e.id, c: cid, rol, m, pv: r.c.proveedor, t: r.tokens, pa: parada, pe: rol === 'user' ? pedidoDe(i) || null : null }, t);
    const a = (await meter('user', msg, false))!, b = (await meter('assistant', resp, falta))!;
    return { cid, pregunta: Number(a.id), respuesta: { id: Number(b.id), rol: 'assistant' as const, contenido: resp, creado: b.creado, parada: falta, util: null } };
  });
  return { conversacion: g.cid, pregunta: g.pregunta, respuesta: g.respuesta, uso: await uso(q.uid), proveedor: r.c.proveedor };
}

/** Las respuestas en camino de este proceso, para pararlas. La clave lleva a la persona: nadie para la de otra. */
const enCamino = new Map<string, AbortController>();
const clave = (q: Quien, i: Entrada) => `${q.uid}:${pedidoDe(i)}`;
export function parar(q: Quien, i: Entrada) {
  permiso(q);
  const c = enCamino.get(clave(q, i));
  c?.abort();
  return { ok: !!c };
}

/** Tras perder la conexión: si aquella pregunta sigue en camino, ya quedó guardada o nunca llegó. Así no se cobra dos veces. */
export async function estadoPedido(q: Quien, i: Entrada): Promise<EstadoPedidoIa> {
  permiso(q);
  if (enCamino.has(clave(q, i))) return { estado: 'camino', conversacion: null };
  const f = await uno<{ c: number }>(`SELECT conversacion_id AS c FROM pacs.ia_mensajes WHERE estudio_id = :e AND pedido = :p AND deleted_at IS NULL`, { e: id(i.estudio_id), p: pedidoDe(i) });
  return f ? { estado: 'lista', conversacion: Number(f.c) } : { estado: 'no', conversacion: null };
}

/**
 * La respuesta en líneas JSON. Si la persona cierra la página, sigue hasta el final y queda guardada: ya se está cobrando y la
 * encuentra al volver. Solo la para `ia_parar`. `no-transform`: que nada la junte para comprimirla.
 */
export function chatVivo(q: Quien, i: Entrada, p: Peticion): Response {
  const k = clave(q, i), c = new AbortController(), enc = new TextEncoder();
  enCamino.set(k, c);
  let abierta = true;
  const cuerpo = new ReadableStream<Uint8Array>({
    async start(out) {
      const decir = (x: ParteIaPacs) => { if (abierta) try { out.enqueue(enc.encode(`${JSON.stringify(x)}\n`)); } catch { abierta = false; } };
      try { decir({ t: 'fin', r: await chat(q, i, p, { texto: (v) => decir({ t: 'texto', v }), busca: () => decir({ t: 'busca' }), senal: c.signal }) }); }
      catch (e) {
        if (e instanceof HttpError) decir({ t: 'error', msg: e.message, codigo: e.codigo });
        else { console.error('[pacs] chat de IA', resumenError(e)); avisarError('POST /api/pacs/ia_chat_vivo', resumenError(e)); decir({ t: 'error', msg: 'No se pudo responder. Inténtalo de nuevo.' }); }
      } finally {
        if (enCamino.get(k) === c) enCamino.delete(k);
        if (abierta) try { out.close(); } catch { /* ya se cerró */ }
      }
    },
    cancel() { abierta = false; },
  });
  return new Response(cuerpo, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store, private, no-transform', 'X-Accel-Buffering': 'no' } });
}

/** Historial, borrar y marcar: no llaman al proveedor, no gastan cuota ni dependen del interruptor. */
export async function historial(q: Quien, estudioId: unknown, conversacion?: unknown): Promise<HistorialIaPacs> {
  permiso(q);
  const e = id(estudioId);
  const cs = await sel<{ id: number; titulo: string; creado: string; mensajes: number }>(`SELECT c.id, left(coalesce((SELECT m.contenido FROM pacs.ia_mensajes m WHERE m.conversacion_id = c.id AND m.rol = 'user' AND m.deleted_at IS NULL ORDER BY m.id LIMIT 1), ''), 80) AS titulo,
      to_char(c.creado_en, 'YYYY-MM-DD HH24:MI:SS') AS creado, (SELECT count(*)::int FROM pacs.ia_mensajes m WHERE m.conversacion_id = c.id AND m.deleted_at IS NULL) AS mensajes
    FROM pacs.ia_conversaciones c WHERE c.estudio_id = :e AND c.deleted_at IS NULL ORDER BY c.id DESC LIMIT 50`, { e });
  const con = cs.filter((c) => c.mensajes > 0), elegida = con.find((c) => c.id === id(conversacion)) ?? con[0];
  const f = elegida ? await sel<Fila & { creado: string; parada: boolean; util: boolean | null }>(`SELECT id, rol, contenido, to_char(creado_en, 'YYYY-MM-DD HH24:MI:SS') AS creado, parada, util
    FROM pacs.ia_mensajes WHERE conversacion_id = :c AND deleted_at IS NULL ORDER BY id`, { c: elegida.id }) : [];
  return { conversaciones: con, conversacion: elegida?.id ?? null,
    mensajes: f.map((m): MensajeIaPacs => ({ id: m.id, rol: m.rol === 'assistant' ? 'assistant' : 'user', contenido: m.rol === 'assistant' ? htmlSeguro(m.contenido) : m.contenido, creado: m.creado, parada: m.parada, util: m.util })) };
}

export async function limpiar(q: Quien, i: Entrada, p: Peticion) {
  permiso(q);
  const e = id(i.estudio_id), c = id(i.conversacion);
  await conversacionDe(e, c);
  await tx(async (t) => {
    // Primero la conversación: espera a una respuesta que se esté guardando
    for (const [tabla, cual] of [['ia_conversaciones', 'id'], ['ia_mensajes', 'conversacion_id']] as const)
      await ej(`UPDATE pacs.${tabla} SET deleted_at = now(), deleted_by = :u, motivo_borrado = 'Conversación borrada' WHERE ${cual} = :c AND deleted_at IS NULL`, { c, u: q.uid }, t);
  });
  await log(q, 'pacs_ia_limpiar', `Conversación de IA borrada (estudio #${e})`, p, e);
  return { ok: true, msg: 'Conversación borrada.' };
}

/** Útil o no útil; con `preferencia`, además se recuerda para las próximas (y se olvida la contraria). */
export async function valorar(q: Quien, i: Entrada, p: Peticion) {
  permiso(q);
  const util = i.util === true ? true : i.util === false ? false : null, pref = PREFERENCIAS_IA.find((x) => x.k === i.preferencia);
  const n = await ej(`UPDATE pacs.ia_mensajes SET util = :util::boolean, valorado_por = :u WHERE id = :id AND rol = 'assistant' AND deleted_at IS NULL`, { id: id(i.id), util, u: q.uid });
  if (!n) throw err('Esa respuesta ya no existe.', 404, 'no_existe');
  if (!pref) return { ok: true };
  const grupo = PREFERENCIAS_IA.filter((x) => x.grupo === pref.grupo && x.k !== pref.k).map((x) => x.texto), { mias } = await listaMemoria(q);
  const sobran = mias.filter((m) => grupo.includes(m.texto));
  if (!mias.some((m) => m.texto === pref.texto) && mias.length - sobran.length >= MAX_MEMORIA) throw err(`Ya hay ${MAX_MEMORIA} recuerdos tuyos: borra alguno en «Lo que recuerdo» para agregar otro.`);
  await tx(async (t) => {
    for (const m of sobran) await ej(`UPDATE pacs.ia_memoria SET deleted_at = now(), deleted_by = :u WHERE id = :id`, { id: m.id, u: q.uid }, t);
    if (!mias.some((m) => m.texto === pref.texto)) await ej(`INSERT INTO pacs.ia_memoria (usuario_id, tipo, texto, origen, creado_por) VALUES (:u, :tipo, :t, 'aprendido', :u)`, { u: q.uid, tipo: pref.tipo, t: pref.texto }, t);
  });
  await log(q, 'pacs_ia_memoria', 'Memoria IA propia: aprendida de una respuesta', p);
  return { ok: true };
}
