import type { AgendaDash, DatosRep, Hallazgo, ProximaDash, PuntoDash, RangoInfo } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { bloqueCitas } from '../reportes/citas';
import { claveSql, clavesSerie, diaSql, serieDe } from '../reportes/rango';
import { anotacionesDash, riesgoManana } from './extras';

/**
 * Bloque Agenda del Dashboard (dashboard-data.php › AGENDA). Los números del período son los de Reportes (`bloqueCitas`):
 * se calculan una vez y se muestran en los dos lados. Aquí se suma lo que solo pide el tablero:
 * - hoy por estado y «por atender» (pendiente + confirmada), y las 8 próximas citas (como el PHP);
 * - los puntos de la gráfica principal: total del período, el mismo tramo del período anterior (barra fantasma), el
 *   desglose de los 4 estudios mayores y los médicos de ese día (para la burbuja) y si el día se salió de lo normal;
 * - la inasistencia (canceladas + no asistió sobre el total) y su variación en puntos.
 * Nada fila por fila: cada parte es una consulta agregada.
 */
const VIVA = 'c.deleted_at IS NULL';
const EN = (a: string, b: string) => `${diaSql('c.fecha')} BETWEEN :${a}::date AND :${b}::date`;
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const r1 = (v: number) => Math.round(v * 10) / 10;

export async function bloqueAgendaDash(R: RangoInfo, keys: string[], kpis: DatosRep['kpis'], hallazgos: Hallazgo[]): Promise<AgendaDash> {
  const citas = await bloqueCitas(R, keys, kpis, hallazgos, R.hasta);
  const p = { d: R.desde, h: R.hasta_calc, pd: R.prev_desde, ph: R.prev_hasta, hoy: R.hoy };
  const k = claveSql('c.fecha', R.agrupar);
  const [notas, riesgo] = await Promise.all([anotacionesDash(R), riesgoManana(R.hoy, null)]);
  const [hoyF, prox, prevF, desF, medF, base] = await Promise.all([
    sel<{ k: string; n: number }>(`SELECT c.estado AS k, count(*)::int AS n FROM agenda.citas c WHERE ${VIVA} AND ${diaSql('c.fecha')} = :hoy::date GROUP BY 1`, p),
    sel<ProximaDash>(`SELECT c.id, to_char(c.fecha AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD"T"HH24:MI:SS') AS fecha, coalesce(nullif(trim(c.nombre), ''), trim(concat_ws(' ', c.paciente_nombre, c.paciente_apellido)), '—') AS paciente,
        coalesce(nullif(trim(c.estudio), ''), '—') AS estudio, c.estado FROM agenda.citas c
      WHERE ${VIVA} AND c.fecha >= now() AND c.estado IN ('pendiente', 'confirmada') ORDER BY c.fecha LIMIT 8`, {}),
    sel<{ k: string; t: number }>(`SELECT ${k} AS k, count(*)::int AS t FROM agenda.citas c WHERE ${VIVA} AND ${EN('pd', 'ph')} GROUP BY 1`, p),
    sel<{ k: string; n: string; v: number }>(`SELECT ${k} AS k, coalesce(nullif(trim(c.estudio), ''), 'Sin estudio') AS n, count(*)::int AS v
      FROM agenda.citas c WHERE ${VIVA} AND c.estado <> 'cancelada' AND ${EN('d', 'h')} GROUP BY 1, 2`, p),
    sel<{ k: string; n: string; v: number }>(`SELECT ${k} AS k, trim(concat_ws(' ', m.nombre, m.apellido)) AS n, count(*)::int AS v
      FROM agenda.citas c JOIN clinico.medicos m ON m.id = c.medico_id WHERE ${VIVA} AND c.estado <> 'cancelada' AND ${EN('d', 'h')} GROUP BY 1, 2`, p),
    // 12 semanas antes del período: el «normal» de cada día de la semana
    R.agrupar === 'dia'
      ? sel<{ dow: number; n: number }>(`SELECT extract(dow FROM ${diaSql('c.fecha')})::int AS dow, count(*)::int AS n FROM agenda.citas c
          WHERE ${VIVA} AND ${diaSql('c.fecha')} BETWEEN (:d::date - 84) AND (:d::date - 1) GROUP BY ${diaSql('c.fecha')}`, p)
      : Promise.resolve([]),
  ]);

  const desglose: Record<string, number> = {};
  for (const r of hoyF) desglose[r.k] = r.n;
  const total = hoyF.reduce((s, r) => s + r.n, 0);

  // Período anterior alineado por posición (1.º día con 1.º día), como la barra fantasma
  const prevSerie = serieDe(prevF, clavesSerie(R.prev_desde, R.prev_hasta, R.agrupar));
  const top = (filas: { k: string; n: string; v: number }[], key: string, n: number) =>
    filas.filter((f) => f.k.slice(0, 10) === key).sort((a, b) => b.v - a.v).slice(0, n);

  // Lo normal por día de la semana: promedio y desviación de los días con citas de las 12 semanas previas
  const porDow = new Map<number, number[]>();
  for (const b of base) porDow.set(b.dow, [...(porDow.get(b.dow) ?? []), b.n]);
  const normal = (dow: number) => {
    const xs = porDow.get(dow) ?? [];
    if (xs.length < 4) return null;
    const m = xs.reduce((s, x) => s + x, 0) / xs.length, sd = Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / xs.length);
    // Piso de la desviación: con días casi iguales, un cambio de una o dos citas no es «fuera de lo normal»
    return m > 0 ? { m, sd: Math.max(sd, m * 0.15, 1) } : null;
  };

  const puntos: PuntoDash[] = keys.map((key, i) => {
    const v = citas.serie.total[i] ?? 0;
    let fuera: string | null = null;
    if (R.agrupar === 'dia' && key <= R.hasta_calc) {
      const dow = new Date(`${key}T12:00:00Z`).getUTCDay(), n = normal(dow);
      if (n && Math.abs(v - n.m) > 2 * n.sd) {
        fuera = `${v > n.m ? 'Más' : 'Menos'} citas que un ${DIAS[dow]} normal (promedio ${r1(n.m).toLocaleString('es-DO')} en las últimas 12 semanas).`;
      }
    }
    return { k: key, v, previo: prevSerie[i] ?? null, fuera, desglose: top(desF, key, 4).map(({ n, v: x }) => ({ n, v: x })), medicos: top(medF, key, 3).map((m) => m.n), anotaciones: notas[key] ?? [] };
  });
  const pico = puntos.reduce<PuntoDash | null>((a, x) => (x.v > (a?.v ?? 0) ? x : a), null);

  const inas = (e: typeof citas.estados) => (e.total > 0 ? r1(((e.cancelada + e.no_show) / e.total) * 100) : 0);
  const iA = inas(citas.estados), iB = citas.estados_prev.total > 0 ? inas(citas.estados_prev) : null;
  const fuera = puntos.filter((x) => x.fuera).length;
  if (fuera) hallazgos.push({ icono: 'sparkles', tono: 'amber', txt: `${fuera} día(s) del período se salieron de lo normal: tócalos en la gráfica para ver por qué.` });

  return {
    citas,
    hoy: { total, por_atender: (desglose.pendiente ?? 0) + (desglose.confirmada ?? 0), desglose },
    proximas: prox,
    riesgo,
    puntos,
    pico: pico?.k ?? null,
    inasistencia: { v: iA, prev: iB, delta: iB === null ? null : r1(iA - iB) },
  };
}

/** «Mi consulta» (dash-4): las citas de hoy y las próximas solo del médico ligado al usuario (clinico.medicos.usuario_id). */
export async function medicoDeUsuario(uid: number): Promise<number | null> {
  const r = await sel<{ id: number }>('SELECT id FROM clinico.medicos WHERE usuario_id = :u AND deleted_at IS NULL AND activo LIMIT 1', { u: uid }).catch(() => []);
  return r[0] ? Number(r[0].id) : null;
}
export async function hoyDeMedico(R: RangoInfo, medico: number): Promise<Pick<AgendaDash, 'hoy' | 'proximas' | 'riesgo'>> {
  const p = { hoy: R.hoy, m: medico };
  const [hoyF, prox] = await Promise.all([
    sel<{ k: string; n: number }>(`SELECT c.estado AS k, count(*)::int AS n FROM agenda.citas c WHERE ${VIVA} AND c.medico_id = :m AND ${diaSql('c.fecha')} = :hoy::date GROUP BY 1`, p),
    sel<ProximaDash>(`SELECT c.id, to_char(c.fecha AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD"T"HH24:MI:SS') AS fecha, coalesce(nullif(trim(c.nombre), ''), trim(concat_ws(' ', c.paciente_nombre, c.paciente_apellido)), '—') AS paciente,
        coalesce(nullif(trim(c.estudio), ''), '—') AS estudio, c.estado FROM agenda.citas c
      WHERE ${VIVA} AND c.medico_id = :m AND c.fecha >= now() AND c.estado IN ('pendiente', 'confirmada') ORDER BY c.fecha LIMIT 8`, p),
  ]);
  const desglose: Record<string, number> = {};
  for (const r of hoyF) desglose[r.k] = r.n;
  return { hoy: { total: hoyF.reduce((s, r) => s + r.n, 0), por_atender: (desglose.pendiente ?? 0) + (desglose.confirmada ?? 0), desglose }, proximas: prox,
    riesgo: await riesgoManana(R.hoy, medico) };
}
