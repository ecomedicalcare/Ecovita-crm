import { idDe, HORAS_VENTANA, contestarChatSchema, type DetalleConversacion, type FilaConversacion, type ListaConversaciones, type MensajeChat } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, num, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import type { Quien } from '../agenda/comun';
import { olvidarContadores } from '../marco/contadores';
import { registrarLog } from '../perfil/registro';
import { cuentaDe, encendidos } from './ajustes';
import { telefonoDe } from './atender';
import { cargar, mandar } from './datos';

/** eco-8b · Conversaciones: lo que lee y contesta el personal con permiso. */
const POR_PAGINA = 25;
type Fila = Omit<FilaConversacion, 'telefono'> & { contacto: string };
const SQL = `SELECT c.id::int, c.canal, c.contacto, c.nombre, c.estado, c.pendiente, coalesce(m.texto, '') AS ultimo, coalesce(m.autor, 'paciente') AS ultimo_autor, c.ultimo_en AS en
  FROM sistema.conversaciones c LEFT JOIN LATERAL (SELECT texto, autor FROM sistema.conversacion_mensajes WHERE conversacion_id = c.id ORDER BY id DESC LIMIT 1) m ON true`;
const fila = ({ contacto, ...f }: Fila, corto = true): FilaConversacion => ({ ...f, telefono: f.canal === 'whatsapp' ? telefonoDe(contacto) : null, ...(corto && { ultimo: f.ultimo.replace(/\s+/g, ' ').slice(0, 140) }) });

export async function listar(s: URLSearchParams): Promise<ListaConversaciones> {
  const q = (s.get('q') ?? '').trim().slice(0, 80), digitos = q.replace(/\D/g, ''), pagina = Math.min(idDe(s.get('pagina')) || 1, 100_000);
  const canal = ['whatsapp', 'instagram'].includes(s.get('canal') ?? '') ? s.get('canal') : '';
  const donde = `WHERE ${s.get('ver') === 'pendientes' ? 'c.pendiente' : 'true'}${canal ? ` AND c.canal = '${canal}'` : ''}${q ? ` AND (sistema.sin_tildes(c.nombre) LIKE '%' || sistema.sin_tildes(:q) || '%'${digitos.length > 2 ? ` OR (c.canal = 'whatsapp' AND c.contacto LIKE '%' || :digitos || '%')` : ''})` : ''}`;
  const p = { ...(q && { q: q.replace(/[\\%_]/g, '\\$&') }), ...(q && digitos.length > 2 && { digitos }) };
  const [total, pendientes, filas, enc] = await Promise.all([num(`SELECT count(*) FROM sistema.conversaciones c ${donde}`, p), num('SELECT count(*) FROM sistema.conversaciones WHERE pendiente'),
    sel<Fila>(`${SQL} ${donde} ORDER BY c.ultimo_en DESC, c.id DESC LIMIT ${POR_PAGINA} OFFSET ${(pagina - 1) * POR_PAGINA}`, p), encendidos()]);
  return { filas: filas.map((f) => fila(f)), total: Number(total), pagina, paginas: Math.max(1, Math.ceil(Number(total) / POR_PAGINA)), pendientes: Number(pendientes), encendidos: enc };
}

const NO_ESTA = () => new HttpError(404, 'Esa conversación ya no está. Las de más de 90 días se borran.', 'id');
export async function abrir(id: number): Promise<DetalleConversacion> {
  const c = await uno<Fila & { atiende: string | null; entrante: Date | null }>(`SELECT x.*, coalesce(nullif(u.nombre, ''), u.usuario) AS atiende, y.ultima_entrante_en AS entrante
    FROM (${SQL} WHERE c.id = :id) x JOIN sistema.conversaciones y ON y.id = x.id LEFT JOIN seguridad.usuarios u ON u.id = y.atiende_id`, { id });
  if (!c) throw NO_ESTA();
  const mensajes = await sel<MensajeChat>(`SELECT * FROM (SELECT m.id::int, m.autor, coalesce(nullif(u.nombre, ''), u.usuario) AS quien, m.texto, m.estado, m.error, m.creado_en AS en
    FROM sistema.conversacion_mensajes m LEFT JOIN seguridad.usuarios u ON u.id = m.usuario_id WHERE m.conversacion_id = :id ORDER BY m.id DESC LIMIT 200) z ORDER BY id`, { id });
  const { atiende, entrante, ...f } = c, hasta = entrante ? new Date(entrante.getTime() + HORAS_VENTANA * 3600_000) : null;
  // Tanda L (29-dic-2026): el paciente con ese teléfono, para abrir su ficha o agendarle desde aquí
  const d = c.canal === 'whatsapp' ? c.contacto.replace(/\D/g, '').slice(-10) : '';
  const paciente = d.length === 10 ? (await uno<{ id: number; nombre: string }>(`SELECT id::int AS id, trim(nombre || ' ' || coalesce(apellido, '')) AS nombre FROM clinico.pacientes
      WHERE deleted_at IS NULL AND (right(regexp_replace(coalesce(telefono, ''), '\\D', '', 'g'), 10) = :d OR right(regexp_replace(coalesce(telefono2, ''), '\\D', '', 'g'), 10) = :d)
      ORDER BY activo DESC, id DESC LIMIT 1`, { d })) ?? null : null;
  return { ...fila(f, false), mensajes, atiende, paciente, hasta: hasta && hasta.getTime() > Date.now() ? hasta.toISOString() : null };
}

export async function contestarPersona(q: Quien, cuerpo: unknown, p: Peticion) {
  const v = contestarChatSchema.safeParse(cuerpo);
  if (!v.success) throw new HttpError(422, v.error.issues[0]!.message, String(v.error.issues[0]!.path[0] ?? 'texto'));
  const { id, texto } = v.data, [c, d] = await Promise.all([cargar(id), abrir(id)]);
  if (!c) throw NO_ESTA();
  if (!d.hasta) throw new HttpError(409, 'Pasaron más de 24 horas desde su último mensaje. Meta ya no deja escribirle por aquí.', 'ventana');
  const cuenta = await cuentaDe(c.canal);
  if (!cuenta) throw new HttpError(409, 'Este canal está apagado. Se enciende en Configuraciones › Asistente IA › Recepcionista.', 'apagado');
  // Primero se calla la recepcionista: si el paciente escribe mientras sale el mensaje, no contestan las dos
  await ej(`UPDATE sistema.conversaciones SET estado = 'persona', persona_en = now(), atiende_id = :u WHERE id = :id`, { id, u: q.uid });
  const r = await mandar(cuenta, c, { texto, opciones: [] }, 'persona', q.uid);
  await registrarLog(q.uid, 'enviar', 'conversaciones', `Conversación #${id}: ${r.ok ? 'mensaje enviado' : 'el mensaje no salió'}`, p, { referencia: id });
  if (!r.ok) throw new HttpError(502, r.error, 'envio');
  await ej('UPDATE sistema.conversaciones SET pendiente = false WHERE id = :id', { id });
  olvidarContadores();
  return { ok: true as const, mensaje: 'Enviado.' };
}

const CAMBIOS = {
  tomar: [`estado = 'persona', persona_en = now(), atiende_id = :u`, 'La recepcionista ya no contesta aquí. Contesta tú.', 'la atiende una persona'],
  devolver: [`estado = 'auto', persona_en = NULL, atiende_id = NULL, pendiente = false`, 'La recepcionista vuelve a contestar.', 'vuelve a la recepcionista'],
  atendida: ['pendiente = false', 'Marcada como atendida.', 'marcada como atendida'],
} as const;
export type Cambio = keyof typeof CAMBIOS;
export async function cambiar(q: Quien, que: Cambio, cuerpo: unknown, p: Peticion) {
  const id = idDe((cuerpo as { id?: unknown })?.id), [set, mensaje, log] = CAMBIOS[que];
  if (!(await ej(`UPDATE sistema.conversaciones SET ${set} WHERE id = :id`, { id, ...(que === 'tomar' && { u: q.uid }) }))) throw NO_ESTA();
  olvidarContadores();
  await registrarLog(q.uid, 'editar', 'conversaciones', `Conversación #${id}: ${log}`, p, { referencia: id });
  return { ok: true as const, mensaje };
}
