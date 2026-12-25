import type { CitaMedico, ConsultaMedico, PacienteMedico, PaginaMedicos } from '@ecovita/shared';
import { TIPOS_CONSULTA_HC } from '@ecovita/shared';
import { F } from '../pacientes/ficha';
import { hayColumna, hayTabla, sel, uno } from '../pacientes/filtros';
import { edadTxt, fechaOk } from '../pacientes/impresion/util';
import { nombreDe, nulo, sqlPacientes, txt, vivo } from './comun';

/** Pacientes atendidos, consultas y agenda de un médico (accion=pacientes / consultas / agenda). */
const n = (v: unknown) => Number(v) || 0;
const pag = <T>(rows: T[], total: number, page: number, por: number): PaginaMedicos<T> => {
  const pages = Math.max(1, Math.ceil(total / por));
  const off = (Math.min(page, pages) - 1) * por;
  return { rows, total, page: Math.min(page, pages), pages, desde: total ? off + 1 : 0, hasta: off + rows.length };
};
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export async function pacientes(id: number, q: string, page: number): Promise<PaginaMedicos<PacienteMedico>> {
  const por = 12;
  const r: Record<string, unknown> = { id };
  let w = '';
  if (q) (r.q = like(q)), (w = " WHERE (sistema.sin_tildes(concat_ws(' ', p.nombre, p.apellido)) LIKE sistema.sin_tildes(:q) OR p.cedula ILIKE :q OR p.codigo ILIKE :q)");
  const base = `FROM (SELECT pid, MAX(fecha) AS ultima, MIN(fecha) AS primera, SUM(cons) AS n_cons, SUM(cit) AS n_cit FROM (${await sqlPacientes()}) x WHERE x.mid = :id GROUP BY pid) a
                JOIN clinico.pacientes p ON p.id = a.pid LEFT JOIN clinico.historias_clinicas hc ON hc.id = (SELECT MIN(id) FROM clinico.historias_clinicas WHERE paciente_id = p.id)${w}`;
  const total = n((await uno<{ n: number }>(`SELECT COUNT(*) AS n ${base}`, r))?.n);
  const pages = Math.max(1, Math.ceil(total / por));
  const off = (Math.min(Math.max(1, page), pages) - 1) * por;
  const cons = await hayTabla('clinico.hc_consultas');
  const vu = cons ? (await vivo('clinico.hc_consultas', 'u')) : '';
  const alg = (await hayTabla('clinico.hc_alergias')) && (await hayColumna('clinico.hc_alergias', 'severidad'));
  const filas = await sel<Record<string, unknown>>(
    `SELECT p.id, p.codigo, p.nombre, p.apellido, p.sexo, to_char(p.fecha_nacimiento, 'YYYY-MM-DD') AS fn, p.cedula, p.telefono, p.foto, hc.id AS hc_id, hc.numero_expediente,
            ${F('a.ultima')} AS ultima, ${F('a.primera')} AS primera, a.n_cons, a.n_cit
            ${cons ? `, (SELECT CONCAT_WS('|', COALESCE(u.diagnostico_cie10,''), COALESCE(u.diagnostico_nombre,''), COALESCE(to_char(u.proximo_control,'YYYY-MM-DD'),'')) FROM clinico.hc_consultas u
                       WHERE u.historia_clinica_id = hc.id AND u.medico_id = :id${vu} ORDER BY u.fecha_consulta DESC LIMIT 1) AS ult` : ''}
            ${alg ? ", (SELECT COUNT(*) FROM clinico.hc_alergias al WHERE al.historia_clinica_id = hc.id AND al.severidad IN ('severa','anafilaxia')) AS alerg" : ''}
       ${base} ORDER BY a.ultima DESC LIMIT ${por} OFFSET ${off}`, r);
  const rows = filas.map((x): PacienteMedico => {
    const [c10 = '', dx = '', pc = ''] = txt(x.ult).split('|');
    return {
      id: n(x.id), codigo: nulo(x.codigo), nombre: nombreDe(x), sexo: nulo(x.sexo), edad: edadTxt(fechaOk(x.fn)), documento: nulo(x.cedula), telefono: nulo(x.telefono),
      foto: nulo(x.foto), hcId: n(x.hc_id) || null, expediente: nulo(x.numero_expediente), ultima: nulo(x.ultima), primera: nulo(x.primera), consultas: n(x.n_cons), citas: n(x.n_cit),
      alergia: n(x.alerg) > 0, dx: dx ? { cie10: c10 || null, nombre: dx } : null, proximoControl: pc || null,
    };
  });
  return pag(rows, total, page, por);
}

export async function consultas(id: number, periodo: string, estado: string, page: number): Promise<PaginaMedicos<ConsultaMedico>> {
  if (!(await hayTabla('clinico.hc_consultas'))) return pag([], 0, 1, 15);
  const por = 15;
  let w = `c.medico_id = :id${await vivo('clinico.hc_consultas', 'c')}`;
  if (periodo === 'hoy') w += ' AND c.fecha_consulta::date = current_date';
  else if (periodo === 'semana') w += ' AND c.fecha_consulta >= current_date - 7';
  else if (periodo === 'mes') w += ' AND c.fecha_consulta >= current_date - 30';
  if (estado === 'borrador' && (await hayColumna('clinico.hc_consultas', 'estado'))) w += " AND c.estado = 'borrador'";
  const sv = await hayTabla('clinico.hc_signos_vitales');
  const base = `FROM clinico.hc_consultas c JOIN clinico.historias_clinicas hc ON hc.id = c.historia_clinica_id JOIN clinico.pacientes p ON p.id = hc.paciente_id ${sv ? 'LEFT JOIN clinico.hc_signos_vitales sv ON sv.consulta_id = c.id' : ''} WHERE ${w}`;
  const total = n((await uno<{ n: number }>(`SELECT COUNT(*) AS n ${base}`, { id }))?.n);
  const pages = Math.max(1, Math.ceil(total / por));
  const off = (Math.min(Math.max(1, page), pages) - 1) * por;
  const sc = async (c: string) => (sv && (await hayColumna('clinico.hc_signos_vitales', c)) ? `sv.${c}` : 'NULL');
  const filas = await sel<Record<string, unknown>>(
    `SELECT c.id, ${F('c.fecha_consulta')} AS fecha, c.tipo_consulta, ${(await hayColumna('clinico.hc_consultas', 'estado')) ? 'c.estado' : "'cerrada'"} AS estado, c.motivo_consulta,
            c.diagnostico_cie10, c.diagnostico_nombre, to_char(c.proximo_control, 'YYYY-MM-DD') AS pc, c.historia_clinica_id AS hc_id, p.id AS pid, p.nombre, p.apellido,
            to_char(p.fecha_nacimiento, 'YYYY-MM-DD') AS fn, ${await sc('presion_sistolica')} AS pas, ${await sc('presion_diastolica')} AS pad, ${await sc('imc')} AS imc
       ${base} ORDER BY c.fecha_consulta DESC, c.id DESC LIMIT ${por} OFFSET ${off}`, { id });
  const rows = filas.map((c): ConsultaMedico => ({
    id: n(c.id), fecha: nulo(c.fecha), tipo: TIPOS_CONSULTA_HC[txt(c.tipo_consulta)] ? txt(c.tipo_consulta) : 'consulta', estado: txt(c.estado), motivo: nulo(c.motivo_consulta),
    cie10: nulo(c.diagnostico_cie10), dx: nulo(c.diagnostico_nombre), proximoControl: nulo(c.pc), hcId: n(c.hc_id), pacienteId: n(c.pid), paciente: nombreDe(c),
    edad: edadTxt(fechaOk(c.fn)), pa: c.pas ? `${n(c.pas)}/${n(c.pad)}` : null, imc: c.imc === null || c.imc === undefined ? null : Number(c.imc),
  }));
  return pag(rows, total, page, por);
}

export async function agenda(id: number, desde: string, hasta: string): Promise<CitaMedico[]> {
  if (!(await hayColumna('agenda.citas', 'medico_id'))) return [];
  const tel = (await hayColumna('agenda.citas', 'telefono')) ? 'ci.telefono' : 'NULL';
  return (await sel<Record<string, unknown>>(
    `SELECT ci.id, ci.paciente_id, ci.nombre, ${F('ci.fecha')} AS fecha, ci.estado, ci.estudio, ${tel} AS telefono, hc.id AS hc_id
       FROM agenda.citas ci LEFT JOIN clinico.historias_clinicas hc ON hc.id = (SELECT MIN(id) FROM clinico.historias_clinicas WHERE paciente_id = ci.paciente_id)
      WHERE ci.deleted_at IS NULL AND ci.medico_id = :id AND ci.fecha::date BETWEEN :desde AND :hasta ORDER BY ci.fecha`, { id, desde, hasta },
  )).map((c) => ({ id: n(c.id), pacienteId: n(c.paciente_id) || null, nombre: txt(c.nombre) || 'Paciente', fecha: txt(c.fecha), estado: txt(c.estado), estudio: nulo(c.estudio), telefono: nulo(c.telefono), hcId: n(c.hc_id) || null }));
}
