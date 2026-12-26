import { CLAVES_RECORRIDO, anotarRecorridoSchema, leToca, tieneRecorrido, type ClaveRecorrido, type MisRecorridos, type PerfilDash, type PublicoGlobo } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel } from '@/lib/pg';
import type { Quien } from '../agenda/comun';
import { panelDe } from '../tablero/panel';
import { temaPorId } from './guia';
import { personalDe } from './aspecto-ajustes';
import { ajustesRecorridos } from './recorridos-ajustes';
import { puedeTema } from './responder';

/** eco-11 · Los recorridos de cada persona: los que terminó, los que le faltan y si le sirvieron. Nada de pacientes. */
export function publicosDelPanel(propio: PerfilDash, rol: string | null | undefined): Set<PublicoGlobo> {
  const r = new Set<PublicoGlobo>();
  if (propio !== 'general') r.add(propio);
  // Un administrador con el panel de recepción sigue siendo administración
  if (['superadmin', 'admin'].includes(String(rol ?? '').toLowerCase())) r.add('administracion');
  return r;
}
export const publicosDe = async (uid: number, rol: string) => publicosDelPanel((await panelDe(uid, rol)).propio, rol);

/** Los que esta persona puede hacer: los de los módulos que ve, más el general y el de su perfil. */
export function veRecorrido(q: Pick<Quien, 'uid' | 'claims'>, k: string): boolean {
  const t = temaPorId.get(`recorrido.${k}`);
  return k === 'general' || k === 'perfil' || (!!t && puedeTema(q as Quien, t));
}
export const tituloRecorrido = (k: ClaveRecorrido) => (k === 'general' ? 'Conoce Ecognia' : k === 'perfil' ? 'Mi perfil' : (temaPorId.get(`recorrido.${k}`)?.titulo ?? k).replace('Recorrido de ', ''));

export const hechosDe = async (uid: number): Promise<Set<ClaveRecorrido>> =>
  new Set((await sel<{ clave: ClaveRecorrido }>('SELECT clave FROM sistema.eco_recorridos WHERE usuario_id = :uid AND terminado_en IS NOT NULL', { uid })).map((f) => f.clave));

export async function misRecorridos(q: Quien): Promise<MisRecorridos> {
  const [a, hechos, suyos, mio] = await Promise.all([ajustesRecorridos(), hechosDe(q.uid), publicosDe(q.uid, q.claims.rol), personalDe(q.uid)]);
  const pendientes = CLAVES_RECORRIDO.filter((k) => leToca(a.obligatorios[k], suyos) && !a.apagados.includes(k) && !hechos.has(k) && veRecorrido(q, k));
  return { hechos: [...hechos], pendientes, apagados: a.apagados, narrar: a.narrar && !mio.sin_voz, textos: a.textos };
}

/** Solo sobre lo suyo. */
export async function anotarRecorrido(q: Quien, cuerpo: unknown) {
  const i = anotarRecorridoSchema.parse(cuerpo);
  if ('de_equipo' in i) {
    const claves = i.de_equipo.filter((k) => tieneRecorrido(k) && veRecorrido(q, k));
    if (claves.length) await ej(`INSERT INTO sistema.eco_recorridos (usuario_id, clave, veces, de_equipo, terminado_en) SELECT :uid, unnest(:claves::text[]), 1, true, now()
      ON CONFLICT (usuario_id, clave) DO UPDATE SET terminado_en = now(), veces = 1, de_equipo = true, actualizado_en = now() WHERE sistema.eco_recorridos.terminado_en IS NULL`, { uid: q.uid, claves });
    return { ok: true };
  }
  if (!veRecorrido(q, i.clave)) throw new HttpError(403, 'Tu usuario no puede hacer ese recorrido.', 'sin_permiso');
  if ('sirvio' in i) {
    if (!(await ej('UPDATE sistema.eco_recorridos SET sirvio = :s, actualizado_en = now() WHERE usuario_id = :uid AND clave = :k AND terminado_en IS NOT NULL', { uid: q.uid, k: i.clave, s: i.sirvio })))
      throw new HttpError(409, 'Todavía no queda anotado que lo terminaste. Intenta de nuevo.', 'sin_terminar');
    return { ok: true };
  }
  // Las partes cambian según el equipo (en el celular se ven menos): lo visto y el total son de la misma vuelta, la que más avanzó.
  // La fecha es la de la primera vez que lo terminó, salvo la que vino del equipo, que no era la verdadera
  const avanza = 'excluded.paso * greatest(r.total, 1) >= r.paso * excluded.total';
  await ej(`INSERT INTO sistema.eco_recorridos AS r (usuario_id, clave, paso, total, veces, terminado_en) VALUES (:uid, :k, :paso, :total, (:fin::boolean)::int, CASE WHEN :fin::boolean THEN now() END)
    ON CONFLICT (usuario_id, clave) DO UPDATE SET paso = CASE WHEN ${avanza} THEN excluded.paso ELSE r.paso END, total = CASE WHEN ${avanza} THEN excluded.total ELSE r.total END,
      veces = r.veces + excluded.veces, de_equipo = r.de_equipo AND excluded.terminado_en IS NULL,
      terminado_en = CASE WHEN r.de_equipo THEN coalesce(excluded.terminado_en, r.terminado_en) ELSE coalesce(r.terminado_en, excluded.terminado_en) END, actualizado_en = now()`,
  { uid: q.uid, k: i.clave, paso: Math.min(i.paso, i.total), total: i.total, fin: i.fin });
  return { ok: true };
}
