import { MINUTOS_CLAVE_VISOR, type SesionVisor } from '@ecovita/shared';
import { randomBytes } from 'node:crypto';
import { env } from '@/lib/env';
import { permitir } from '@/lib/limites';
import { uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id, log, puede, s, type Entrada, type Quien } from '../comun';
import { hashClaveVisor } from './decidir';

/**
 * pacs-d6 · «Abrir en visor avanzado»: crea la clave de 30 minutos de UN estudio y devuelve la dirección del visor de la
 * nube con esa clave. OHIF la quita de la barra de direcciones al abrir y la manda en cada pedido. Cada apertura queda
 * en la bitácora (quién, qué estudio, desde dónde).
 */
export async function crearSesionVisor(q: Quien, i: Entrada, p: Peticion): Promise<SesionVisor> {
  exigir(puede(q, 'puede_ver_pacs'), 'No tienes permiso para ver imágenes.');
  const base = env().VISOR_URL;
  if (!base) throw err('El visor avanzado todavía no está configurado en este servidor.', 409, 'sin_configurar');
  const e = await uno<{ id: number; uid: string | null; numero: string }>(`SELECT id::int, study_instance_uid AS uid, numero_estudio AS numero
    FROM pacs.estudios WHERE id = :id AND deleted_at IS NULL`, { id: id(i.estudio_id) });
  if (!e) throw err('Estudio no encontrado.', 404, 'no_encontrado');
  if (!e.uid) throw err('Este estudio no tiene originales DICOM (sus imágenes se subieron como foto): ábrelo en el visor de Ecognia.', 409, 'sin_dicom');
  const n = await uno<{ n: number }>('SELECT count(*)::int AS n FROM pacs.nube_instancias WHERE study_instance_uid = :uid', { uid: e.uid });
  if (!n?.n) throw err('Los originales de este estudio todavía no llegan a la nube: el puente los sube en unos minutos.', 409, 'sin_subir');
  // Más de 30 estudios en una hora por usuario es «acceso raro» (plan, Avisos): se frena aquí y se ve en la bitácora.
  if (!(await permitir(`pacs-visor-sesion:${q.uid}`, 30, 3600))) throw err('Abriste muchos estudios en poco tiempo: espera unos minutos.', 429, 'limite');
  const clave = `ecv_${randomBytes(32).toString('base64url')}`;
  const r = (await uno<{ vence_en: string }>(`INSERT INTO pacs.visor_sesiones (token_hash, estudio_id, study_instance_uid, usuario_id, ip, vence_en)
    VALUES (:h, :e, :uid, :u, :ip, now() + make_interval(mins => :m)) RETURNING to_char(vence_en AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS vence_en`,
    { h: hashClaveVisor(clave), e: e.id, uid: e.uid, u: q.uid, ip: p.ip, m: MINUTOS_CLAVE_VISOR }))!;
  await log(q, 'pacs_visor_abrir', `Abrió en el visor avanzado el estudio ${s(e.numero)}`, p, e.id);
  const url = `${base}/ohif/viewer?StudyInstanceUIDs=${encodeURIComponent(e.uid)}&token=${clave}`;
  return { url, vence_en: r.vence_en, msg: `Visor avanzado listo: la clave vale ${MINUTOS_CLAVE_VISOR} minutos y solo abre este estudio.` };
}
