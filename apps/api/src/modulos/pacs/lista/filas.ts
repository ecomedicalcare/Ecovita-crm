import type { EstadoInformePacs, FilaPacs } from '@ecovita/shared';
import { tituloEstudioPacs } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { EDAD, diasVigSql, nOrNull, nombreMed, s } from '../comun';
import { ladoDe } from '../estudio/candado';

/**
 * Columnas de una fila de la lista (pacsListaFilas del CRM): las del estudio, el paciente, quién lo realizó y su
 * informe (con quién lo firmó y los días de vigencia). La usan las dos vistas (por paciente y por estudio).
 */
type R = Record<string, unknown>;
/** El informe de un estudio (uno por estudio; LATERAL por si la copia trae duplicados). Alias `pi`. */
export const INFORME = `LEFT JOIN LATERAL (SELECT x.* FROM pacs.informes x WHERE x.estudio_id = pe.id AND x.deleted_at IS NULL ORDER BY x.id DESC LIMIT 1) pi ON true`;

export const sqlFilas = (meses: number, where: string, orden: string, limite = '') => `SELECT pe.id::int, pe.paciente_id::int AS pid, pe.numero_estudio,
    pe.modalidad, pe.tipo_estudio, coalesce(pe.region_anatomica, '') AS region, pe.lado, coalesce(pe.prioridad, 'normal') AS prioridad, coalesce(pe.urgente, false) AS urgente, pe.estado,
    to_char(pe.fecha_solicitud, 'YYYY-MM-DD HH24:MI:SS') AS sol, to_char(pe.fecha_realizacion, 'YYYY-MM-DD HH24:MI:SS') AS rea,
    to_char(pe.fecha_entrega, 'YYYY-MM-DD HH24:MI:SS') AS ent, coalesce(pe.total_imagenes, 0)::int AS imgs,
    p.nombre AS pn, coalesce(p.apellido, '') AS pa, coalesce(p.cedula, '') AS pc, coalesce(p.sexo, '') AS ps, ${EDAD} AS edad,
    coalesce(pe.medico_solicitante_texto, '') AS sol_txt,
    mi.id::int AS mi_id, ${nombreMed('mi')} AS mi_n, mi.sexo AS mi_sx, (SELECT me.nombre FROM clinico.especialidades me WHERE me.id = mi.especialidad_id) AS mi_esp,
    pi.estado_informe AS inf_e, to_char(pi.firmado_en, 'YYYY-MM-DD HH24:MI:SS') AS inf_f, coalesce(pi.version, 1)::int AS inf_v, ${diasVigSql(meses)} AS inf_d,
    EXISTS (SELECT 1 FROM pacs.criticos pc WHERE pc.estudio_id = pe.id AND pc.avisado_en IS NULL AND pc.deleted_at IS NULL) AS crit,
    pi.medico_firmante_id::int AS mf_id, ${nombreMed('mf')} AS mf_n, mf.sexo AS mf_sx
  FROM pacs.estudios pe JOIN clinico.pacientes p ON p.id = pe.paciente_id
  LEFT JOIN clinico.medicos mi ON mi.id = pe.medico_interpreta_id
  ${INFORME}
  LEFT JOIN clinico.medicos mf ON mf.id = pi.medico_firmante_id
  WHERE ${where} ORDER BY ${orden} ${limite}`;

export function aFila(r: R): FilaPacs {
  return {
    id: Number(r.id), paciente_id: Number(r.pid), numero: s(r.numero_estudio), modalidad: (s(r.modalidad) || 'OTR') as FilaPacs['modalidad'],
    tipo: tituloEstudioPacs(s(r.tipo_estudio)), region: s(r.region), lado: ladoDe(r.lado), prioridad: s(r.prioridad) as FilaPacs['prioridad'], urgente: !!r.urgente,
    estado: s(r.estado) as FilaPacs['estado'], solicitado: s(r.sol), realizado: (r.rea as string) ?? null, entregado: (r.ent as string) ?? null, imagenes: Number(r.imgs) || 0,
    paciente: { nombre: s(r.pn), apellido: s(r.pa), cedula: s(r.pc), sexo: s(r.ps), edad: nOrNull(r.edad) },
    solicitante: s(r.sol_txt), critico: !!r.crit,
    interpreta: r.mi_id ? { id: Number(r.mi_id), nombre: s(r.mi_n), sexo: (r.mi_sx as string) ?? null, esp: s(r.mi_esp) } : null,
    informe: r.inf_e ? { estado: s(r.inf_e) as EstadoInformePacs, firmado: (r.inf_f as string) ?? null, version: Number(r.inf_v) || 1, dias: nOrNull(r.inf_d),
      firmante: (r.mf_n as string) ?? null, firmante_sexo: (r.mf_sx as string) ?? null, firmante_id: nOrNull(r.mf_id) } : null,
  };
}

export async function filas(meses: number, where: string, p: Record<string, unknown>, orden: string, limite = ''): Promise<FilaPacs[]> {
  return (await sel<R>(sqlFilas(meses, where, orden, limite), p)).map(aFila);
}
