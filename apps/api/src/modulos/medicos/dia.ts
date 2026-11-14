import type { DiaMedico } from '@ecovita/shared';
import { F } from '../pacientes/ficha';
import { hayColumna, hayTabla, sel } from '../pacientes/filtros';
import { colMedico } from './acceso';
import { nombreDe, nulo, txt, vivo } from './comun';
import { stats } from './ficha';

/** «Mi día» de un médico (accion=consultorio): citas de hoy con su consulta, borradores, controles, documentos por firmar, 12 meses y diagnósticos. */
const n = (v: unknown) => Number(v) || 0;

export async function dia(id: number): Promise<DiaMedico> {
  const r = { id };
  const cons = await hayTabla('hc_consultas');
  const v = cons ? await vivo('hc_consultas', 'c') : '';
  const vco = v.replace(/c\./g, 'co.');
  const citas = (await hayColumna('citas', 'medico_id'))
    ? await sel<Record<string, unknown>>(
        `SELECT ci.id, ci.paciente_id, ci.nombre, ${F('ci.fecha')} AS fecha, ci.estado, ci.estudio, hc.id AS hc_id
                ${cons && (await hayColumna('hc_consultas', 'cita_id')) ? `, (SELECT co.id FROM hc_consultas co WHERE co.cita_id = ci.id${vco} ORDER BY co.id DESC LIMIT 1) AS consulta_id,
                  (SELECT co.estado FROM hc_consultas co WHERE co.cita_id = ci.id${vco} ORDER BY co.id DESC LIMIT 1) AS consulta_estado` : ''}
           FROM citas ci LEFT JOIN historia_clinica hc ON hc.id = (SELECT MIN(id) FROM historia_clinica WHERE paciente_id = ci.paciente_id)
          WHERE ci.medico_id = :id AND DATE(ci.fecha) = CURDATE() AND ci.estado NOT IN ('cancelada','no_show') ORDER BY ci.fecha`, r)
    : [];
  const conEstado = cons && (await hayColumna('hc_consultas', 'estado'));
  const borradores = conEstado
    ? await sel<Record<string, unknown>>(
        `SELECT c.id, ${F('c.fecha_consulta')} AS fecha, c.motivo_consulta, hc.id AS hc_id, p.nombre, p.apellido FROM hc_consultas c
           JOIN historia_clinica hc ON hc.id = c.historia_clinica_id JOIN pacientes p ON p.id = hc.paciente_id
          WHERE c.medico_id = :id AND c.estado = 'borrador'${v} ORDER BY c.fecha_consulta DESC LIMIT 10`, r)
    : [];
  const controles = cons && (await hayColumna('hc_consultas', 'proximo_control'))
    ? await sel<Record<string, unknown>>(
        `SELECT c.id, DATE_FORMAT(c.proximo_control, '%Y-%m-%d') AS pc, c.diagnostico_nombre, hc.id AS hc_id, p.id AS pid, p.nombre, p.apellido, p.telefono
           FROM hc_consultas c JOIN historia_clinica hc ON hc.id = c.historia_clinica_id JOIN pacientes p ON p.id = hc.paciente_id
          WHERE c.medico_id = :id${v} AND c.proximo_control IS NOT NULL AND c.proximo_control <= DATE_ADD(CURDATE(), INTERVAL 14 DAY)
            AND c.proximo_control >= DATE_SUB(CURDATE(), INTERVAL 60 DAY)
            AND NOT EXISTS (SELECT 1 FROM hc_consultas c2 WHERE c2.historia_clinica_id = c.historia_clinica_id AND c2.fecha_consulta > c.fecha_consulta${v.replace(/c\./g, 'c2.')})
          ORDER BY c.proximo_control LIMIT 12`, r)
    : [];
  const documentos: DiaMedico['documentos'] = [];
  const ce = await colMedico('evaluaciones_medicas', ['medico_firma_id', 'medico_id']);
  if (ce)
    (await sel<Record<string, unknown>>(
      `SELECT e.id, e.codigo, ${F('e.created_at')} AS f, p.nombre, p.apellido FROM evaluaciones_medicas e LEFT JOIN pacientes p ON p.id = e.paciente_id
        WHERE e.${ce} = :id AND e.estado = 'borrador'${await vivo('evaluaciones_medicas', 'e')} ORDER BY e.created_at DESC LIMIT 8`, r))
      .forEach((x) => documentos.push({ tipo: 'evaluacion', id: n(x.id), codigo: nulo(x.codigo), fecha: nulo(x.f), paciente: nombreDe(x) }));
  const cn = await colMedico('notas_evolucion', ['medico_firma_id', 'medico_id']);
  if (cn)
    (await sel<Record<string, unknown>>(
      `SELECT x.id, x.codigo, x.evaluacion_id, ${(await hayColumna('notas_evolucion', 'created_at')) ? F('x.created_at') : 'NULL'} AS f, p.nombre, p.apellido
         FROM notas_evolucion x LEFT JOIN pacientes p ON p.id = x.paciente_id WHERE x.${cn} = :id AND x.estado = 'borrador'${await vivo('notas_evolucion', 'x')} ORDER BY x.id DESC LIMIT 8`, r))
      .forEach((x) => documentos.push({ tipo: 'nota', id: n(x.id), codigo: nulo(x.codigo), fecha: nulo(x.f), paciente: nombreDe(x), evaluacionId: n(x.evaluacion_id) || null }));
  // Consultas por mes (12 meses) y diagnósticos más frecuentes
  const meses: string[] = [];
  const h = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(h.getFullYear(), h.getMonth() - i, 1);
    meses.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  const porMes = cons
    ? new Map((await sel<{ mes: string; n: number }>(
        `SELECT DATE_FORMAT(c.fecha_consulta, '%Y-%m') AS mes, COUNT(*) AS n FROM hc_consultas c WHERE c.medico_id = :id${v} AND c.fecha_consulta >= :desde GROUP BY mes`,
        { id, desde: `${meses[0]}-01` })).map((x) => [x.mes, n(x.n)]))
    : new Map<string, number>();
  const dx = cons && (await hayColumna('hc_consultas', 'diagnostico_nombre'))
    ? await sel<Record<string, unknown>>(
        `SELECT c.diagnostico_cie10 AS c, c.diagnostico_nombre AS n, COUNT(*) AS v FROM hc_consultas c WHERE c.medico_id = :id${v} AND COALESCE(c.diagnostico_nombre,'') <> ''
          GROUP BY c.diagnostico_cie10, c.diagnostico_nombre ORDER BY v DESC LIMIT 5`, r)
    : [];
  return {
    stats: await stats(id),
    citas: citas.map((c) => ({
      id: n(c.id), pacienteId: n(c.paciente_id) || null, nombre: txt(c.nombre) || 'Paciente', fecha: txt(c.fecha), estado: txt(c.estado), estudio: nulo(c.estudio),
      hcId: n(c.hc_id) || null, consultaId: n(c.consulta_id) || null, consultaEstado: nulo(c.consulta_estado),
    })),
    borradores: borradores.map((b) => ({ id: n(b.id), fecha: nulo(b.fecha), motivo: nulo(b.motivo_consulta), hcId: n(b.hc_id), paciente: nombreDe(b) })),
    controles: controles.map((c) => ({ id: n(c.id), fecha: txt(c.pc), dx: nulo(c.diagnostico_nombre), hcId: n(c.hc_id), pacienteId: n(c.pid), paciente: nombreDe(c), telefono: nulo(c.telefono) })),
    documentos,
    serie: meses.map((m) => ({ m, n: porMes.get(m) ?? 0 })),
    dx: dx.map((x) => ({ c: nulo(x.c), n: txt(x.n), v: n(x.v) })),
  };
}
