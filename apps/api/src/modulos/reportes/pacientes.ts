import type { DatosRep, Hallazgo, MedicoRep, PacientesRep, RangoInfo } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { nombreMedico } from '../agenda/comun';
import { partesProduccion } from '../agenda/produccion';
import { PID } from './citas';
import { claveSql, diaSql, kpi, serieDe } from './rango';

/**
 * Bloques Pacientes y Médicos (reportes-datos.php › PACIENTES y MÉDICOS).
 * - Pacientes: activos, nuevos del período (y su serie), edad y sexo de los activos, primera vez contra recurrentes.
 * - Médicos: citas, atendidas, canceladas, pacientes y asistencia por médico; con «Finanzas», la **producción cobrada**
 *   de cada uno (la misma fuente que el recibo de cierre, ag-2d). El CRM sumaba el costo de las citas confirmadas aunque no
 *   se hubieran cobrado: corregido.
 */
const PAC = `p.deleted_at IS NULL AND coalesce(p.activo, true)`;

export async function bloquePacientes(R: RangoInfo, keys: string[], kpis: DatosRep['kpis'], hallazgos: Hallazgo[], conCitas: boolean): Promise<PacientesRep> {
  const act = { d: R.desde, h: R.hasta_calc }, prv = { d: R.prev_desde, h: R.prev_hasta };
  const nue = `SELECT count(*)::int AS n FROM clinico.pacientes p WHERE ${PAC} AND ${diaSql('p.creado_en')} BETWEEN :d::date AND :h::date`;
  const serie = serieDe(await sel(`SELECT ${claveSql('p.creado_en', R.agrupar)} AS k, count(*)::int AS t FROM clinico.pacientes p
    WHERE ${PAC} AND ${diaSql('p.creado_en')} BETWEEN :d::date AND :h::date GROUP BY 1`, act), keys);
  kpis.nuevos = kpi((await uno<{ n: number }>(nue, act))?.n ?? 0, (await uno<{ n: number }>(nue, prv))?.n ?? 0, serie);
  const activos = (await uno<{ n: number }>(`SELECT count(*)::int AS n FROM clinico.pacientes p WHERE ${PAC}`, {}))?.n ?? 0;
  const e = await uno<Record<string, number>>(`SELECT count(*) FILTER (WHERE x BETWEEN 0 AND 17)::int AS a, count(*) FILTER (WHERE x BETWEEN 18 AND 35)::int AS b,
      count(*) FILTER (WHERE x BETWEEN 36 AND 50)::int AS c, count(*) FILTER (WHERE x BETWEEN 51 AND 65)::int AS d, count(*) FILTER (WHERE x > 65)::int AS e,
      count(*) FILTER (WHERE x IS NULL)::int AS f
    FROM (SELECT extract(year FROM age(current_date, p.fecha_nacimiento))::int AS x FROM clinico.pacientes p WHERE ${PAC}) t`, {});
  const sexo = { Femenino: 0, Masculino: 0, 'Otro / sin dato': 0 };
  for (const r of await sel<{ k: string; n: number }>(`SELECT lower(trim(coalesce(p.sexo, ''))) AS k, count(*)::int AS n FROM clinico.pacientes p WHERE ${PAC} GROUP BY 1`, {})) {
    const k = ['f', 'femenino', 'mujer'].includes(r.k) ? 'Femenino' : ['m', 'masculino', 'hombre'].includes(r.k) ? 'Masculino' : 'Otro / sin dato';
    sexo[k] += r.n;
  }
  // Primera vez contra recurrentes: la primera cita de cada paciente atendido en el período
  let recurrencia: PacientesRep['recurrencia'] = null;
  if (conCitas) {
    const r = await uno<{ nuevos: number; recurrentes: number }>(`SELECT count(*) FILTER (WHERE primera >= :d::date)::int AS nuevos,
        count(*) FILTER (WHERE primera < :d::date)::int AS recurrentes FROM (
        SELECT ${PID()} AS id, min(${diaSql('fecha')}) AS primera, bool_or(${diaSql('fecha')} >= :d::date) AS en_rango
        FROM agenda.citas WHERE deleted_at IS NULL AND estado <> 'cancelada' AND ${diaSql('fecha')} <= :h::date GROUP BY 1) t WHERE en_rango`, act);
    recurrencia = r ?? { nuevos: 0, recurrentes: 0 };
    const tot = recurrencia.nuevos + recurrencia.recurrentes;
    if (tot > 0) hallazgos.push({ icono: 'repeat', tono: 'teal', txt: `${Math.round((recurrencia.recurrentes / tot) * 100)} % de los pacientes atendidos ya habían venido antes.` });
  }
  return { activos, nuevos_serie: serie, recurrencia,
    edad: { '0–17': e?.a ?? 0, '18–35': e?.b ?? 0, '36–50': e?.c ?? 0, '51–65': e?.d ?? 0, '65+': e?.e ?? 0, 'Sin fecha': e?.f ?? 0 }, sexo };
}

export async function bloqueMedicos(R: RangoInfo, conMontos: boolean): Promise<{ lista: MedicoRep[]; sin_medico: number }> {
  const act = { d: R.desde, h: R.hasta_calc };
  const filas = await sel<{ id: number; nombre: string; apellido: string | null; sexo: string | null; n: number; comp: number; canc: number; pac: number }>(`SELECT m.id::int AS id,
      m.nombre, m.apellido, m.sexo, count(*)::int AS n, count(*) FILTER (WHERE c.estado = 'completada')::int AS comp,
      count(*) FILTER (WHERE c.estado = 'cancelada')::int AS canc, count(DISTINCT CASE WHEN c.estado <> 'cancelada' THEN ${PID('c.')} END)::int AS pac
    FROM agenda.citas c JOIN clinico.medicos m ON m.id = c.medico_id
    WHERE c.deleted_at IS NULL AND ${diaSql('c.fecha')} BETWEEN :d::date AND :h::date GROUP BY 1, 2, 3, 4 ORDER BY n DESC LIMIT 15`, act);
  const prod = new Map<number, number>();
  if (conMontos) for (const p of await partesProduccion(R.desde, R.hasta_calc)) if (p.med) prod.set(p.med, (prod.get(p.med) ?? 0) + p.total);
  const sin = (await uno<{ n: number }>(`SELECT count(*)::int AS n FROM agenda.citas WHERE deleted_at IS NULL AND medico_id IS NULL
    AND ${diaSql('fecha')} BETWEEN :d::date AND :h::date`, act))?.n ?? 0;
  return { sin_medico: sin, lista: filas.map((r) => ({ nombre: nombreMedico(r) ?? `Médico #${r.id}`, citas: r.n, completadas: r.comp, canceladas: r.canc, pacientes: r.pac,
    asistencia: r.n > 0 ? Math.round((r.comp / r.n) * 1000) / 10 : 0, ingresos: conMontos ? Math.round((prod.get(r.id) ?? 0) * 100) / 100 : null })) };
}
