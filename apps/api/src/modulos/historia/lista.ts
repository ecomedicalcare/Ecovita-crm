import { CONDICIONES_PERSONALES, type FilaHc, type ListaHc, type PacienteHcBusqueda } from '@ecovita/shared';
import { num, sel, uno } from '@/lib/pg';
import { nombreMed, type Quien } from './comun';
import { edadTxt, fechaSql, hoyRd } from './util';

/**
 * Expedientes con filtros (accion=listar): todos | mios | borradores | control | alergias | sin_consulta, búsqueda por
 * paciente, cédula, expediente, teléfono o diagnóstico, médico y orden; 12 por página con el conteo de cada filtro. Y el
 * buscador de pacientes (con o sin historia) para crear / atender (accion=pacientes).
 */
const POR_PAG = 12;
const V = 'deleted_at IS NULL';
const ORDEN: Record<string, string> = {
  reciente: 'coalesce(ult.fecha_consulta, hc.creado_en) DESC', nombre: 'p.apellido ASC, p.nombre ASC',
  control: 'ult.proximo_control ASC NULLS LAST', nuevo: 'hc.creado_en DESC',
};
const SEV = [null, 'leve', 'moderada', 'severa', 'anafilaxia'];

export async function listar(q: Quien, f: { filtro: string; q: string; medico: number; orden: string; p: number }): Promise<ListaHc> {
  const med = q.med?.id ?? 0;
  const r: Record<string, unknown> = { uid: q.uid, med, en7: new Date(Date.now() + 7 * 86400_000 - 4 * 3600_000).toISOString().slice(0, 10) };
  const W = [`hc.${V}`, `p.${V}`];
  if (f.q) {
    r.like = `%${f.q.replace(/[\\%_]/g, '\\$&')}%`;
    r.pre = `${f.q.replace(/[\\%_]/g, '\\$&')}%`;
    const dig = f.q.replace(/\D/g, '');
    if (dig) r.dig = `%${dig}%`;
    W.push(`(sistema.sin_tildes(concat_ws(' ', p.nombre, p.apellido)) LIKE sistema.sin_tildes(:like) OR sistema.sin_tildes(concat_ws(' ', p.apellido, p.nombre)) LIKE sistema.sin_tildes(:like)
      OR p.codigo ILIKE :like OR hc.numero_expediente ILIKE :like OR p.pasaporte ILIKE :like OR p.telefono ILIKE :like${dig ? " OR replace(p.cedula,'-','') LIKE :dig" : ''}
      OR EXISTS (SELECT 1 FROM clinico.hc_consultas qx WHERE qx.historia_clinica_id = hc.id AND qx.${V} AND (qx.diagnostico_nombre ILIKE :like OR qx.diagnostico_cie10 ILIKE :pre)))`);
  }
  if (f.medico) (W.push(`EXISTS (SELECT 1 FROM clinico.hc_consultas mx WHERE mx.historia_clinica_id = hc.id AND mx.${V} AND mx.medico_id = :mf)`), (r.mf = f.medico));
  const MIOS = `(EXISTS (SELECT 1 FROM clinico.hc_consultas my WHERE my.historia_clinica_id = hc.id AND my.${V} AND (my.creado_por = :uid OR (:med > 0 AND my.medico_id = :med)))
    OR (:med > 0 AND EXISTS (SELECT 1 FROM agenda.citas cy WHERE cy.paciente_id = p.id AND cy.medico_id = :med AND cy.${V})))`;
  const F: Record<string, string> = {
    mios: MIOS,
    borradores: `EXISTS (SELECT 1 FROM clinico.hc_consultas bx WHERE bx.historia_clinica_id = hc.id AND bx.${V} AND bx.estado = 'borrador')`,
    control: '(ult.proximo_control IS NOT NULL AND ult.proximo_control <= :en7::date)',
    alergias: `EXISTS (SELECT 1 FROM clinico.hc_alergias ax WHERE ax.historia_clinica_id = hc.id AND ax.${V})`,
    sin_consulta: `NOT EXISTS (SELECT 1 FROM clinico.hc_consultas sx WHERE sx.historia_clinica_id = hc.id AND sx.${V})`,
  };
  const JOIN = `FROM clinico.historias_clinicas hc JOIN clinico.pacientes p ON p.id = hc.paciente_id
    LEFT JOIN LATERAL (SELECT u.id, u.fecha_consulta, u.diagnostico_cie10, u.diagnostico_nombre, u.estado, u.proximo_control, u.tipo_consulta, u.medico_id
                         FROM clinico.hc_consultas u WHERE u.historia_clinica_id = hc.id AND u.${V} ORDER BY u.fecha_consulta DESC, u.id DESC LIMIT 1) ult ON true`;
  const base = W.join(' AND ');
  const cnt = (await uno<Record<string, number>>(
    `SELECT count(*) AS todos, ${Object.entries(F).map(([k, c]) => `count(*) FILTER (WHERE ${c}) AS ${k}`).join(', ')} ${JOIN} WHERE ${base}`, r)) ?? {};
  const where = base + (F[f.filtro] ? ` AND ${F[f.filtro]}` : '');
  const total = await num(`SELECT count(*) ${JOIN} WHERE ${where}`, r);
  const pages = Math.max(1, Math.ceil(total / POR_PAG));
  const page = Math.min(Math.max(1, f.p), pages);
  const off = (page - 1) * POR_PAG;
  const rows = await sel<Record<string, unknown>>(
    `SELECT hc.id AS hc_id, hc.numero_expediente, hc.tipo_sangre, hc.seguro_medico, ${fechaSql('hc.creado_en')} AS hc_creada,
            p.id AS pid, p.codigo, p.nombre, p.apellido, p.sexo, p.cedula, p.pasaporte, p.fecha_nacimiento, p.telefono, p.foto,
            ult.id AS ult_id, ${fechaSql('ult.fecha_consulta')} AS ult_fecha, ult.diagnostico_cie10 AS ult_cie, ult.diagnostico_nombre AS ult_dx, ult.estado AS ult_estado,
            ult.proximo_control, ult.tipo_consulta AS ult_tipo, mu.nombre AS m_nombre, mu.apellido AS m_apellido,
            (SELECT count(*) FROM clinico.hc_consultas nc WHERE nc.historia_clinica_id = hc.id AND nc.${V} AND nc.estado = 'cerrada') AS n_consultas,
            (SELECT count(*) FROM clinico.hc_consultas nb WHERE nb.historia_clinica_id = hc.id AND nb.${V} AND nb.estado = 'borrador') AS n_borradores,
            (SELECT max(array_position(ARRAY['leve','moderada','severa','anafilaxia'], a.severidad::text)) FROM clinico.hc_alergias a WHERE a.historia_clinica_id = hc.id AND a.${V}) AS alerg_max,
            (SELECT count(*) FROM clinico.hc_alergias a2 WHERE a2.historia_clinica_id = hc.id AND a2.${V}) AS n_alergias,
            (SELECT count(*) FROM clinico.hc_tratamientos t WHERE t.historia_clinica_id = hc.id AND t.activo AND t.${V}) AS n_meds,
            ${Object.keys(CONDICIONES_PERSONALES).map((k) => `ap.${k}`).join(', ')}
       ${JOIN}
       LEFT JOIN clinico.medicos mu ON mu.id = ult.medico_id
       LEFT JOIN clinico.hc_antecedentes_personales ap ON ap.historia_clinica_id = hc.id AND ap.${V}
      WHERE ${where} ORDER BY ${ORDEN[f.orden] ?? ORDEN.reciente} LIMIT ${POR_PAG} OFFSET ${off}`, r);
  const hoy = hoyRd();
  const out = rows.map((x): FilaHc => ({
    hc_id: Number(x.hc_id), pid: Number(x.pid), expediente: String(x.numero_expediente ?? ''), codigo: (x.codigo as string) ?? null,
    nombre: String(x.nombre ?? ''), apellido: String(x.apellido ?? ''), sexo: (x.sexo as string) ?? null, edad: edadTxt(x.fecha_nacimiento as string),
    documento: String(x.cedula || x.pasaporte || ''), telefono: (x.telefono as string) ?? null, foto: (x.foto as string) ?? null,
    tipo_sangre: x.tipo_sangre && x.tipo_sangre !== 'Desconocido' ? String(x.tipo_sangre) : '', seguro: (x.seguro_medico as string) ?? null,
    n_consultas: Number(x.n_consultas), n_borradores: Number(x.n_borradores), n_alergias: Number(x.n_alergias), n_meds: Number(x.n_meds),
    alergia_max: SEV[Number(x.alerg_max ?? 0)] ?? null,
    ultima: x.ult_id ? { id: Number(x.ult_id), fecha: String(x.ult_fecha), cie10: (x.ult_cie as string) ?? null, dx: (x.ult_dx as string) ?? null,
      estado: String(x.ult_estado), tipo: String(x.ult_tipo ?? 'consulta'), medico: nombreMed({ nombre: x.m_nombre, apellido: x.m_apellido }) } : null,
    proximo_control: (x.proximo_control as string) ?? null, control_vencido: !!x.proximo_control && String(x.proximo_control) < hoy,
    cronicas: cronicas(x), creada: String(x.hc_creada ?? ''),
  }));
  const conteos = Object.fromEntries(Object.entries(cnt).map(([a, b]) => [a, Number(b ?? 0)]));
  return { rows: out, total, page, pages, desde_n: total ? off + 1 : 0, hasta_n: off + out.length, conteos };
}

/** Condiciones crónicas marcadas en los antecedentes personales → etiquetas. */
export const cronicas = (ap: Record<string, unknown> | null | undefined) =>
  ap ? Object.entries(CONDICIONES_PERSONALES).filter(([k]) => ap[k] === true || Number(ap[k]) === 1).map(([, [l]]) => l) : [];

export async function buscarPacientes(texto: string, id = 0): Promise<PacienteHcBusqueda[]> {
  const cols = `p.id, p.codigo, p.nombre, p.apellido, p.sexo, p.cedula, p.pasaporte, p.fecha_nacimiento, p.telefono, p.email, p.direccion, p.foto,
    (SELECT h.id FROM clinico.historias_clinicas h WHERE h.paciente_id = p.id AND h.${V} ORDER BY h.id LIMIT 1) AS hc_id,
    (SELECT h.numero_expediente FROM clinico.historias_clinicas h WHERE h.paciente_id = p.id AND h.${V} ORDER BY h.id LIMIT 1) AS expediente`;
  let rows: Record<string, unknown>[];
  if (id) rows = await sel(`SELECT ${cols} FROM clinico.pacientes p WHERE p.id = :id AND p.${V}`, { id });
  else {
    const q = texto.trim();
    if ([...q].length < 2) return [];
    const dig = q.replace(/\D/g, '');
    rows = await sel(
      `SELECT * FROM (SELECT ${cols} FROM clinico.pacientes p WHERE p.activo AND p.${V}
          AND (sistema.sin_tildes(concat_ws(' ', p.nombre, p.apellido)) LIKE sistema.sin_tildes(:like) OR sistema.sin_tildes(concat_ws(' ', p.apellido, p.nombre)) LIKE sistema.sin_tildes(:like)
               OR p.codigo ILIKE :like OR p.pasaporte ILIKE :like${dig ? " OR replace(p.cedula,'-','') LIKE :dig" : ''})) x
        ORDER BY (hc_id IS NULL), apellido, nombre LIMIT 10`,
      { like: `%${q.replace(/[\\%_]/g, '\\$&')}%`, ...(dig ? { dig: `%${dig}%` } : {}) });
  }
  return rows.map((x) => ({
    id: Number(x.id), codigo: (x.codigo as string) ?? null, nombre: String(x.nombre ?? ''), apellido: String(x.apellido ?? ''), sexo: (x.sexo as string) ?? null,
    documento: String(x.cedula || x.pasaporte || ''), edad: edadTxt(x.fecha_nacimiento as string), telefono: (x.telefono as string) ?? null,
    email: (x.email as string) ?? null, direccion: (x.direccion as string) ?? null, foto: (x.foto as string) ?? null,
    hc_id: x.hc_id ? Number(x.hc_id) : null, expediente: (x.expediente as string) ?? null,
  }));
}
