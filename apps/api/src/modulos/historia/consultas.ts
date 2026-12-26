import { CLAVES_SIGNOS, type ConsultaHistoria, type DxHc, type MedConsulta, type Signos } from '@ecovita/shared';
import { esAutor, nombreMed, puedeEditarConsulta, vePrivadas, type Quien } from './comun';
import { fechaSql, json, signosVacios } from './util';

/** Consulta con su médico y sus signos vitales, y su forma para el navegador (hcA_consulta). */
export const SQL_CONS = `SELECT c.id, c.historia_clinica_id, c.cita_id, c.medico_id, c.especialidad, ${fechaSql('c.fecha_consulta')} AS fecha_consulta,
    c.tipo_consulta, c.estado, c.motivo_consulta, c.enfermedad_actual, c.tiempo_evolucion, c.revision_sistemas, c.examen_fisico, c.examen_sistemas,
    c.diagnostico_cie10, c.diagnostico_nombre, c.diagnosticos_otros, c.tipo_diagnostico, c.plan_tratamiento, c.indicaciones, c.proximo_control, c.estado_evolucion,
    c.notas_privadas, c.tratamientos_borrador, c.creado_por, ${fechaSql('c.cerrada_en')} AS cerrada_en,
    m.nombre AS m_nombre, m.apellido AS m_apellido,
    ${CLAVES_SIGNOS.map((k) => `sv.${k} AS sv_${k}`).join(', ')}, sv.imc AS sv_imc,
    (SELECT count(*) FROM clinico.hc_adendas a WHERE a.consulta_id = c.id AND a.deleted_at IS NULL) AS n_adendas,
    (SELECT coalesce(json_agg(json_build_object('id', ne.id, 'codigo', ne.codigo, 'fecha', ne.fecha_nota, 'estado', ne.estado, 'evolucion', ne.estado_evolucion) ORDER BY ne.fecha_nota, ne.id), '[]')
      FROM clinico.notas_evolucion ne WHERE ne.consulta_id = c.id AND ne.deleted_at IS NULL) AS notas_evol
  FROM clinico.hc_consultas c
  LEFT JOIN clinico.medicos m ON m.id = c.medico_id
  LEFT JOIN clinico.hc_signos_vitales sv ON sv.consulta_id = c.id AND sv.deleted_at IS NULL`;

const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export function consultaDe(c: Record<string, unknown>, q: Quien): ConsultaHistoria {
  const sv = { imc: n(c.sv_imc) } as Signos;
  for (const k of CLAVES_SIGNOS) sv[k] = n(c[`sv_${k}`]);
  const ve = vePrivadas(c, q);
  const estado = (c.estado === 'borrador' ? 'borrador' : 'cerrada') as ConsultaHistoria['estado'];
  return {
    id: Number(c.id), historia_clinica_id: Number(c.historia_clinica_id), cita_id: n(c.cita_id) || null, medico_id: n(c.medico_id),
    medico_nombre: nombreMed({ nombre: c.m_nombre, apellido: c.m_apellido }), especialidad: (c.especialidad as string) ?? null,
    fecha_consulta: String(c.fecha_consulta ?? ''), tipo_consulta: String(c.tipo_consulta ?? 'consulta'), estado,
    motivo_consulta: (c.motivo_consulta as string) ?? null, enfermedad_actual: (c.enfermedad_actual as string) ?? null,
    tiempo_evolucion: (c.tiempo_evolucion as string) ?? null, revision_sistemas: (c.revision_sistemas as string) ?? null,
    examen_fisico: (c.examen_fisico as string) ?? null, examen_sistemas: json<Record<string, string>>(c.examen_sistemas, {}),
    diagnostico_cie10: (c.diagnostico_cie10 as string) || null, diagnostico_nombre: (c.diagnostico_nombre as string) || null,
    diagnosticos_otros: json<DxHc[]>(c.diagnosticos_otros, []), tipo_diagnostico: (c.tipo_diagnostico as string) ?? null,
    plan_tratamiento: (c.plan_tratamiento as string) ?? null, indicaciones: (c.indicaciones as string) ?? null,
    proximo_control: (c.proximo_control as string) ?? null, estado_evolucion: (c.estado_evolucion as string) || null, notas_privadas: ve ? ((c.notas_privadas as string) ?? null) : null,
    tratamientos_borrador: json<MedConsulta[]>(c.tratamientos_borrador, []), cerrada_en: (c.cerrada_en as string) ?? null,
    n_adendas: Number(c.n_adendas ?? 0), notas_evolucion: json<ConsultaHistoria['notas_evolucion']>(c.notas_evol, []).map((x) => ({ ...x, id: Number(x.id), fecha: String(x.fecha).slice(0, 10) })), es_mia: esAutor(c, q), puede_editar: puedeEditarConsulta(c, q), ve_privadas: ve,
    tiene_privadas: String(c.notas_privadas ?? '').trim() !== '', signos: signosVacios(sv) ? null : sv,
  };
}
