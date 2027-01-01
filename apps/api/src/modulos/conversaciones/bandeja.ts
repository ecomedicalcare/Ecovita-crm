import { CANALES_CHAT, idDe, HORAS_VENTANA, VISTAS_CHAT, tienePermiso, type DetalleConversacion, type FilaConversacion, type ListaConversaciones, type MensajeChat, type NotaChat, type VistaChat } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { num, sel, uno } from '@/lib/pg';
import type { Quien } from '../agenda/comun';
import { encendidos } from './ajustes';
import { telefonoDe } from './atender';
import { sinEnlaceCita } from './formato';
import { ajustesBandeja, iaBandeja } from './panel';

/** eco-8b · Conversaciones: lo que lee el personal con permiso. Ronda 3: de quién es cada una, cuánto espera, etiquetas y buscar en lo que se dijo. */
const POR_PAGINA = 25;
type Fila = Omit<FilaConversacion, 'telefono'> & { contacto: string };
const QUIEN = `coalesce(nullif(u.nombre, ''), u.usuario)`;
const campos = (extra = '') => `SELECT c.id::int, c.canal, c.contacto, c.nombre, c.estado, c.pendiente, c.urgente, c.espera_desde AS espera, c.etiquetas, c.atiende_id::int AS atiende_id, ${QUIEN} AS atiende,
  coalesce(m.texto, '') AS ultimo, coalesce(m.autor, 'paciente') AS ultimo_autor, c.ultimo_en AS en${extra}
  FROM sistema.conversaciones c LEFT JOIN seguridad.usuarios u ON u.id = c.atiende_id
  LEFT JOIN LATERAL (SELECT texto, autor FROM sistema.conversacion_mensajes WHERE conversacion_id = c.id ORDER BY id DESC LIMIT 1) m ON true`;
const corto = (t: string, n = 140) => sinEnlaceCita(t).replace(/\s+/g, ' ').slice(0, n);
const fila = ({ contacto, ...f }: Fila, resumida = true): FilaConversacion => ({ ...f, telefono: f.canal === 'whatsapp' ? telefonoDe(contacto) : null, ...(resumida && { ultimo: corto(f.ultimo) }) });

const DONDE: Record<VistaChat, string> = { pendientes: 'c.pendiente', mias: 'c.atiende_id = :uid', sin_asignar: `c.atiende_id IS NULL AND (c.pendiente OR c.estado = 'persona')`, todas: 'true' };
/** El pedazo del mensaje donde está lo que se buscó, con algo de antes y de después. */
export function pedazo(texto: string, q: string, largo = 120): string {
  const t = sinEnlaceCita(texto).replace(/\s+/g, ' ').trim(), plano = (x: string) => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  // Letra por letra: así las posiciones del texto sin tildes son las del original
  const i = [...t].map((c) => plano(c)[0] ?? ' ').join('').indexOf(plano(q)), l = [...t], desde = Math.max(0, i - 40);
  return `${desde ? '…' : ''}${l.slice(desde, desde + largo).join('').trim()}${desde + largo < l.length ? '…' : ''}`;
}

/** Quién puede llevar una conversación. */
export const personasChat = async () => (await sel<{ id: number; nombre: string; rol: string; permisos: string[] }>(`SELECT u.id::int, ${QUIEN} AS nombre, u.rol,
    ARRAY(SELECT p.permiso FROM seguridad.usuario_permisos p WHERE p.usuario_id = u.id) AS permisos FROM seguridad.usuarios u WHERE u.activo AND u.deleted_at IS NULL ORDER BY 2`))
  .filter((u) => tienePermiso(u.permisos ?? [], u.rol, 'puede_atender_conversaciones')).map(({ id, nombre }) => ({ id, nombre }));

export async function listar(quien: Quien, s: URLSearchParams): Promise<ListaConversaciones> {
  const q = (s.get('q') ?? '').trim().slice(0, 80), digitos = q.replace(/\D/g, ''), pagina = Math.min(idDe(s.get('pagina')) || 1, 100_000), uid = quien.uid;
  const canal = CANALES_CHAT.some((x) => x === s.get('canal')) ? s.get('canal') : '', etiqueta = (s.get('etiqueta') ?? '').trim().slice(0, 30);
  const ver = VISTAS_CHAT.find((v) => v === s.get('ver')) ?? 'todas', dicho = q.length > 2, tel = digitos.length > 2;
  const esta = `sistema.sin_tildes(z.texto) LIKE '%' || sistema.sin_tildes(:q) || '%'`;
  const busca = [`sistema.sin_tildes(c.nombre) LIKE '%' || sistema.sin_tildes(:q) || '%'`, ...(tel ? [`(c.canal = 'whatsapp' AND c.contacto LIKE '%' || :digitos || '%')`] : []),
    ...(dicho ? [`EXISTS (SELECT 1 FROM sistema.conversacion_mensajes z WHERE z.conversacion_id = c.id AND ${esta})`] : [])];
  const donde = `WHERE ${DONDE[ver]}${canal ? ` AND c.canal = '${canal}'` : ''}${etiqueta ? ' AND c.etiquetas @> ARRAY[:etiqueta]::text[]' : ''}${q ? ` AND (${busca.join(' OR ')})` : ''}`;
  const p = { ...(ver === 'mias' && { uid }), ...(etiqueta && { etiqueta }), ...(q && { q: q.replace(/[\\%_]/g, '\\$&') }), ...(q && tel && { digitos }) };
  const hallado = q && dicho ? `, (SELECT z.texto FROM sistema.conversacion_mensajes z WHERE z.conversacion_id = c.id AND ${esta} ORDER BY z.id DESC LIMIT 1) AS hallado` : '';
  const [total, n, filas, enc, tags, a, personas] = await Promise.all([num(`SELECT count(*) FROM sistema.conversaciones c ${donde}`, p),
    uno<Record<VistaChat, number>>(`SELECT ${VISTAS_CHAT.map((v) => `count(*) FILTER (WHERE ${DONDE[v]})::int AS ${v}`).join(', ')} FROM sistema.conversaciones c`, { uid }),
    // Las urgencias primero; en «Por contestar», después quien más lleva esperando
    sel<Fila>(`${campos(hallado)} ${donde} ORDER BY (c.pendiente AND c.urgente) DESC${ver === 'pendientes' ? ', c.espera_desde NULLS LAST' : ''}, c.ultimo_en DESC, c.id DESC LIMIT ${POR_PAGINA} OFFSET ${(pagina - 1) * POR_PAGINA}`, p), encendidos(),
    sel<{ nombre: string; n: number }>(`SELECT e AS nombre, count(*)::int AS n FROM sistema.conversaciones c, unnest(c.etiquetas) AS e WHERE ${DONDE[ver]} GROUP BY e`, ver === 'mias' ? { uid } : {}), ajustesBandeja(), personasChat()]);
  // Con varias personas contestando, la última página se puede vaciar: se enseña la que ahora es la última
  const paginas = Math.max(1, Math.ceil(Number(total) / POR_PAGINA));
  if (pagina > paginas) { const otra = new URLSearchParams(s); otra.set('pagina', String(paginas)); return listar(quien, otra); }
  return { filas: filas.map((f) => { const x = fila(f); return { ...x, hallado: f.hallado && corto(f.ultimo) !== corto(f.hallado) ? pedazo(f.hallado, q) : null }; }), total: Number(total), pagina, paginas,
    pendientes: n!.pendientes, cuentas: n!, encendidos: enc, limite: a.limite, personas, yo: uid,
    // Las de la clínica en su orden y, al final, las que se quitaron de la lista pero alguna conversación todavía lleva
    etiquetas: [...a.etiquetas.map((nombre) => ({ nombre, n: tags.find((t) => t.nombre === nombre)?.n ?? 0 })), ...tags.filter((t) => !a.etiquetas.includes(t.nombre))] };
}

export const NO_ESTA = () => new HttpError(404, 'Esa conversación ya no está. Las de más de 90 días se borran.', 'id');
/** Los 10 últimos números, para encontrar al paciente; vacío en Instagram, Messenger o si esconde su teléfono. */
export const diezDe = (canal: string, contacto: string) => { const d = canal === 'whatsapp' ? contacto.replace(/\D/g, '').slice(-10) : ''; return d.length === 10 ? d : ''; };
export const ES_SU_TELEFONO = (t: string, cols: readonly string[] = ['telefono', 'telefono2']) => `(${cols.map((c) => `right(regexp_replace(coalesce(${t}.${c}, ''), '\\D', '', 'g'), 10) = :d`).join(' OR ')})`;

export async function abrir(quien: Quien, id: number): Promise<DetalleConversacion> {
  const c = await uno<Fila & { entrante: Date | null }>(`SELECT x.*, y.ultima_entrante_en AS entrante FROM (${campos()} WHERE c.id = :id) x JOIN sistema.conversaciones y ON y.id = x.id`, { id });
  if (!c) throw NO_ESTA();
  const d = diezDe(c.canal, c.contacto);
  const [mensajes, notas, ia, paciente] = await Promise.all([
    sel<MensajeChat>(`SELECT * FROM (SELECT m.id::int, m.autor, ${QUIEN} AS quien, m.texto, m.estado, m.error, m.creado_en AS en
      FROM sistema.conversacion_mensajes m LEFT JOIN seguridad.usuarios u ON u.id = m.usuario_id WHERE m.conversacion_id = :id ORDER BY m.id DESC LIMIT 200) z ORDER BY id`, { id }),
    sel<NotaChat>(`SELECT n.id::int, ${QUIEN} AS quien, n.usuario_id IS NOT DISTINCT FROM :uid AS mia, n.texto, n.creado_en AS en
      FROM sistema.conversacion_notas n LEFT JOIN seguridad.usuarios u ON u.id = n.usuario_id WHERE n.conversacion_id = :id AND n.deleted_at IS NULL ORDER BY n.id DESC LIMIT 100`, { id, uid: quien.uid }),
    iaBandeja(),
    // Tanda L (29-dic-2026): el paciente con ese teléfono, para abrir su ficha o agendarle desde aquí
    d ? uno<{ id: number; nombre: string; otros: number }>(`SELECT p.id::int AS id, trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS nombre, (count(*) OVER ())::int - 1 AS otros FROM clinico.pacientes p
      WHERE p.deleted_at IS NULL AND ${ES_SU_TELEFONO('p')} ORDER BY p.activo DESC, p.id DESC LIMIT 1`, { d }) : null]);
  const { entrante, ...f } = c, hasta = entrante ? new Date(entrante.getTime() + HORAS_VENTANA * 3600_000) : null;
  return { ...fila(f, false), mensajes: mensajes.map((m) => ({ ...m, texto: sinEnlaceCita(m.texto) })), notas: notas.reverse(), ia, paciente: paciente ?? null, hasta: hasta && hasta.getTime() > Date.now() ? hasta.toISOString() : null };
}
