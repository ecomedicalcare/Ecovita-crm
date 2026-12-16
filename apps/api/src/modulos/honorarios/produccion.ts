import { minDia, produccionHonorarios, quincenaAnterior, type AcuerdoVersion, type DatosProduccion, type ReglaHonorario } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { c, n2 } from '../nomina/csv';
import type { Quien } from '../nomina/comun';
import { registrarLog } from '../perfil/registro';
import { COLUMNAS_REGLA, M, UNIONES_REGLA, hoyRD } from './comun';
import { partesCobradas } from './partes';

/**
 * Honorarios › Producción (hon-2b, A3): lo que se le debe a cada médico en un período, con las reglas y el acuerdo
 * vigentes el día de cada cobro. Lo ve quien ve los honorarios (H11); no guarda nada (la liquidación es hon-3). El
 * cálculo es el de shared, el mismo en la pantalla y en la exportación.
 */
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
function periodo(s: URLSearchParams, hoy: string) {
  const def = quincenaAnterior(hoy);
  const desde = s.get('desde') || def.desde, hasta = s.get('hasta') || def.hasta;
  if (!FECHA.test(desde) || !FECHA.test(hasta) || hasta < desde) throw new HttpError(400, 'Elige desde y hasta qué día.', 'fechas');
  if (hasta > hoy) throw new HttpError(400, 'La producción llega hasta hoy.', 'hasta');
  if ((minDia(hasta) - minDia(desde)) / 1440 > 92) throw new HttpError(400, 'Mira hasta 3 meses por vez.', 'fechas');
  return { desde, hasta };
}

export async function datosProduccion(_q: Quien, s: URLSearchParams): Promise<DatosProduccion> {
  const { desde, hasta } = periodo(s, hoyRD());
  const cruza = (t: string) => `${t}.deleted_at IS NULL AND ${t}.desde <= :h::date AND (${t}.hasta IS NULL OR ${t}.hasta >= :d::date)`;
  const p = { d: desde, h: hasta };
  const [partes, reglas, acuerdos, medicos] = await Promise.all([
    partesCobradas(desde, hasta),
    sel<ReglaHonorario>(`SELECT ${COLUMNAS_REGLA} FROM nomina.honorario_reglas r ${UNIONES_REGLA} WHERE ${cruza('r')}`, p),
    sel<AcuerdoVersion>(`SELECT a.medico_id::int, a.cobra, a.tramos, to_char(a.desde, 'YYYY-MM-DD') AS desde, to_char(a.hasta, 'YYYY-MM-DD') AS hasta
      FROM nomina.honorario_acuerdos a WHERE ${cruza('a')}`, p),
    sel<{ id: number; nombre: string; especialidad_id: number | null }>(`SELECT id::int, trim(nombre || ' ' || coalesce(apellido, '')) AS nombre, especialidad_id::int
      FROM clinico.medicos`),
  ]);
  const ids = [...new Set(partes.map((x) => x.medico_id))];
  return {
    desde, hasta, reglas, acuerdos,
    medicos: ids.map((id) => {
      const m = medicos.find((x) => x.id === id);
      return { medico_id: id, nombre: m?.nombre ?? `Médico #${id}`, especialidad_id: m?.especialidad_id ?? null, estudios: partes.filter((x) => x.medico_id === id) };
    }),
  };
}

export async function exportarProduccion(q: Quien, s: URLSearchParams, p: Peticion): Promise<Response> {
  const d = await datosProduccion(q, s);
  const med = Number(s.get('medico') || 0);
  const r = produccionHonorarios(d);
  const lista = med ? r.medicos.filter((m) => m.medico_id === med) : r.medicos;
  const lineas = [['Médico', 'Fecha', 'Servicio', 'Pagó', 'Base sin ITBIS', 'Insumos descontados', 'Regla', 'Honorario'].map(c).join(',')];
  for (const m of lista) {
    for (const f of m.filas) lineas.push([c(m.nombre), c(f.fecha), c(f.servicio), c(f.origen === 'ars' ? f.ars ?? 'ARS' : 'Paciente'), n2(f.base), n2(f.descontado), c(f.motivo), n2(f.actual)].join(','));
    lineas.push([c(`Total ${m.nombre}`), c(''), c(`${m.estudios} estudios`), c(''), n2(m.paciente + m.ars), n2(m.insumos), c(''), n2(m.honorario)].join(','));
  }
  const quien = med ? lista[0]?.nombre ?? `médico #${med}` : 'todos los médicos';
  await registrarLog(q.uid, 'exportar_produccion_honorarios', M, `Exportó la producción de honorarios de ${quien} del ${d.desde} al ${d.hasta}`, p,
    { referencia: med, estricto: true });
  return new Response(`\uFEFF${lineas.join('\r\n')}\r\n`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store, private',
    'Content-Disposition': `attachment; filename="produccion-honorarios-${d.desde}-a-${d.hasta}.csv"` } });
}
