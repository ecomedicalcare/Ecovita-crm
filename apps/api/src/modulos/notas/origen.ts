import { CLAVES_VITALES, type ClaveVital, type MedicoNota, type OrigenNota, type OrigenNotaInfo, type VitalesValores } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { comoDataUri } from '../docmed/archivo';
import { edadTexto, err, nn, s } from './comun';

/**
 * El origen de una nota (docs/plan-flujo-clinico.md, F1): una Evaluación médica o una Consulta de Historia clínica, con su
 * paciente; y los médicos que pueden firmar (activos, con su firma y sello incrustados para la tarjeta y el PDF).
 */
type Fila = Record<string, unknown>;
const PAC = `p.id::int AS pid, trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS pn, coalesce(p.sexo, '') AS ps, p.fecha_nacimiento::text AS pfn,
  coalesce(nullif(p.cedula, ''), p.pasaporte, '') AS pdoc`;

export async function origenNota(origen: OrigenNota, id: number): Promise<OrigenNotaInfo> {
  const r = origen === 'evaluacion'
    ? await uno<Fila>(`SELECT e.id::int, e.codigo, e.estado, to_char(coalesce(e.firmado_en, e.creado_en), 'YYYY-MM-DD') AS f,
        (SELECT h.id::int FROM clinico.historias_clinicas h WHERE h.paciente_id = p.id AND h.deleted_at IS NULL LIMIT 1) AS hid, ${PAC}
      FROM clinico.evaluaciones e JOIN clinico.pacientes p ON p.id = e.paciente_id WHERE e.id = :id AND e.deleted_at IS NULL`, { id })
    : await uno<Fila>(`SELECT c.id::int, 'CONS-' || c.id AS codigo, coalesce(c.estado, '') AS estado,
        to_char(coalesce(c.fecha_consulta, c.creado_en) AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS f, h.id::int AS hid, ${PAC}
      FROM clinico.hc_consultas c JOIN clinico.historias_clinicas h ON h.id = c.historia_clinica_id AND h.deleted_at IS NULL
      JOIN clinico.pacientes p ON p.id = h.paciente_id WHERE c.id = :id`, { id });
  if (!r) throw err(origen === 'evaluacion' ? 'La evaluación no existe o fue eliminada.' : 'La consulta no existe.', 404, 'no_encontrado');
  return { origen, id: Number(r.id), codigo: s(r.codigo), estado: s(r.estado), fecha: s(r.f), historia_id: nn(r.hid),
    paciente: { id: Number(r.pid), nombre: s(r.pn), edad: edadTexto((r.pfn as string) ?? null, null), sexo: s(r.ps), documento: s(r.pdoc) } };
}
/** ¿Se pueden crear notas? La evaluación debe estar finalizada; la consulta, cerrada (firmada). */
export const origenAbierto = (o: OrigenNotaInfo) => (o.origen === 'evaluacion' ? o.estado === 'finalizado' : o.estado === 'cerrada');

/** Médicos activos que pueden firmar (neListaMedicos), con firma y sello. */
export async function medicosNota(): Promise<MedicoNota[]> {
  const f = await sel<Fila>(`SELECT m.id::int, m.nombre, coalesce(m.apellido, '') AS ap, coalesce(m.sexo, '') AS sx, coalesce(esp.nombre, '') AS esp,
      coalesce(m.subespecialidad, '') AS sub, coalesce(m.exequatur, '') AS exe, coalesce(m.cmd, '') AS cmd, coalesce(m.cedula, '') AS ced,
      m.firma, m.sello, coalesce(m.sello_forma, 'circular') AS sf
    FROM clinico.medicos m LEFT JOIN clinico.especialidades esp ON esp.id = m.especialidad_id
    WHERE m.deleted_at IS NULL AND coalesce(m.activo, true) ORDER BY m.apellido, m.nombre LIMIT 200`);
  return Promise.all(f.map(async (m): Promise<MedicoNota> => {
    const id = Number(m.id);
    const [firma, sello] = await Promise.all([comoDataUri(s(m.firma) || `uploads/firmas/medico_${id}.png`).catch(() => null), comoDataUri(s(m.sello) || `uploads/sellos/sello_${id}.png`).catch(() => null)]);
    return { id, titulo: s(m.sx) === 'F' ? 'Dra.' : 'Dr.', nombre: `${s(m.nombre)} ${s(m.ap)}`.trim(), especialidad: s(m.esp), subespecialidad: s(m.sub),
      exequatur: s(m.exe), cmd: s(m.cmd), cedula: s(m.ced), firma, sello, sello_forma: s(m.sf) };
  }));
}

export const vitalesDe = (r: Fila): VitalesValores => Object.fromEntries(CLAVES_VITALES.map((k) => [k, nn(r[k])])) as Record<ClaveVital, number | null>;
