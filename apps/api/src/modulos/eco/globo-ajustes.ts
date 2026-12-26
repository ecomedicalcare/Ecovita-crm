import { ECO_GLOBO, GLOBO_DE_FABRICA, ajustesGloboSchema, esSuperAdmin, mensajeGloboSchema, type AjustesGlobo, type MensajeGlobo, type PanelGlobo } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, num, sel, uno } from '@/lib/pg';
import { cfgTexto, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import type { Quien } from '../agenda/comun';
import { registrarLog } from '../perfil/registro';

/** eco-10 · Los ajustes del globito y los mensajes que escribe la clínica (solo superadministrador; cada cambio a la bitácora). */
const AJUSTES = 'eco_globo';

export async function ajustesGlobo(): Promise<AjustesGlobo> {
  let guardado: unknown = null;
  try { guardado = JSON.parse(await cfgTexto(AJUSTES, 'null')); } catch { /* ajustes dañados: los de fábrica */ }
  const r = ajustesGloboSchema.safeParse({ ...GLOBO_DE_FABRICA, ...(guardado as object | null) });
  return r.success ? r.data : GLOBO_DE_FABRICA;
}

export const mensajesGlobo = (): Promise<MensajeGlobo[]> =>
  sel<MensajeGlobo>(`SELECT id::int, texto, toque, valor, publico, coalesce(desde::text, '') AS desde, coalesce(hasta::text, '') AS hasta, activo
    FROM sistema.eco_mensajes WHERE deleted_at IS NULL ORDER BY id DESC LIMIT ${ECO_GLOBO.mensajes}`);

export async function leerGlobo(): Promise<PanelGlobo> {
  const [ajustes, mensajes] = await Promise.all([ajustesGlobo(), mensajesGlobo()]);
  return { ajustes, mensajes };
}

const soloSuper = (q: Quien) => { if (!esSuperAdmin(q.claims.rol)) throw new HttpError(403, 'Solo el superadministrador puede cambiar esto.', 'sin_permiso'); };

export async function guardarGlobo(q: Quien, cuerpo: unknown, p: Peticion) {
  soloSuper(q);
  const a = ajustesGloboSchema.parse(cuerpo), antes = await ajustesGlobo();
  await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES (:k, :x, 'string', 'eco', now())
    ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now()`, { k: AJUSTES, x: JSON.stringify(a) });
  recargarConfig();
  await registrarLog(q.uid, 'editar', 'configuracion', 'Eco: globito y ubicación', p, { antes: { ...antes }, nuevos: { ...a } });
  return { ok: true, mensaje: 'Guardado. Los demás equipos lo ven en unos minutos.' };
}

export async function guardarMensaje(q: Quien, cuerpo: unknown, p: Peticion) {
  soloSuper(q);
  const m = mensajeGloboSchema.parse(cuerpo), valor = m.toque === 'pregunta' || m.toque === 'recorrido' ? m.valor : '';
  const v = { texto: m.texto, toque: m.toque, valor, publico: m.publico, desde: m.desde || null, hasta: m.hasta || null, activo: m.activo };
  if (!m.id && (await num('SELECT count(*) FROM sistema.eco_mensajes WHERE deleted_at IS NULL')) >= ECO_GLOBO.mensajes) throw new HttpError(422, `Ya hay ${ECO_GLOBO.mensajes} mensajes. Quita uno para agregar otro.`, 'texto');
  const f = m.id
    ? await uno<{ id: number }>(`UPDATE sistema.eco_mensajes SET texto = :texto, toque = :toque, valor = :valor, publico = :publico::text[], desde = :desde::date, hasta = :hasta::date, activo = :activo, actualizado_en = now()
        WHERE id = :id AND deleted_at IS NULL RETURNING id`, { ...v, id: m.id })
    : await uno<{ id: number }>(`INSERT INTO sistema.eco_mensajes (texto, toque, valor, publico, desde, hasta, activo, creado_por)
        VALUES (:texto, :toque, :valor, :publico::text[], :desde::date, :hasta::date, :activo, :u) RETURNING id`, { ...v, u: q.uid });
  if (!f) throw new HttpError(404, 'Ese mensaje ya no está. Actualiza la lista.', 'texto');
  await registrarLog(q.uid, m.id ? 'editar' : 'crear', 'configuracion', `Eco: mensaje del globito #${f.id}`, p, { nuevos: v, referencia: Number(f.id) });
  return { ok: true, mensaje: m.id ? 'Mensaje guardado.' : 'Mensaje agregado.' };
}

export async function quitarMensaje(q: Quien, cuerpo: unknown, p: Peticion) {
  soloSuper(q);
  const id = Number((cuerpo as { id?: unknown } | null)?.id) || 0;
  if (!(await ej('UPDATE sistema.eco_mensajes SET deleted_at = now() WHERE id = :id AND deleted_at IS NULL', { id }))) throw new HttpError(404, 'Ese mensaje ya no está.', 'id');
  await registrarLog(q.uid, 'eliminar', 'configuracion', `Eco: se quitó el mensaje del globito #${id}`, p, { referencia: id });
  return { ok: true, mensaje: 'Mensaje quitado.' };
}
