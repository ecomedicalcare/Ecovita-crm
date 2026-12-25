import { CLAVES_VITALES, type ClaveVital, type MedicoFirmante, type MedicoNota, type OrigenNota, type OrigenNotaInfo, type VitalesValores } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { comoDataUri } from '../docmed/archivo';
import { edadTexto, err, nn, s } from './comun';

/**
 * El origen de una nota (docs/plan-flujo-clinico.md, F1): una Evaluación médica o una Consulta de Historia clínica, con su
 * paciente; y los médicos que pueden firmar.
 */
type Fila = Record<string, unknown>;
const PAC = `p.id::int AS pid, trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS pn, coalesce(p.sexo, '') AS ps, p.fecha_nacimiento::text AS pfn,
  coalesce(nullif(p.cedula, ''), p.pasaporte, '') AS pdoc`;

/** Con `borrado`, el origen que está en la papelera también se lee (sus notas siguen en el expediente), con estado «eliminado». */
export async function origenNota(origen: OrigenNota, id: number, borrado = false): Promise<OrigenNotaInfo> {
  const r = origen === 'evaluacion'
    ? await uno<Fila>(`SELECT e.id::int, e.codigo, CASE WHEN e.deleted_at IS NOT NULL THEN 'eliminado' ELSE e.estado END AS estado, to_char(coalesce(e.firmado_en, e.creado_en) AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS f,
        (SELECT h.id::int FROM clinico.historias_clinicas h WHERE h.paciente_id = p.id AND h.deleted_at IS NULL LIMIT 1) AS hid, ${PAC}
      FROM clinico.evaluaciones e JOIN clinico.pacientes p ON p.id = e.paciente_id WHERE e.id = :id ${borrado ? '' : 'AND e.deleted_at IS NULL'}`, { id })
    : await uno<Fila>(`SELECT c.id::int, 'CONS-' || c.id AS codigo, CASE WHEN c.deleted_at IS NOT NULL THEN 'eliminado' ELSE coalesce(c.estado, '') END AS estado,
        to_char(coalesce(c.fecha_consulta, c.creado_en) AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS f, h.id::int AS hid, ${PAC}
      FROM clinico.hc_consultas c JOIN clinico.historias_clinicas h ON h.id = c.historia_clinica_id ${borrado ? '' : 'AND h.deleted_at IS NULL'}
      JOIN clinico.pacientes p ON p.id = h.paciente_id WHERE c.id = :id ${borrado ? '' : 'AND c.deleted_at IS NULL'}`, { id });
  if (!r) throw err(origen === 'evaluacion' ? 'La evaluación no existe o fue eliminada.' : 'La consulta no existe.', 404, 'no_encontrado');
  return { origen, id: Number(r.id), codigo: s(r.codigo), estado: s(r.estado), fecha: s(r.f), historia_id: nn(r.hid),
    paciente: { id: Number(r.pid), nombre: s(r.pn), edad: edadTexto((r.pfn as string) ?? null, null), sexo: s(r.ps), documento: s(r.pdoc) } };
}
/** ¿Se pueden crear notas? La evaluación debe estar finalizada; la consulta, cerrada (firmada). */
export const origenAbierto = (o: OrigenNotaInfo) => (o.origen === 'evaluacion' ? o.estado === 'finalizado' : o.estado === 'cerrada');

const MED = `m.id::int, m.nombre, coalesce(m.apellido, '') AS ap, coalesce(m.sexo, '') AS sx, coalesce(esp.nombre, '') AS esp, coalesce(m.subespecialidad, '') AS sub,
  coalesce(m.exequatur, '') AS exe, coalesce(m.cmd, '') AS cmd, coalesce(m.cedula, '') AS ced`;
const aMedico = (m: Fila): MedicoNota => ({ id: Number(m.id), titulo: s(m.sx) === 'F' ? 'Dra.' : 'Dr.', nombre: `${s(m.nombre)} ${s(m.ap)}`.trim(), especialidad: s(m.esp), subespecialidad: s(m.sub),
  exequatur: s(m.exe), cmd: s(m.cmd), cedula: s(m.ced) });

/** Médicos activos que pueden firmar, sin su firma ni su sello (esos solo viajan para el elegido). */
export async function medicosNota(): Promise<MedicoNota[]> {
  return (await sel<Fila>(`SELECT ${MED} FROM clinico.medicos m LEFT JOIN clinico.especialidades esp ON esp.id = m.especialidad_id
    WHERE m.deleted_at IS NULL AND coalesce(m.activo, true) ORDER BY m.apellido, m.nombre LIMIT 200`)).map(aMedico);
}
/** La tarjeta de un médico con su firma y su sello. También el que ya no está activo: firmó notas que siguen leyéndose. */
export async function medicoFirmante(id: number): Promise<MedicoFirmante> {
  const m = await uno<Fila>(`SELECT ${MED}, m.firma, m.sello, coalesce(m.sello_forma, 'circular') AS sf FROM clinico.medicos m
    LEFT JOIN clinico.especialidades esp ON esp.id = m.especialidad_id WHERE m.id = :id`, { id });
  if (!m) throw err('Médico no encontrado.', 404, 'no_encontrado');
  const [firma, sello] = await Promise.all([comoDataUri(s(m.firma) || `uploads/firmas/medico_${id}.png`).catch(() => null), comoDataUri(s(m.sello) || `uploads/sellos/sello_${id}.png`).catch(() => null)]);
  return { ...aMedico(m), firma, sello, sello_forma: s(m.sf) };
}

export const vitalesDe = (r: Fila): VitalesValores => Object.fromEntries(CLAVES_VITALES.map((k) => [k, nn(r[k])])) as Record<ClaveVital, number | null>;
