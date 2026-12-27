import { MODALIDAD_DICOM, fechaDicom, idPacienteDicom, nombreDicom, sexoDicom, type EstadoPuente, type ItemListaTrabajo, type ModalidadPacs } from '@ecovita/shared';
import { env } from '@/lib/env';
import { permitir } from '@/lib/limites';
import { ej, sel } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { registrarLog } from '../../perfil/registro';
import type { PuenteDb } from './clave';

/**
 * pacs-d1 · la lista de trabajo (Modality Worklist) que el puente consulta cada pocos segundos (D3: el estudio entra
 * al crearlo). Van los estudios «Solicitado» o «En proceso» de los últimos 7 días, con paciente y sin informe firmado.
 * PatientID = ID de Ecognia (D2) y AccessionNumber = número del estudio. Como trae datos de pacientes, cada puente deja
 * en la bitácora una consulta por hora (no cada sondeo, para no llenarla).
 */
interface FilaLista {
  numero: string; paciente_id: number; nombre: string; apellido: string; nacimiento: string | null; sexo: string | null;
  modalidad: string | null; procedimiento: string | null; ae_title: string | null; fecha: string; hora: string; urgente: boolean | null;
}

export async function listaTrabajo(pu: PuenteDb, p: Peticion): Promise<{ items: ItemListaTrabajo[] }> {
  const filas = await sel<FilaLista>(`SELECT e.numero_estudio AS numero, pa.id::int AS paciente_id, pa.nombre, pa.apellido, pa.fecha_nacimiento::text AS nacimiento,
      pa.sexo, e.modalidad, coalesce(nullif(e.tipo_estudio, ''), e.region_anatomica) AS procedimiento, eq.ae_title,
      to_char(coalesce(e.fecha_solicitud, e.creado_en) AT TIME ZONE 'America/Santo_Domingo', 'YYYYMMDD') AS fecha,
      to_char(coalesce(e.fecha_solicitud, e.creado_en) AT TIME ZONE 'America/Santo_Domingo', 'HH24MISS') AS hora, e.urgente
    FROM pacs.estudios e JOIN clinico.pacientes pa ON pa.id = e.paciente_id AND pa.deleted_at IS NULL
    LEFT JOIN pacs.equipos eq ON eq.id = e.equipo_id AND eq.deleted_at IS NULL AND eq.activo
    WHERE e.deleted_at IS NULL AND e.estado IN ('solicitado', 'en_proceso') AND coalesce(e.numero_estudio, '') <> ''
      AND coalesce(e.fecha_solicitud, e.creado_en) >= now() - interval '7 days'
      AND NOT EXISTS (SELECT 1 FROM pacs.informes i WHERE i.estudio_id = e.id AND i.deleted_at IS NULL AND i.estado_informe = 'final')
    ORDER BY e.urgente DESC NULLS LAST, coalesce(e.fecha_solicitud, e.creado_en) LIMIT 500`, {});
  if (await permitir(`pacs-lista-log:${pu.id}`, 1, 3600))
    await registrarLog(0, 'pacs_puente_lista', 'pacs', `El puente «${pu.nombre}» consultó la lista de trabajo (${filas.length} estudios)`, p, { referencia: pu.id });
  return {
    items: filas.map((f) => ({
      accession: f.numero, paciente_id: idPacienteDicom(f.paciente_id), paciente_nombre: nombreDicom(f.nombre, f.apellido ?? ''),
      fecha_nacimiento: fechaDicom(f.nacimiento), sexo: sexoDicom(f.sexo), modalidad: MODALIDAD_DICOM[(f.modalidad ?? 'OTR') as ModalidadPacs] ?? 'OT',
      procedimiento: (f.procedimiento ?? '').slice(0, 64), ae_title: f.ae_title ?? '', fecha: f.fecha, hora: f.hora, urgente: !!f.urgente,
    })),
  };
}

/** Latido del puente: versión, cola y errores. Los errores quedan en puente_eventos; el latido sin error solo actualiza. */
export async function estadoPuente(pu: PuenteDb, d: EstadoPuente) {
  const error = d.errores.length ? d.errores.join(' · ').slice(0, 500) : null;
  await ej(`UPDATE pacs.puentes SET version = nullif(:v, ''), cola = :c, ultimo_error = :e, cola_nube = :cn,
      ultima_subida_nube = CASE WHEN :hay THEN now() ELSE ultima_subida_nube END WHERE id = :id`,
  { v: d.version, c: d.cola, e: error, cn: d.cola_nube, hay: d.en_nube.length > 0, id: pu.id });
  for (const t of d.errores) await ej(`INSERT INTO pacs.puente_eventos (puente_id, tipo, detalle) VALUES (:id, 'error', :t)`, { id: pu.id, t });
  if (d.en_nube.length) { // pacs-d6b: lo que ya subió al visor avanzado
    await ej(`INSERT INTO pacs.nube_instancias (sop_instance_uid, study_instance_uid, puente_id)
      SELECT x->>'sop', x->>'study', :id FROM jsonb_array_elements(CAST(:l AS jsonb)) x ON CONFLICT (sop_instance_uid) DO NOTHING`,
    { id: pu.id, l: JSON.stringify(d.en_nube) });
  }
  // pacs-d6b: el puente sube los originales a la nube solo cuando Ecognia tiene el visor avanzado configurado
  const nube = env().VISOR_URL;
  return { ok: true, hora: new Date().toISOString(), nube: nube || null };
}
