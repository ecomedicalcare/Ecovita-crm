import type { DatosMedidasEquipo, InformeEquipo, MedidaEquipo } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { registrarLog } from '../../perfil/registro';
import type { PuenteDb } from './clave';
import { destinoDe } from './recibir';

/**
 * pacs-d3c · las medidas del ecógrafo (DICOM SR) que manda el puente. Mismas reglas que las imágenes (P0): se unen al
 * estudio solo si coinciden número e ID del paciente (o por el número escrito en el ID, con «Confirmar paciente»), y
 * nunca a un estudio firmado. Si no, quedan sin estudio y se unen cuando se asignan sus imágenes desde la bandeja.
 */
export type ResultadoMedidas = { resultado: 'unidas'; estudio: string } | { resultado: 'sin_asignar' } | { resultado: 'repetidas' };

export async function recibirMedidas(pu: PuenteDb, d: DatosMedidasEquipo, p: Peticion): Promise<ResultadoMedidas> {
  if (await uno('SELECT 1 FROM pacs.medidas_equipo WHERE sop_instance_uid = :s', { s: d.sop_uid })) return { resultado: 'repetidas' };
  const x = await destinoDe(d), e = x.destino;
  const r = await uno<{ id: number }>(`INSERT INTO pacs.medidas_equipo (estudio_id, puente_id, equipo_id, sop_instance_uid, study_instance_uid, medidas)
    VALUES (:e, :pu, :eq, :sop, :st, CAST(:m AS jsonb)) ON CONFLICT (sop_instance_uid) DO NOTHING RETURNING id::int`,
  { e: e?.id ?? null, pu: pu.id, eq: x.eq?.id ?? null, sop: d.sop_uid, st: d.study_uid ?? null, m: JSON.stringify(d.medidas) });
  if (!r) return { resultado: 'repetidas' };
  if (!e) return { resultado: 'sin_asignar' };
  if (x.confirmar) await ej(`UPDATE pacs.estudios SET confirmar_paciente = true, confirmar_id_equipo = :pid, confirmar_nombre_equipo = :pn
    WHERE id = :e AND paciente_confirmado_en IS NULL`, { e: e.id, pid: d.paciente_id || null, pn: d.paciente_nombre || null });
  await registrarLog(0, 'pacs_puente_medidas', 'pacs', `Llegaron ${d.medidas.length} medidas del equipo «${x.eq?.nombre ?? d.estacion_ae}» a ${e.numero} (puente «${pu.nombre}»)`, p, { referencia: e.id });
  return { resultado: 'unidas', estudio: e.numero };
}

/** Las medidas del equipo de un estudio, para el informe. */
export async function medidasDe(estudioId: number): Promise<InformeEquipo[]> {
  const f = await sel<{ equipo: string | null; fecha: string; medidas: MedidaEquipo[] }>(`SELECT (SELECT q.nombre FROM pacs.equipos q WHERE q.id = m.equipo_id) AS equipo,
      to_char(m.creado_en, 'YYYY-MM-DD HH24:MI:SS') AS fecha, m.medidas FROM pacs.medidas_equipo m
    WHERE m.estudio_id = :e AND m.deleted_at IS NULL ORDER BY m.id`, { e: estudioId });
  return f.map((x) => ({ equipo: x.equipo ?? 'Equipo', fecha: x.fecha, medidas: Array.isArray(x.medidas) ? x.medidas : [] }));
}
