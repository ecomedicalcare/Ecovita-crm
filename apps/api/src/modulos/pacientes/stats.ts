import type { OpcionesPacientes, PulsoPacientes, StatsPacientes } from '@ecovita/shared';
import { COMPLETITUD, FROM, sel, uno } from './filtros';

/**
 * Pulso y análisis de Pacientes = pmStats + pmSerieAltas + pmPulso. Las fechas de los periodos se calculan con el «hoy»
 * de la base (zona de Santo Domingo), no con el reloj del servidor.
 */
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const n = (v: unknown) => Number(v ?? 0);
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const dia = (s: string) => new Date(`${s}T00:00:00Z`);

async function serieAltas(periodo: string, activos: number, hoy: string) {
  const labels: string[] = [];
  const altas: number[] = [];
  const idx = new Map<string, number>();
  if (periodo === '12s') {
    const h = dia(hoy);
    const lunes = new Date(h.getTime() - ((h.getUTCDay() + 6) % 7) * 86400_000);
    const ini = new Date(lunes.getTime() - 11 * 7 * 86400_000);
    for (let i = 0; i < 12; i++) {
      const d = new Date(ini.getTime() + i * 7 * 86400_000);
      idx.set(ymd(d), i);
      labels.push(`${String(d.getUTCDate()).padStart(2, '0')} ${MESES[d.getUTCMonth()]}`);
      altas.push(0);
    }
    const filas = await sel<{ l: string; c: number }>(
      "SELECT to_char(date_trunc('week', creado_en), 'YYYY-MM-DD') AS l, count(*) AS c FROM clinico.pacientes WHERE activo AND deleted_at IS NULL AND creado_en >= :desde::date GROUP BY l",
      { desde: ymd(ini) },
    );
    for (const f of filas) if (idx.has(f.l)) altas[idx.get(f.l)!]! += n(f.c);
  } else {
    const k = periodo === '6m' ? 6 : 12;
    const h = dia(hoy);
    for (let i = 0; i < k; i++) {
      const d = new Date(Date.UTC(h.getUTCFullYear(), h.getUTCMonth() - (k - 1) + i, 1));
      idx.set(ymd(d).slice(0, 7), i);
      labels.push(`${MESES[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`);
      altas.push(0);
    }
    const desde = `${[...idx.keys()][0]}-01`;
    for (const f of await sel<{ b: string; c: number }>("SELECT to_char(creado_en, 'YYYY-MM') AS b, count(*) AS c FROM clinico.pacientes WHERE activo AND deleted_at IS NULL AND creado_en >= :desde::date GROUP BY b", { desde })) {
      if (idx.has(f.b)) altas[idx.get(f.b)!] = n(f.c);
    }
  }
  // Acumulado hacia atrás desde el total de hoy
  const acumulado = altas.map(() => 0);
  let run = activos;
  for (let i = altas.length - 1; i >= 0; i--) (acumulado[i] = run), (run -= altas[i]!);
  return { labels, altas, acumulado };
}

export async function statsPacientes(periodo: string): Promise<StatsPacientes> {
  const p = ['12s', '6m', '12m'].includes(periodo) ? periodo : '12s';
  const hoy = (await uno<{ h: string }>("SELECT to_char(current_date, 'YYYY-MM-DD') AS h"))?.h ?? ymd(new Date());
  const b = await uno<Record<string, unknown>>(`SELECT count(*) AS activos, count(*) FILTER (WHERE hc.id IS NOT NULL) AS con_hc,
      count(*) FILTER (WHERE p.creado_en >= date_trunc('month', current_date)) AS mes,
      count(*) FILTER (WHERE p.creado_en >= date_trunc('month', current_date) - interval '1 month' AND p.creado_en < date_trunc('month', current_date)) AS mes_ant,
      count(*) FILTER (WHERE p.creado_en::date = current_date) AS hoy, count(*) FILTER (WHERE p.creado_en >= now() - interval '30 days') AS n30,
      avg(${COMPLETITUD}) AS comp, count(*) FILTER (WHERE ${COMPLETITUD} < 70) AS inc ${FROM} WHERE p.activo AND p.deleted_at IS NULL`);
  const activos = n(b?.activos);
  const conHc = n(b?.con_hc);
  const at = { saldoN: 0, saldoMonto: 0, estudiosN: 0, certPorVencer: 0, alergiasCriticas: 0 };
  const r = await uno<{ n: number; m: number }>("SELECT count(DISTINCT paciente_id) AS n, coalesce(sum(total - acreditado - pagado),0) AS m FROM ventas.documentos WHERE tipo = 'factura' AND estado IN ('emitida','parcial') AND total > pagado AND paciente_id IS NOT NULL AND deleted_at IS NULL");
  (at.saldoN = n(r?.n)), (at.saldoMonto = Math.round(n(r?.m) * 100) / 100);
  at.estudiosN = n((await uno<{ n: number }>("SELECT count(DISTINCT paciente_id) AS n FROM pacs.estudios WHERE estado IN ('solicitado','en_proceso') AND deleted_at IS NULL"))?.n);
  at.certPorVencer = n((await uno<{ n: number }>("SELECT count(DISTINCT paciente_id) AS n FROM documentos.certificados WHERE estado = 'activo' AND deleted_at IS NULL AND fecha_vencimiento BETWEEN current_date AND current_date + 15"))?.n);
  at.alergiasCriticas = n((await uno<{ n: number }>(`SELECT count(DISTINCT hc.paciente_id) AS n FROM clinico.hc_alergias a JOIN clinico.historias_clinicas hc ON hc.id = a.historia_clinica_id
    JOIN clinico.pacientes p ON p.id = hc.paciente_id AND p.activo AND p.deleted_at IS NULL WHERE a.severidad IN ('severa','anafilaxia') AND a.deleted_at IS NULL`))?.n);
  // Pirámide edad × sexo
  const bandas = ['0-12', '13-17', '18-29', '30-44', '45-59', '60+', 'nd'];
  const es: Record<'M' | 'F' | 'Otro', number[]> = { M: Array(7).fill(0), F: Array(7).fill(0), Otro: Array(7).fill(0) };
  for (const r of await sel<{ banda: string; sexo: string; c: number }>(`SELECT CASE
      WHEN e IS NULL THEN 'nd' WHEN e <= 12 THEN '0-12' WHEN e <= 17 THEN '13-17' WHEN e <= 29 THEN '18-29' WHEN e <= 44 THEN '30-44'
      WHEN e <= 59 THEN '45-59' ELSE '60+' END AS banda, sexo, count(*) AS c
      FROM (SELECT extract(year FROM age(current_date, p.fecha_nacimiento)) AS e, coalesce(nullif(p.sexo,''),'Otro') AS sexo
              FROM clinico.pacientes p WHERE p.activo AND p.deleted_at IS NULL) x GROUP BY banda, sexo`)) {
    const sx = r.sexo === 'M' || r.sexo === 'F' ? r.sexo : 'Otro';
    es[sx][bandas.indexOf(r.banda)]! += n(r.c);
  }
  // Seguros: top 5 + «Otros»; «Sin seguro registrado» aparte y al final
  const seguros: { nombre: string; c: number }[] = [];
  let otros = 0;
  let sinSeg = 0;
  for (const r of await sel<{ s: string; c: number }>(`SELECT coalesce(nullif(trim(hc.seguro_medico),''), 'Sin seguro registrado') AS s, count(*) AS c ${FROM} WHERE p.activo AND p.deleted_at IS NULL GROUP BY s ORDER BY c DESC`)) {
    if (r.s === 'Sin seguro registrado') sinSeg = n(r.c);
    else if (seguros.length < 5) seguros.push({ nombre: r.s, c: n(r.c) });
    else otros += n(r.c);
  }
  if (otros) seguros.push({ nombre: 'Otros', c: otros });
  if (sinSeg) seguros.push({ nombre: 'Sin seguro registrado', c: sinSeg });
  const ult = await uno<{ id: number; nombre: string; created_at: Date | null }>("SELECT id, nombre || ' ' || apellido AS nombre, creado_en AS created_at FROM clinico.pacientes WHERE activo AND deleted_at IS NULL ORDER BY id DESC LIMIT 1");
  return {
    activos, nuevosMes: n(b?.mes), nuevosMesAnt: n(b?.mes_ant), nuevosHoy: n(b?.hoy), nuevos30: n(b?.n30), conHc, sinHc: Math.max(0, activos - conHc),
    pctHc: activos ? Math.round((conHc / activos) * 100) : 0, compProm: Math.round(n(b?.comp)), incompletos: n(b?.inc), atencion: at,
    serie: await serieAltas(p, activos, hoy), edadSexo: { labels: ['0–12', '13–17', '18–29', '30–44', '45–59', '60+', 'Sin fecha'], ...es }, seguros,
    ultimo: ult ? { id: n(ult.id), nombre: ult.nombre, alta: ult.created_at ? new Date(ult.created_at).toISOString() : null } : null,
  };
}

/** Latido liviano para el «en vivo» (una consulta). */
export async function pulsoPacientes(): Promise<PulsoPacientes> {
  const r = await uno<{ activos: number; max_id: number }>('SELECT count(*) AS activos, coalesce(max(id),0) AS max_id FROM clinico.pacientes WHERE activo AND deleted_at IS NULL');
  const u = await uno<{ id: number; nombre: string }>("SELECT id, nombre || ' ' || apellido AS nombre FROM clinico.pacientes WHERE activo AND deleted_at IS NULL ORDER BY id DESC LIMIT 1");
  return { activos: n(r?.activos), maxId: n(r?.max_id), ultimo: u ? { id: n(u.id), nombre: u.nombre } : null };
}

/** Opciones de los filtros (seguros y empresas) y cuántos hay en la papelera. */
export async function opcionesPacientes(): Promise<OpcionesPacientes> {
  const seguros = (await sel<{ s: string }>("SELECT DISTINCT trim(seguro_medico) AS s FROM clinico.historias_clinicas WHERE coalesce(trim(seguro_medico),'') <> '' AND deleted_at IS NULL ORDER BY s")).map((x) => x.s);
  const empresas = (await sel<{ id: number; nombre: string }>('SELECT id, nombre FROM ocupacional.empresas WHERE activo AND deleted_at IS NULL ORDER BY nombre')).map((e) => ({ id: n(e.id), nombre: e.nombre }));
  const papelera = n((await uno<{ n: number }>('SELECT count(*) AS n FROM clinico.pacientes WHERE deleted_at IS NOT NULL'))?.n);
  return { seguros, empresas, papelera };
}
