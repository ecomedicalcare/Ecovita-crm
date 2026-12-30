import { temasPermitidos, type AccessClaims, type CanalAviso, type FrecuenciaAviso, type SuscripcionAviso } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/**
 * Avisos al celular (av-1, plan docs/plan-avisos-tiempo-real.md). Lo común: quién pide, los temas que sus permisos le
 * dan y las suscripciones guardadas. Cada tema pide su permiso `puede_avisos_*` (o `puede_ver_asistencia_vivo`).
 */
export interface Quien { uid: number; claims: AccessClaims }
export const err = (msg: string, st = 400, codigo = 'validacion') => new HttpError(st, msg, codigo);
export const log = (q: Quien, accion: string, desc: string, p: Peticion, ref?: number) => registrarLog(q.uid, accion, 'avisos', desc, p, { referencia: ref });

type FilaSus = { tema: string; canal: CanalAviso; frecuencia: FrecuenciaAviso; activo: boolean };
const comoSus = (f: FilaSus): SuscripcionAviso => ({ tema: f.tema, canal: f.canal, frecuencia: f.frecuencia, activo: !!f.activo });

/** Rol y permisos vivos de otra persona (al despachar, el permiso se vuelve a mirar: si se lo quitaron, ya no recibe). */
export async function accesoDe(uid: number, c?: Cliente): Promise<{ rol: string; permisos: string[] } | null> {
  const f = await uno<{ rol: string; permisos: string[] }>(`SELECT u.rol, ARRAY(SELECT p.permiso FROM seguridad.usuario_permisos p WHERE p.usuario_id = u.id) AS permisos
    FROM seguridad.usuarios u WHERE u.id = :uid AND u.activo AND u.deleted_at IS NULL`, { uid }, c);
  return f ? { rol: f.rol, permisos: f.permisos ?? [] } : null;
}

export const temasDe = (rol: string, permisos: readonly string[]) => temasPermitidos(permisos, rol).map((t) => t.clave);

export async function suscripcionesDe(uid: number, c?: Cliente): Promise<SuscripcionAviso[]> {
  return (await sel<FilaSus>('SELECT tema, canal, frecuencia, activo FROM sistema.avisos_suscripciones WHERE usuario_id = :uid ORDER BY tema, canal', { uid }, c)).map(comoSus);
}

/** Todas las suscripciones, por persona (pantalla del equipo). */
export async function suscripcionesPorPersona(): Promise<Map<number, SuscripcionAviso[]>> {
  const m = new Map<number, SuscripcionAviso[]>();
  for (const f of await sel<FilaSus & { usuario_id: number }>('SELECT usuario_id::int AS usuario_id, tema, canal, frecuencia, activo FROM sistema.avisos_suscripciones ORDER BY tema, canal')) {
    const l = m.get(f.usuario_id) ?? [];
    l.push(comoSus(f));
    m.set(f.usuario_id, l);
  }
  return m;
}
