import {
  minDia, pruebaHonorarioSchema, quincenaAnterior, reglaDePrueba, simularHonorarios,
  type AcuerdoHonorario, type DatosSimulacion, type ReglaHonorario,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { c, n2 } from '../nomina/csv';
import { idDe, type Quien } from '../nomina/comun';
import { registrarLog } from '../perfil/registro';
import { partesCobradas } from './partes';
import { COLUMNAS_ACUERDO, COLUMNAS_REGLA, M, UNIONES_REGLA, exigirGestionar, hoyRD } from './comun';

/**
 * Simulador (hon-1b, H10): los cobros del médico en un período ya pasado, de la misma fuente que el recibo de cierre
 * (CTE_DINERO), repartidos por estudio con su servicio y su familia, sin ITBIS. Las reglas y el acuerdo son los vigentes
 * hoy. Solo quien gestiona los honorarios (H11). No guarda nada; la exportación va a la bitácora (SEG-7).
 */
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
function periodo(s: URLSearchParams, hoy: string) {
  const def = quincenaAnterior(hoy);
  const desde = s.get('desde') || def.desde, hasta = s.get('hasta') || def.hasta;
  if (!FECHA.test(desde) || !FECHA.test(hasta) || hasta < desde) throw new HttpError(400, 'Elige desde y hasta qué día.', 'fechas');
  if (hasta >= hoy) throw new HttpError(400, 'El simulador usa un período ya pasado: termina antes de hoy.', 'hasta');
  if ((minDia(hasta) - minDia(desde)) / 1440 > 92) throw new HttpError(400, 'Simula hasta 3 meses por vez.', 'fechas');
  return { desde, hasta };
}

export async function datosSimulacion(q: Quien, s: URLSearchParams): Promise<DatosSimulacion> {
  exigirGestionar(q);
  const hoy = hoyRD();
  const med = idDe(s.get('medico'), 'medico');
  const { desde, hasta } = periodo(s, hoy);
  const m = await uno<{ nombre: string; especialidad_id: number | null }>(`SELECT trim(nombre || ' ' || coalesce(apellido, '')) AS nombre, especialidad_id::int
    FROM clinico.medicos WHERE id = :med AND deleted_at IS NULL`, { med });
  if (!m) throw new HttpError(404, 'El médico ya no existe.', 'medico');
  const vigente = (t: string) => `${t}.deleted_at IS NULL AND ${t}.desde <= :hoy::date AND (${t}.hasta IS NULL OR ${t}.hasta >= :hoy::date)`;
  const [reglas, acuerdo, estudios] = await Promise.all([
    sel<ReglaHonorario>(`SELECT ${COLUMNAS_REGLA} FROM nomina.honorario_reglas r ${UNIONES_REGLA}
      WHERE ${vigente('r')} AND (r.medico_id IS NULL OR r.medico_id = :med)`, { hoy, med }),
    uno<AcuerdoHonorario>(`SELECT ${COLUMNAS_ACUERDO} FROM nomina.honorario_acuerdos a WHERE a.medico_id = :med AND ${vigente('a')}`, { hoy, med }),
    partesCobradas(desde, hasta, med),
  ]);
  return { medico_id: med, nombre: m.nombre, especialidad_id: m.especialidad_id, cobra: acuerdo?.cobra ?? true, tramos: acuerdo?.tramos ?? [],
    desde, hasta, reglas, estudios };
}

/** La prueba llega en la dirección como JSON (`prueba=`); vacía, se exporta solo lo actual. */
function pruebaDe(s: URLSearchParams, med: number, hoy: string) {
  const t = s.get('prueba');
  if (!t) return null;
  let j: unknown;
  try { j = JSON.parse(t); } catch { throw new HttpError(400, 'La regla de prueba no se entiende.', 'prueba'); }
  const p = pruebaHonorarioSchema.safeParse(j);
  if (!p.success) throw new HttpError(400, 'Revisa la regla de prueba.', 'prueba');
  const r = reglaDePrueba(p.data, med, hoy);
  if (!r.regla) throw new HttpError(400, r.error ?? 'Revisa la regla de prueba.', 'prueba');
  return r.regla;
}

export async function exportarSimulacion(q: Quien, s: URLSearchParams, p: Peticion): Promise<Response> {
  const d = await datosSimulacion(q, s);
  const prueba = pruebaDe(s, d.medico_id, hoyRD());
  const r = simularHonorarios(d, prueba);
  const cab = ['Fecha', 'Servicio', 'Base cobrada sin ITBIS', 'Regla actual', 'Monto actual', ...(prueba ? ['Regla de prueba', 'Monto de prueba', 'Diferencia'] : [])];
  const lineas = [cab.map(c).join(',')];
  for (const f of r.filas)
    lineas.push([c(f.fecha), c(f.servicio), n2(f.base), c(f.motivo), n2(f.actual),
      ...(prueba ? [c(f.motivo_prueba ?? ''), n2(f.prueba ?? 0), n2((f.prueba ?? 0) - f.actual)] : [])].join(','));
  lineas.push([c('Total'), c(`${r.estudios} estudios`), n2(r.base), c(''), n2(r.actual), ...(prueba ? [c(''), n2(r.prueba ?? 0), n2(r.diferencia ?? 0)] : [])].join(','));
  await registrarLog(q.uid, 'exportar_simulacion_honorarios', M, `Exportó la simulación de honorarios de ${d.nombre} del ${d.desde} al ${d.hasta}`, p,
    { referencia: d.medico_id, estricto: true });
  const nombre = `honorarios-${d.desde}-a-${d.hasta}.csv`;
  return new Response(`﻿${lineas.join('\r\n')}\r\n`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store, private',
    'Content-Disposition': `attachment; filename="${nombre}"` } });
}
