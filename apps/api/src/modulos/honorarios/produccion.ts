import { minDia, numeroLiq, produccionHonorarios, quincenaAnterior, type AcuerdoVersion, type DatosProduccion, type ReglaHonorario } from '@ecovita/shared';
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

/** Reglas y acuerdos que tocan el período (los vigentes en cada fecha se eligen en shared). Lo usa también la liquidación. */
export type AcuerdoLiq = AcuerdoVersion & { persona: 'fisica' | 'sociedad'; rnc: string | null; emite_comprobante: boolean; minimo_mes: number | null };
export async function reglasYAcuerdos(desde: string, hasta: string) {
  const cruza = (t: string) => `${t}.deleted_at IS NULL AND ${t}.desde <= :h::date AND (${t}.hasta IS NULL OR ${t}.hasta >= :d::date)`;
  const p = { d: desde, h: hasta };
  const [reglas, acuerdos, medicos] = await Promise.all([
    sel<ReglaHonorario>(`SELECT ${COLUMNAS_REGLA} FROM nomina.honorario_reglas r ${UNIONES_REGLA} WHERE ${cruza('r')}`, p),
    sel<AcuerdoLiq>(`SELECT a.medico_id::int, a.cobra, a.tramos, to_char(a.desde, 'YYYY-MM-DD') AS desde, to_char(a.hasta, 'YYYY-MM-DD') AS hasta,
      a.persona, a.rnc, a.emite_comprobante, a.minimo_mes::float8 AS minimo_mes FROM nomina.honorario_acuerdos a WHERE ${cruza('a')}`, p),
    sel<{ id: number; nombre: string; especialidad_id: number | null }>(`SELECT id::int, trim(nombre || ' ' || coalesce(apellido, '')) AS nombre, especialidad_id::int
      FROM clinico.medicos`),
  ]);
  return { reglas, acuerdos, medicos };
}

export async function datosProduccion(_q: Quien, s: URLSearchParams): Promise<DatosProduccion> {
  const { desde, hasta } = periodo(s, hoyRD());
  const [partes0, { reglas, acuerdos, medicos }] = await Promise.all([partesCobradas(desde, hasta), reglasYAcuerdos(desde, hasta)]);
  // hon-3a: lo que ya está en una liquidación vigente sale marcado
  const liq = await sel<{ parte: string; id: number }>(`SELECT x.parte, l.id::int FROM nomina.honorario_liq_partes x
    JOIN nomina.honorario_liquidaciones l ON l.id = x.liquidacion_id WHERE NOT x.liberada AND l.estado <> 'anulada' AND l.deleted_at IS NULL
    AND x.parte = ANY(:ids::text[])`, { ids: partes0.map((x) => x.id) });
  const en = new Map(liq.map((x) => [x.parte, numeroLiq(x.id)]));
  const partes = partes0.map((x) => (en.has(x.id) ? { ...x, liquidada: en.get(x.id) } : x));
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
