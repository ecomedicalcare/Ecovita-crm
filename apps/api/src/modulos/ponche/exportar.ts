import { horas, minDia, type TipoDiaAsis } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { c, n2 } from '../nomina/csv';
import type { Quien } from '../nomina/comun';
import { asistencia } from './cierre-datos';

/**
 * pon-4b (A12): la asistencia del período en CSV, una fila por persona y día con turno. Queda en la bitácora (SEG-7):
 * si no se puede registrar, no sale. Hasta 62 días por vez. Sin salarios ni montos.
 */
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const TIPO: Record<TipoDiaAsis, string> = { trabajo: 'Trabajo', descanso: 'Descanso', feriado: 'Feriado', ausencia: 'Ausencia aprobada', sin_turno: 'Sin turno' };
const hora = (min: number | null) => (min == null ? '' : new Date(min * 60_000).toISOString().slice(11, 16));

export async function exportarAsistencia(q: Quien, s: URLSearchParams, p: Peticion): Promise<Response> {
  const desde = s.get('desde') ?? '', hasta = s.get('hasta') ?? '';
  if (!FECHA.test(desde) || !FECHA.test(hasta) || hasta < desde) throw new HttpError(400, 'Elige desde y hasta qué día.', 'fechas');
  if ((minDia(hasta) - minDia(desde)) / 1440 > 61) throw new HttpError(400, 'El reporte es de hasta 62 días: acorta el período.', 'fechas');
  const { personas } = await asistencia(desde, hasta);
  const lineas = [['Persona', 'Fecha', 'Día', 'Primera entrada', 'Horas trabajadas', 'Tardanza (min)', 'Horas nocturnas', 'Falta', 'Jornada sin terminar'].map(c).join(',')];
  for (const x of personas)
    for (const d of x.r.dias.filter((y) => y.tipo !== 'sin_turno'))
      lineas.push([c(x.nombre), c(d.fecha), c(TIPO[d.tipo]), c(hora(d.entrada)), n2(horas(d.trabajado_min)), String(d.tarde_min), n2(horas(d.nocturno_min)),
        c(d.falta ? 'Sí' : ''), c(d.incompleta ? 'Sí' : '')].join(','));
  await registrarLog(q.uid, 'exportar_asistencia', 'nomina', `Exportó la asistencia del ${desde} al ${hasta} en CSV (${lineas.length - 1} filas)`, p, { estricto: true });
  return new Response(`﻿${lineas.join('\r\n')}\r\n`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store, private',
    'Content-Disposition': `attachment; filename="asistencia-${desde}-a-${hasta}.csv"` } });
}
