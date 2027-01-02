import { SECCIONES_DELICADAS, type DosPasosSesion } from '@ecovita/shared';
import { ej, uno } from '../../lib/pg';
import { HttpError } from '../../lib/http';
import { dosFaRequerido, politica, type Politica } from './politica';

/**
 * Segundo paso para los módulos delicados (Carlos, 1-ene-2027; la lista está en shared/modulos-delicados.ts). La sesión que
 * entró con un código o con una llave ya lo tiene puesto; la que entró por un «equipo de confianza» lo pone una vez al abrir
 * el primero, y vuelve a pedirse a las 12 horas. Quien no tiene los dos pasos sigue entrando hasta que vence su plazo.
 */
export const HORAS_SEGUNDO_PASO = 12;
const DIA = 86400_000;

interface Fila { rol: string; dosfa: boolean; plazo: Date; puesto: Date | null; /** Cuándo entró esta sesión; vacío si está entrando ahora */ entro?: Date | null }

export function estadoDosPasos(u: Fila, pol: Pick<Politica, 'dosFaObligatorio'>, ahora = Date.now()): DosPasosSesion {
  if (pol.dosFaObligatorio === 'ninguno') return { estado: 'ok' };
  if (u.puesto && ahora - new Date(u.puesto).getTime() < HORAS_SEGUNDO_PASO * 3600_000) return { estado: 'ok' };
  if (u.dosfa) return { estado: 'codigo' };
  const exigido = dosFaRequerido(pol as Politica, u.rol), plazo = new Date(u.plazo).getTime(), falta = plazo - ahora;
  if (falta > 0) return { estado: 'plazo', dias: Math.ceil(falta / DIA), alEntrar: exigido };
  // A quien ya estaba dentro cuando venció no se le saca de lo que está haciendo: se le pide la próxima vez que entre
  return { estado: 'activar', alEntrar: exigido && !(u.entro && new Date(u.entro).getTime() < plazo) };
}

export async function dosPasosDe(uid: number, familia?: string): Promise<DosPasosSesion> {
  const u = await uno<Fila>(
    `SELECT u.rol, u.dosfa_activo AS dosfa, u.dosfa_plazo AS plazo,
            (SELECT s.puesto_en FROM seguridad.sesion_dos_pasos s WHERE s.familia = :f::uuid AND s.usuario_id = u.id) AS puesto,
            (SELECT min(s.creado_en) FROM seguridad.sesiones s WHERE s.familia = :f::uuid) AS entro
       FROM seguridad.usuarios u WHERE u.id = :uid AND u.deleted_at IS NULL`, { uid, f: familia ?? null });
  return u ? estadoDosPasos(u, await politica()) : { estado: 'activar' };
}

/** Anota que esta sesión ya puso su segundo paso. */
export async function marcarDosPasos(uid: number, familia: string): Promise<void> {
  await ej(`INSERT INTO seguridad.sesion_dos_pasos (familia, usuario_id) VALUES (:f::uuid, :uid)
    ON CONFLICT (familia) DO UPDATE SET puesto_en = now() WHERE seguridad.sesion_dos_pasos.usuario_id = excluded.usuario_id`, { f: familia, uid });
}

/** Lanza 403 si a esta sesión le falta el segundo paso. La web pone su puerta antes de pedir nada (auth/PuertaDelicada). */
export async function exigirDosPasos(uid: number, familia?: string): Promise<void> {
  const { estado } = await dosPasosDe(uid, familia);
  if (estado === 'codigo') throw new HttpError(403, 'Escribe tu código de dos pasos para abrir este módulo.', 'pedir_codigo');
  if (estado === 'activar') throw new HttpError(403, 'Activa la verificación en dos pasos en Mi perfil para abrir este módulo.', 'activar_dos_pasos');
}

/** Lo mismo para una sección de Configuraciones, que comparte ruta con las demás. */
export const exigirEnSeccion = async (uid: number, familia: string | undefined, tab: unknown) => {
  if (SECCIONES_DELICADAS.includes(String(tab ?? ''))) await exigirDosPasos(uid, familia);
};
