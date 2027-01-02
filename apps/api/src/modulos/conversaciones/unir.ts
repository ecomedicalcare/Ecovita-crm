import { type CandidataChat, type CanalChat, type HiloUnido, idDe, unirChatSchema } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import type { Quien } from '../agenda/comun';
import { registrarLog } from '../perfil/registro';
import { telefonoDe } from './atender';
import { NO_ESTA, diezDe } from './hilo';
import { anunciar } from './vivo';

/**
 * Comunicación, ronda 3 (Carlos, 1-ene-2027) · Los hilos de una misma persona. Nunca se unen solos: lo confirma alguien de la clínica,
 * porque al unirlos se ven juntos sus mensajes, sus citas y sus avisos. Cada hilo sigue contestándose por su canal.
 */
type Hilo = { id: number; canal: CanalChat; contacto: string; nombre: string; pendiente: boolean };
export const GRUPO_DE = `(c.id = :id OR c.grupo = (SELECT g.grupo FROM sistema.conversaciones g WHERE g.id = :id))`;
const hilosDe = (id: number) => sel<Hilo>(`SELECT c.id::int, c.canal, c.contacto, c.nombre, c.pendiente FROM sistema.conversaciones c WHERE ${GRUPO_DE} ORDER BY c.id`, { id });
const ver = ({ contacto, ...h }: Hilo): HiloUnido => ({ ...h, telefono: h.canal === 'whatsapp' ? telefonoDe(contacto) : null });

/** Los otros hilos de la persona y los 10 números de su WhatsApp, si se saben. */
export async function personaDe(id: number, con?: number[]): Promise<{ unidas: HiloUnido[]; d: string }> {
  const l = (await hilosDe(id)).filter((h) => h.id === id || !con || con.includes(h.id));
  if (!l.length) throw NO_ESTA();
  return { unidas: l.filter((h) => h.id !== id).map(ver), d: l.map((h) => diezDe(h.canal, h.contacto)).find(Boolean) ?? '' };
}

/** Con cuáles se puede unir: de otro canal. Sin buscar, las que llevan el mismo nombre. */
export async function candidatas(id: number, busca: string): Promise<CandidataChat[]> {
  const q = busca.trim().slice(0, 80), tel = q.replace(/\D/g, ''), yo = await uno<{ nombre: string }>('SELECT nombre FROM sistema.conversaciones WHERE id = :id', { id });
  if (!yo) throw NO_ESTA();
  if (!q && !yo.nombre.trim()) return [];
  const donde = q ? `(sistema.sin_tildes(x.nombre) LIKE '%' || sistema.sin_tildes(:q) || '%'${tel.length > 2 ? ` OR (x.canal = 'whatsapp' AND x.contacto LIKE '%' || :tel || '%')` : ''})`
    : 'sistema.sin_tildes(trim(x.nombre)) = sistema.sin_tildes(:q)';
  const l = await sel<Hilo & { en: string; con: CanalChat[] }>(`WITH mias AS (SELECT c.id, c.canal FROM sistema.conversaciones c WHERE ${GRUPO_DE})
    SELECT x.id::int, x.canal, x.contacto, x.nombre, x.pendiente, x.ultimo_en AS en,
      ARRAY(SELECT o.canal FROM sistema.conversaciones o WHERE o.grupo = x.grupo AND o.id <> x.id ORDER BY o.id) AS con FROM sistema.conversaciones x
    WHERE ${donde} AND NOT EXISTS (SELECT 1 FROM mias m JOIN sistema.conversaciones o ON o.id = x.id OR o.grupo = x.grupo WHERE o.canal = m.canal)
    ORDER BY x.ultimo_en DESC LIMIT 8`, { id, q: q ? q.replace(/[\\%_]/g, '\\$&') : yo.nombre.trim(), ...(q && tel.length > 2 && { tel }) });
  return l.map(({ en, con, ...h }) => ({ ...ver(h), en, con }));
}

export async function unir(q: Quien, cuerpo: unknown, p: Peticion) {
  const v = unirChatSchema.safeParse(cuerpo);
  if (!v.success) throw new HttpError(422, 'Elige la otra conversación.', 'con');
  const { id, con } = v.data;
  const ids = await tx(async (t) => {
    // De una en una: dos personas uniendo a la vez no dejan un grupo a medias
    await uno(`SELECT pg_advisory_xact_lock(hashtext('conversaciones.unir'))`, {}, t);
    const l = await sel<{ id: number; canal: CanalChat; grupo: string | null }>(`SELECT c.id::int, c.canal, c.grupo FROM sistema.conversaciones c
      WHERE c.id IN (:id, :con) OR c.grupo IN (SELECT g.grupo FROM sistema.conversaciones g WHERE g.id IN (:id, :con)) ORDER BY c.id FOR UPDATE`, { id, con }, t);
    const a = l.find((x) => x.id === id), b = l.find((x) => x.id === con);
    if (!a || !b) throw NO_ESTA();
    if (a.grupo && a.grupo === b.grupo) throw new HttpError(409, 'Ya estaban unidas.', 'con');
    if (new Set(l.map((x) => x.canal)).size < l.length) throw new HttpError(409, 'Solo se une una conversación por canal. Separa primero la que no es de esta persona.', 'canal');
    await ej(`WITH n AS MATERIALIZED (SELECT nextval('sistema.conversacion_grupo_seq') AS g) UPDATE sistema.conversaciones SET grupo = n.g FROM n WHERE id = ANY(:ids::bigint[])`, { ids: l.map((x) => x.id) }, t);
    return l.map((x) => x.id);
  });
  await registrarLog(q.uid, 'editar', 'conversaciones', `Conversación #${id}: unida con ${ids.filter((x) => x !== id).map((x) => `#${x}`).join(' y ')}, misma persona`, p, { referencia: id });
  anunciar();
  return { ok: true as const, mensaje: 'Conversaciones unidas.' };
}

/** Saca una del grupo; las demás siguen unidas. */
export async function separar(q: Quien, cuerpo: unknown, p: Peticion) {
  const id = idDe((cuerpo as { id?: unknown })?.id);
  if (!(await ej('UPDATE sistema.conversaciones SET grupo = NULL WHERE id = :id AND grupo IS NOT NULL', { id }))) throw new HttpError(409, 'Esa conversación ya estaba separada.', 'id');
  await registrarLog(q.uid, 'editar', 'conversaciones', `Conversación #${id}: separada`, p, { referencia: id });
  anunciar();
  return { ok: true as const, mensaje: 'Conversación separada.' };
}
