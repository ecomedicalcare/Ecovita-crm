import type { OpcionesPacientes, PulsoPacientes, StatsPacientes } from '@ecovita/shared';
import { COMPLETITUD, FROM, hayTabla, sel, uno } from './filtros';

/**
 * Pulso y análisis de Pacientes = pmStats + pmSerieAltas + pmPulso. Las fechas de los periodos se calculan con el «hoy»
 * de la base (misma zona que los datos), no con el reloj del servidor.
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
      "SELECT DATE_FORMAT(DATE_SUB(DATE(created_at), INTERVAL WEEKDAY(created_at) DAY), '%Y-%m-%d') AS l, COUNT(*) AS c FROM pacientes WHERE activo = 1 AND created_at >= :desde GROUP BY l",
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
    for (const f of await sel<{ b: string; c: number }>("SELECT DATE_FORMAT(created_at, '%Y-%m') AS b, COUNT(*) AS c FROM pacientes WHERE activo = 1 AND created_at >= :desde GROUP BY b", { desde })) {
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
  const hoy = (await uno<{ h: string }>("SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS h"))?.h ?? ymd(new Date());
  const b = await uno<Record<string, unknown>>(`SELECT COUNT(*) AS activos, SUM(hc.id IS NOT NULL) AS con_hc,
      SUM(p.created_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01')) AS mes,
      SUM(p.created_at >= DATE_FORMAT(CURDATE() - INTERVAL 1 MONTH, '%Y-%m-01') AND p.created_at < DATE_FORMAT(CURDATE(), '%Y-%m-01')) AS mes_ant,
      SUM(DATE(p.created_at) = CURDATE()) AS hoy, SUM(p.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)) AS n30,
      AVG(${COMPLETITUD}) AS comp, SUM(${COMPLETITUD} < 70) AS inc ${FROM} WHERE p.activo = 1`);
  const activos = n(b?.activos);
  const conHc = n(b?.con_hc);
  const at = { saldoN: 0, saldoMonto: 0, estudiosN: 0, certPorVencer: 0, alergiasCriticas: 0 };
  if (await hayTabla('facturas')) {
    const r = await uno<{ n: number; m: number }>("SELECT COUNT(DISTINCT paciente_id) AS n, COALESCE(SUM(saldo),0) AS m FROM facturas WHERE estado IN ('emitida','parcial') AND saldo > 0");
    (at.saldoN = n(r?.n)), (at.saldoMonto = Math.round(n(r?.m) * 100) / 100);
  }
  if (await hayTabla('pacs_estudios')) at.estudiosN = n((await uno<{ n: number }>("SELECT COUNT(DISTINCT paciente_id) AS n FROM pacs_estudios WHERE estado IN ('solicitado','en_proceso') AND deleted_at IS NULL"))?.n);
  if (await hayTabla('certificados_medicos')) {
    at.certPorVencer = n((await uno<{ n: number }>("SELECT COUNT(DISTINCT paciente_id) AS n FROM certificados_medicos WHERE estado = 'activo' AND fecha_vencimiento BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 15 DAY)"))?.n);
  }
  if (await hayTabla('hc_alergias')) {
    at.alergiasCriticas = n((await uno<{ n: number }>(`SELECT COUNT(DISTINCT hc.paciente_id) AS n FROM hc_alergias a JOIN historia_clinica hc ON hc.id = a.historia_clinica_id
      JOIN pacientes p ON p.id = hc.paciente_id AND p.activo = 1 WHERE a.severidad IN ('severa','anafilaxia')`))?.n);
  }
  // Pirámide edad × sexo
  const bandas = ['0-12', '13-17', '18-29', '30-44', '45-59', '60+', 'nd'];
  const es: Record<'M' | 'F' | 'Otro', number[]> = { M: Array(7).fill(0), F: Array(7).fill(0), Otro: Array(7).fill(0) };
  for (const r of await sel<{ banda: string; sexo: string; c: number }>(`SELECT CASE
      WHEN p.fecha_nacimiento IS NULL OR p.fecha_nacimiento = '0000-00-00' THEN 'nd'
      WHEN TIMESTAMPDIFF(YEAR,p.fecha_nacimiento,CURDATE()) <= 12 THEN '0-12' WHEN TIMESTAMPDIFF(YEAR,p.fecha_nacimiento,CURDATE()) <= 17 THEN '13-17'
      WHEN TIMESTAMPDIFF(YEAR,p.fecha_nacimiento,CURDATE()) <= 29 THEN '18-29' WHEN TIMESTAMPDIFF(YEAR,p.fecha_nacimiento,CURDATE()) <= 44 THEN '30-44'
      WHEN TIMESTAMPDIFF(YEAR,p.fecha_nacimiento,CURDATE()) <= 59 THEN '45-59' ELSE '60+' END AS banda,
      COALESCE(NULLIF(p.sexo,''),'Otro') AS sexo, COUNT(*) AS c FROM pacientes p WHERE p.activo = 1 GROUP BY banda, sexo`)) {
    const sx = r.sexo === 'M' || r.sexo === 'F' ? r.sexo : 'Otro';
    es[sx][bandas.indexOf(r.banda)]! += n(r.c);
  }
  // Seguros: top 5 + «Otros»; «Sin seguro registrado» aparte y al final
  const seguros: { nombre: string; c: number }[] = [];
  let otros = 0;
  let sinSeg = 0;
  for (const r of await sel<{ s: string; c: number }>(`SELECT COALESCE(NULLIF(TRIM(hc.seguro_medico),''), 'Sin seguro registrado') AS s, COUNT(*) AS c ${FROM} WHERE p.activo = 1 GROUP BY s ORDER BY c DESC`)) {
    if (r.s === 'Sin seguro registrado') sinSeg = n(r.c);
    else if (seguros.length < 5) seguros.push({ nombre: r.s, c: n(r.c) });
    else otros += n(r.c);
  }
  if (otros) seguros.push({ nombre: 'Otros', c: otros });
  if (sinSeg) seguros.push({ nombre: 'Sin seguro registrado', c: sinSeg });
  const ult = await uno<{ id: number; nombre: string; created_at: Date | null }>("SELECT id, CONCAT(nombre,' ',apellido) AS nombre, created_at FROM pacientes WHERE activo = 1 ORDER BY id DESC LIMIT 1");
  return {
    activos, nuevosMes: n(b?.mes), nuevosMesAnt: n(b?.mes_ant), nuevosHoy: n(b?.hoy), nuevos30: n(b?.n30), conHc, sinHc: Math.max(0, activos - conHc),
    pctHc: activos ? Math.round((conHc / activos) * 100) : 0, compProm: Math.round(n(b?.comp)), incompletos: n(b?.inc), atencion: at,
    serie: await serieAltas(p, activos, hoy), edadSexo: { labels: ['0–12', '13–17', '18–29', '30–44', '45–59', '60+', 'Sin fecha'], ...es }, seguros,
    ultimo: ult ? { id: n(ult.id), nombre: ult.nombre, alta: ult.created_at ? new Date(ult.created_at).toISOString() : null } : null,
  };
}

/** Latido liviano para el «en vivo» (una consulta). */
export async function pulsoPacientes(): Promise<PulsoPacientes> {
  const r = await uno<{ activos: number; max_id: number }>('SELECT COUNT(*) AS activos, COALESCE(MAX(id),0) AS max_id FROM pacientes WHERE activo = 1');
  const u = await uno<{ id: number; nombre: string }>("SELECT id, CONCAT(nombre,' ',apellido) AS nombre FROM pacientes WHERE activo = 1 ORDER BY id DESC LIMIT 1");
  return { activos: n(r?.activos), maxId: n(r?.max_id), ultimo: u ? { id: n(u.id), nombre: u.nombre } : null };
}

/** Opciones de los filtros (seguros y empresas) y cuántos hay en la papelera. */
export async function opcionesPacientes(): Promise<OpcionesPacientes> {
  const seguros = (await sel<{ s: string }>("SELECT DISTINCT TRIM(seguro_medico) AS s FROM historia_clinica WHERE COALESCE(TRIM(seguro_medico),'') <> '' ORDER BY s")).map((x) => x.s);
  const empresas = (await hayTabla('empresas')) ? (await sel<{ id: number; nombre: string }>('SELECT id, nombre FROM empresas WHERE activo = 1 AND deleted_at IS NULL ORDER BY nombre')).map((e) => ({ id: n(e.id), nombre: e.nombre })) : [];
  const papelera = (await hayTabla('papelera_pacientes')) ? n((await uno<{ n: number }>('SELECT COUNT(*) AS n FROM papelera_pacientes'))?.n) : 0;
  return { seguros, empresas, papelera };
}
