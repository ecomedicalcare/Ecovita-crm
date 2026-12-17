import { motivoNoConforme, motivoNoObjetarMia, numeroLiq, conformeSchema, objetarMiaSchema, type AvisoHonorario } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { validar } from '../nomina/comun';
import { registrarLog } from '../perfil/registro';
import { M } from './comun';
import { exigirMedico, type Yo } from './portal';

/**
 * Lo que el médico hace en «Mis honorarios» (hon-4b, P8 aprobada por Carlos el 17-dic-2026):
 * - objetar una línea antes de que se apruebe: queda como objeción pendiente (la resuelve la administración, hon-3a) y
 *   sale en la campana de quien gestiona los honorarios; mientras esté pendiente no se puede aprobar;
 * - marcar la liquidación «Conforme»: no hace falta para aprobar, y se borra sola si después cambian las cifras.
 */
async function bloquear(c: Parameters<Parameters<typeof tx>[0]>[0], id: number, medico: number) {
  const l = await uno<{ estado: 'borrador' | 'calculada' | 'aprobada' | 'pagada' | 'anulada'; conforme_en: string | null; mias: number }>(`SELECT l.estado,
      l.conforme_en::text AS conforme_en, (SELECT count(*)::int FROM nomina.honorario_liq_lineas x WHERE x.liquidacion_id = l.id AND x.por_medico
      AND x.estado = 'pendiente' AND x.deleted_at IS NULL) AS mias
    FROM nomina.honorario_liquidaciones l WHERE l.id = :id AND l.medico_id = :m AND l.deleted_at IS NULL AND l.estado <> 'borrador' FOR UPDATE OF l`,
  { id, m: medico }, c);
  if (!l) throw new HttpError(404, 'Esa liquidación no existe.', 'no_encontrado');
  return l;
}

export async function objetarMia(q: Yo, i: unknown, p: Peticion) {
  const m = await exigirMedico(q.uid);
  const x = validar(objetarMiaSchema, i);
  const estudio = await tx(async (c) => {
    const l = await bloquear(c, x.liquidacion_id, m.id);
    const no = motivoNoObjetarMia(l.estado);
    if (no) throw new HttpError(409, no, 'estado');
    let estudio: string | null = null;
    if (x.parte_id) {
      const pa = await uno<{ e: string }>(`SELECT servicio || ' · ' || to_char(fecha, 'DD/MM/YYYY') AS e FROM nomina.honorario_liq_partes
        WHERE id = :p AND liquidacion_id = :l`, { p: x.parte_id, l: x.liquidacion_id }, c);
      if (!pa) throw new HttpError(404, 'Esa línea no es de esta liquidación.', 'parte');
      estudio = pa.e.slice(0, 200);
    }
    await ej(`INSERT INTO nomina.honorario_liq_lineas (liquidacion_id, tipo, motivo, estudio, estado, creado_por, por_medico, parte_id)
      VALUES (:l, 'objecion', :motivo, :estudio, 'pendiente', :u, true, :p)`, { l: x.liquidacion_id, motivo: x.motivo, estudio, u: q.uid, p: x.parte_id }, c);
    // Objetar retira el «Conforme» que hubiera
    await ej(`UPDATE nomina.honorario_liquidaciones SET conforme_en = NULL WHERE id = :l`, { l: x.liquidacion_id }, c);
    return estudio;
  });
  await registrarLog(q.uid, 'objecion_medico_honorarios', M, `${m.nombre} objetó ${estudio ?? 'su liquidación'} en ${numeroLiq(x.liquidacion_id)}: ${x.motivo}`, p,
    { referencia: x.liquidacion_id });
  return { mensaje: 'Objeción enviada. La administración la revisará antes de aprobar su liquidación.' };
}

export async function marcarConforme(q: Yo, i: unknown, p: Peticion) {
  const m = await exigirMedico(q.uid);
  const x = validar(conformeSchema, i);
  await tx(async (c) => {
    const l = await bloquear(c, x.id, m.id);
    const no = motivoNoConforme({ estado: l.estado, conforme_en: l.conforme_en, mias_pendientes: l.mias });
    if (no) throw new HttpError(409, no, 'conforme');
    await ej(`UPDATE nomina.honorario_liquidaciones SET conforme_en = now() WHERE id = :id`, { id: x.id }, c);
  });
  await registrarLog(q.uid, 'conforme_medico_honorarios', M, `${m.nombre} marcó conforme su liquidación ${numeroLiq(x.id)}`, p, { referencia: x.id });
  return { mensaje: 'Listo: quedó marcada como conforme.' };
}

/** La campana de quien gestiona: las objeciones del médico que siguen pendientes, una por liquidación (su id cambia si objeta otra). */
export async function avisosObjeciones(): Promise<AvisoHonorario[]> {
  const filas = await sel<{ id: number; medico_id: number; medico: string; n: number; ult: number }>(`SELECT l.id::int, l.medico_id::int,
      trim(m.nombre || ' ' || coalesce(m.apellido, '')) AS medico, count(*)::int AS n, max(x.id)::int AS ult
    FROM nomina.honorario_liq_lineas x JOIN nomina.honorario_liquidaciones l ON l.id = x.liquidacion_id JOIN clinico.medicos m ON m.id = l.medico_id
    WHERE x.por_medico AND x.estado = 'pendiente' AND x.deleted_at IS NULL AND l.deleted_at IS NULL AND l.estado IN ('borrador', 'calculada')
    GROUP BY l.id, l.medico_id, m.nombre, m.apellido ORDER BY l.id`);
  return filas.map((f) => ({ id: `hon_obj_${f.id}_${f.ult}`, tipo: 'objecion', medico_id: f.medico_id, medico: f.medico, ars: '', citas: f.n, liquidacion: numeroLiq(f.id) }));
}
