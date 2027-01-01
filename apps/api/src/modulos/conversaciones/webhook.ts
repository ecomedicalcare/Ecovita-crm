import { createHmac, timingSafeEqual } from 'node:crypto';
import type { CanalChat, EstadoMensajeChat } from '@ecovita/shared';
import { leerAccion } from './formato';

/** eco-8b · Lo que manda Meta: revisar la firma y sacar los mensajes. Puro. */
export function firmaValida(crudo: string, firma: string | null, secretos: readonly string[]): boolean {
  const m = /^sha256=([a-f0-9]{64})$/i.exec(firma ?? '');
  if (!m) return false;
  const dada = Buffer.from(m[1]!, 'hex');
  return secretos.some((s) => s !== '' && timingSafeEqual(createHmac('sha256', s).update(crudo, 'utf8').digest(), dada));
}

export interface Entrante {
  canal: CanalChat; externo: string; contacto: string; meta: string | null; nombre: string; texto: string;
  /** Tocó un botón: la acción de esa opción. */
  boton: string | null;
  /** Nota de voz, foto, archivo…: no se descarga ni se entiende. */
  adjunto: boolean; en: Date;
}
export interface Aviso { externo: string; estado: EstadoMensajeChat; error: string | null }
export interface Eco { canal: CanalChat; contacto: string; externo: string; texto: string }
export interface Lote { entrantes: Entrante[]; avisos: Aviso[]; ecos: Eco[]; borrados: string[] }

type O = Record<string, unknown>;
const o = (x: unknown): O => (x && typeof x === 'object' && !Array.isArray(x) ? (x as O) : {});
const l = (x: unknown): O[] => (Array.isArray(x) ? x.map(o) : []);
const t = (x: unknown) => (typeof x === 'string' ? x : typeof x === 'number' ? String(x) : '');
const MAX = 4000;
const ADJUNTO: Record<string, string> = { audio: 'Nota de voz', voice: 'Nota de voz', image: 'Foto', video: 'Video', document: 'Documento', file: 'Documento', sticker: 'Sticker', location: 'Ubicación', contacts: 'Contacto', share: 'Publicación compartida', story_mention: 'Mención en una historia', ig_reel: 'Reel', reel: 'Reel' };
const fecha = (n: number) => (Number.isFinite(n) && n > 0 ? new Date(n) : new Date());
const ESTADO: Record<string, EstadoMensajeChat> = { sent: 'enviado', delivered: 'entregado', read: 'leido', failed: 'fallido' };

function whatsapp(cuerpo: O, numero: string, r: Lote) {
  for (const e of l(cuerpo.entry)) for (const c of l(e.changes)) {
    const v = o(c.value);
    if (c.field !== 'messages' || t(o(v.metadata).phone_number_id) !== numero) continue;
    for (const s of l(v.statuses)) {
      const estado = ESTADO[t(s.status)], er = l(s.errors)[0];
      if (estado) r.avisos.push({ externo: t(s.id), estado, error: er ? (t(o(er.error_data).details) || t(er.title) || t(er.message)).slice(0, 300) : null });
    }
    for (const m of l(v.messages)) {
      const tipo = t(m.type), meta = t(m.from_user_id) || null, contacto = t(m.from) || meta || '';
      // Una reacción o un aviso del sistema no se contestan
      if (!contacto || !t(m.id) || ['reaction', 'system', 'ephemeral', 'unsupported'].includes(tipo)) continue;
      const p = l(v.contacts).find((x) => t(x.wa_id) === contacto || (meta && t(x.user_id) === meta)) ?? l(v.contacts)[0] ?? {};
      const i = o(m.interactive), toque = o(i.button_reply ?? i.list_reply), pie = t(o(m[tipo]).caption), dicho = t(o(m.text).body) || t(toque.title) || t(o(m.button).text);
      const adjunto = !dicho;
      r.entrantes.push({ canal: 'whatsapp', externo: t(m.id), contacto, meta, nombre: t(o(p.profile).name).slice(0, 120), boton: t(toque.id) || null, adjunto,
        texto: (adjunto ? `[${ADJUNTO[tipo] ?? 'Mensaje que no se puede leer aquí'}]${pie ? ` ${pie}` : ''}` : dicho).slice(0, MAX), en: fecha(Number(m.timestamp) * 1000) });
    }
  }
}

/** Instagram y Messenger mandan lo mismo. `pagina`: en Messenger solo entra lo de la página conectada. */
function directo(canal: 'instagram' | 'messenger', cuerpo: O, r: Lote, pagina = '') {
  for (const e of l(cuerpo.entry)) for (const x of l(e.messaging)) {
    if (pagina && t(e.id) !== pagina) continue;
    for (const mid of Array.isArray(o(x.delivery).mids) ? (o(x.delivery).mids as unknown[]) : []) if (t(mid)) r.avisos.push({ externo: t(mid), estado: 'entregado', error: null });
    // «Empezar» abre la conversación como un saludo; otro botón de la página (menú, preguntas) vale como si lo hubiera escrito
    const p = o(x.postback);
    if (x.postback && t(o(x.sender).id)) {
      const quien = t(o(x.sender).id), titulo = t(p.title) || 'Empezar', accion = t(p.payload);
      const boton = leerAccion(accion) ? accion : /^(empezar|comenzar|get started)$/i.test(titulo.trim()) ? 't:Hola' : null;
      r.entrantes.push({ canal, externo: t(p.mid) || `${quien}:${t(x.timestamp)}`, contacto: quien, meta: null, nombre: '', boton, adjunto: false, texto: titulo.slice(0, MAX), en: fecha(Number(x.timestamp)) });
      continue;
    }
    const m = o(x.message), externo = t(m.mid), de = t(o(x.sender).id), dicho = t(m.text), ad = l(m.attachments)[0];
    if (!externo || !de) continue;
    if (m.is_deleted) { r.borrados.push(externo); continue; }
    // Lo que sale de la cuenta también llega: si no lo mandó Ecognia, lo escribió alguien desde Instagram o desde la página
    if (m.is_echo) { r.ecos.push({ canal, contacto: t(o(x.recipient).id), externo, texto: (dicho || '[Adjunto]').slice(0, MAX) }); continue; }
    if (!dicho && !ad && !m.is_unsupported) continue;
    r.entrantes.push({ canal, externo, contacto: de, meta: null, nombre: '', boton: t(o(m.quick_reply).payload) || null, adjunto: !dicho,
      texto: (dicho || `[${ADJUNTO[t(ad?.type)] ?? 'Mensaje que no se puede leer aquí'}]`).slice(0, MAX), en: fecha(Number(x.timestamp)) });
  }
}

export function leerLote(cuerpo: unknown, encendidos: { whatsapp: string | null; instagram: boolean; messenger: string | null }): Lote {
  const c = o(cuerpo), r: Lote = { entrantes: [], avisos: [], ecos: [], borrados: [] };
  if (c.object === 'whatsapp_business_account' && encendidos.whatsapp) whatsapp(c, encendidos.whatsapp, r);
  if (c.object === 'instagram' && encendidos.instagram) directo('instagram', c, r);
  if (c.object === 'page' && encendidos.messenger) directo('messenger', c, r, encendidos.messenger);
  return r;
}
