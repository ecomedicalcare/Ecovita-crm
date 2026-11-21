import { ENFERMEDADES_RS, type EvalRs, type FiltrosRs } from '@ecovita/shared';
import { sel } from '@/lib/pg';

/**
 * Las evaluaciones del reporte (O1/O6): una sola consulta con solo las columnas que el reporte usa. Corrige del CRM:
 * solo firmadas por defecto y las anuladas nunca (P1); una persona = su última evaluación del período, salvo «todas»
 * (P2); la edad se filtra en SQL y quien no tiene fecha de nacimiento no pasa el filtro de edad (P3); la fecha es la de
 * la firma (P4); la aptitud es la de la evaluación (P7).
 */
type Fila = Record<string, unknown>;
const EST = ['hemograma', 'glicemia', 'orina', 'urea', 'creatinina', 'tgo', 'tgp', 'lipidico', 'tiroideo', 'serologias', 'rx_torax', 'ecg', 'ecografia', 'tipificacion'];
const TOX = ['est_tox_panel5', 'est_tox_thc', 'est_tox_coc', 'est_tox_amp', 'est_tox_opi', 'est_tox_pcp'];
const FECHA = `(coalesce(e.firmado_en, e.creado_en) AT TIME ZONE 'America/Santo_Domingo')::date`;

export function whereRs(f: FiltrosRs) {
  const w = ['e.deleted_at IS NULL', "e.estado <> 'anulado'"], p: Record<string, unknown> = {};
  w.push(f.estado === 'todos' ? "e.estado IN ('finalizado', 'borrador')" : 'e.estado = :estado');
  if (f.estado !== 'todos') p.estado = f.estado;
  if (f.empresa > 0) { w.push('e.empresa_id = :emp'); p.emp = f.empresa; }
  if (f.desde) { w.push(`${FECHA} >= :desde::date`); p.desde = f.desde; }
  if (f.hasta) { w.push(`${FECHA} <= :hasta::date`); p.hasta = f.hasta; }
  if (f.sexo) { w.push('upper(p.sexo) = :sexo'); p.sexo = f.sexo; }
  if (f.edad_desde > 0) { w.push('date_part(\'year\', age(p.fecha_nacimiento)) >= :ed'); p.ed = f.edad_desde; }
  if (f.edad_hasta > 0) { w.push('date_part(\'year\', age(p.fecha_nacimiento)) <= :eh'); p.eh = f.edad_hasta; }
  return { where: w.join(' AND '), p };
}

const COLS = [
  'e.id::int', 'e.codigo', 'e.paciente_id::int', 'p.nombre', "coalesce(p.apellido, '') AS apellido", "upper(coalesce(p.sexo, '')) AS sexo",
  'CASE WHEN p.fecha_nacimiento IS NULL THEN NULL ELSE date_part(\'year\', age(p.fecha_nacimiento))::int END AS edad',
  "coalesce(nullif(emp.nombre_comercial, ''), emp.nombre) AS empresa", 'e.empresa_id::int', 'e.estado', `to_char(${FECHA}, 'YYYY-MM-DD') AS fecha`,
  ...ENFERMEDADES_RS.map(([k]) => `e.${k}`), 'e.sv_presion_sistolica', 'e.sv_presion_diastolica', 'e.sv_imc', 'e.medicamentos_actuales',
  'e.epi_tabaquismo', 'e.epi_tabaquismo_desc', 'e.epi_alcoholismo', 'e.epi_alcoholismo_desc', 'e.epi_drogas', 'e.epi_drogas_desc', 'e.epi_actividad_fisica',
  ...EST.flatMap((k) => [`e.est_${k}`, `e.est_${k}_resultado`]), ...TOX, 'e.est_tox_panel5_resultado', 'e.pruebas', 'e.diagnosticos', 'e.post', 'e.aptitud', 'e.aut_estudios', 'e.aut_aptitud', 'e.aut_no_autoriza',
].join(', ');

const s = (v: unknown) => (v == null ? '' : String(v));
const n = (v: unknown) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const o = (v: unknown): Fila => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Fila) : {});

/** Resultado de un estudio: el escrito o, si no, el de las pruebas de la evaluación (laboratorio y rayos X). */
function resultado(r: Fila, k: string): string {
  const escrito = s(r[`est_${k}_resultado`]).trim();
  if (escrito) return escrito;
  const pr = o(r.pruebas), lab = o(o(pr.lab).valores), rx = o(pr.rx);
  const valor = { glicemia: lab.glicemia, lipidico: lab.colesterol, hemograma: lab.hemoglobina, creatinina: lab.creatinina }[k as 'glicemia'];
  if (valor != null && valor !== '') return String(valor);
  if (k === 'rx_torax' && (s(rx.resultado) || s(rx.hallazgos))) return s(rx.resultado) || s(rx.hallazgos);
  return '';
}

function aEval(r: Fila): EvalRs {
  const estudios: EvalRs['estudios'] = Object.fromEntries(EST.map((k) => [`est_${k}`, { pedido: r[`est_${k}`] === true, resultado: resultado(r, k) }]));
  estudios.est_tox = { pedido: TOX.some((k) => r[k] === true), resultado: s(r.est_tox_panel5_resultado) };
  const dx = Array.isArray(r.diagnosticos) ? (r.diagnosticos as Fila[]) : [];
  const post = o(r.post);
  return {
    id: Number(r.id), codigo: s(r.codigo), paciente_id: Number(r.paciente_id), nombre: s(r.nombre), apellido: s(r.apellido), sexo: s(r.sexo), edad: n(r.edad),
    empresa: r.empresa ? s(r.empresa) : null, empresa_id: n(r.empresa_id), estado: s(r.estado), fecha: s(r.fecha),
    ant: Object.fromEntries(ENFERMEDADES_RS.map(([k]) => [k, r[k] === true])), pas: n(r.sv_presion_sistolica), pad: n(r.sv_presion_diastolica), imc: n(r.sv_imc),
    medicamentos: s(r.medicamentos_actuales),
    habitos: { tabaco: { si: r.epi_tabaquismo === true, detalle: s(r.epi_tabaquismo_desc) }, alcohol: { si: r.epi_alcoholismo === true, detalle: s(r.epi_alcoholismo_desc) },
      drogas: { si: r.epi_drogas === true, detalle: s(r.epi_drogas_desc) } },
    actividad: s(r.epi_actividad_fisica), estudios,
    diagnosticos: dx.map((d) => ({ codigo: s(d.codigo), nombre: s(d.nombre) })).filter((d) => d.codigo || d.nombre),
    recomendados: Array.isArray(post.estudios) ? (post.estudios as unknown[]).map(s).filter(Boolean) : [], aptitud: r.aptitud ? s(r.aptitud) : null,
    aut: { estudios: r.aut_estudios === true, aptitud: r.aut_aptitud === true, no: r.aut_no_autoriza === true },
  };
}

/** Evaluaciones del filtro, de la más reciente a la más vieja. */
export async function evaluacionesRs(f: FiltrosRs): Promise<EvalRs[]> {
  const { where, p } = whereRs(f);
  const base = `FROM clinico.evaluaciones e JOIN clinico.pacientes p ON p.id = e.paciente_id AND p.deleted_at IS NULL
    LEFT JOIN ocupacional.empresas emp ON emp.id = e.empresa_id WHERE ${where}`;
  const sql = f.todas
    ? `SELECT ${COLS} ${base} ORDER BY coalesce(e.firmado_en, e.creado_en) DESC, e.id DESC`
    : `SELECT * FROM (SELECT DISTINCT ON (e.paciente_id) ${COLS}, coalesce(e.firmado_en, e.creado_en) AS f_ord ${base}
        ORDER BY e.paciente_id, coalesce(e.firmado_en, e.creado_en) DESC, e.id DESC) u ORDER BY u.f_ord DESC, u.id DESC`;
  return (await sel<Fila>(sql, p)).map(aEval);
}
