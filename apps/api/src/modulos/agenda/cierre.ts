import { redondear2 } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { SOLO_EN_VENTAS, err, esFecha, exigir, hoyRd, log, puede, sumarDias, type Quien } from './comun';
import type { Peticion } from '../acceso/registro';
import { papel } from './impresos';
import { autoCierre, porCobrar, totalAnterior } from './cierreAuto';

/**
 * Recibo de cierre (agenda-cierre.php): lo cobrado en un día, semana, mes, año o rango, por método de pago y banco, con
 * la serie por día (o por mes en rangos largos) y la lista de cobros para elegir cuáles entran. Solo es un reporte: no
 * toca pagos ni asientos. Cuenta solo lo cobrado (pagado_at), por la fecha del cobro. Las completadas sin cobro van aparte
 * como «Por cobrar» (flu-1 / H7, Carlos 26-nov: en el CRM PHP se sumaban como si fueran dinero).
 * Lo cobrado con factura (desde la Agenda o el POS) va solo en el cierre de Ventas (flu-1, D2).
 */
type P = 'dia' | 'semana' | 'mes' | 'anio' | 'rango';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const finMes = (f: string) => new Date(Date.UTC(Number(f.slice(0, 4)), Number(f.slice(5, 7)), 0)).toISOString().slice(0, 10);
const dm = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;
const dmy = (f: string) => `${dm(f)}/${f.slice(0, 4)}`;
const dias = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

export function periodo(p: P, f: string, desde?: string, hasta?: string): [string, string] {
  if (p === 'semana') { const l = sumarDias(f, -((new Date(`${f}T00:00:00Z`).getUTCDay() + 6) % 7)); return [l, sumarDias(l, 6)]; }
  if (p === 'mes') return [`${f.slice(0, 8)}01`, finMes(f)];
  if (p === 'anio') return [`${f.slice(0, 4)}-01-01`, `${f.slice(0, 4)}-12-31`];
  if (p === 'rango') {
    let [a, b] = [esFecha(desde) ? desde : f, esFecha(hasta) ? hasta : f];
    if (b < a) [a, b] = [b, a];
    if (dias(a, b) > 366) b = sumarDias(a, 366);
    return [a, b];
  }
  return [f, f];
}

export async function cierre(q: Quien, g: URLSearchParams) {
  exigir(puede(q, 'puede_ver_citas'));
  const p = (['dia', 'semana', 'mes', 'anio', 'rango'].includes(g.get('p') ?? '') ? g.get('p') : 'dia') as P;
  const f = esFecha(g.get('f')) ? g.get('f')! : hoyRd();
  const [desde, hasta] = periodo(p, f, g.get('desde') ?? undefined, g.get('hasta') ?? undefined);
  const metodo = Number(g.get('metodo')) || 0;
  const medico = Number(g.get('medico')) || 0;
  const nombres = g.get('nombres') !== '0';
  const excluir = new Set((g.get('excluir') ?? '').split(',').filter((x) => /^\d+$/.test(x)).slice(0, 500).map(Number));
  if (dias(desde, hasta) < 0) throw err('Rango no válido.');

  const filas = await sel<Record<string, unknown>>(`SELECT c.id, coalesce(nullif(trim(c.nombre), ''), nullif(trim(coalesce(c.paciente_nombre, '') || ' ' || coalesce(c.paciente_apellido, '')), ''), 'Sin nombre') AS nombre, c.paciente_id, to_char(c.pagado_at AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI:SS') AS ff,
      coalesce(c.monto_pagado, c.costo_final, 0)::float8 AS monto, c.metodo_pago_id, tp.nombre AS metodo, bk.id AS banco_id, bk.nombre_banco, right(bk.numero_cuenta, 4) AS cta4
    FROM agenda.citas c LEFT JOIN contabilidad.tipos_pago tp ON tp.id = c.metodo_pago_id
    LEFT JOIN contabilidad.bancos bk ON c.cuenta_destino_tipo = 'banco' AND bk.id = c.banco_destino_id
    WHERE c.deleted_at IS NULL AND c.estado <> 'cancelada' AND c.pagado_at IS NOT NULL
      -- flu-1 / D2 (Carlos): lo cobrado con factura vigente cuyo cobro está en un turno de Ventas se cuenta SOLO allá
      ${SOLO_EN_VENTAS}
      AND (c.pagado_at AT TIME ZONE 'America/Santo_Domingo')::date BETWEEN :d::date AND :h::date -- ag-2 / H8: la zona va explícita (con PgBouncer no hay SET de sesión)
      ${metodo > 0 ? 'AND c.metodo_pago_id = :m' : metodo === -1 ? 'AND c.metodo_pago_id IS NULL' : ''} ${medico > 0 ? 'AND (c.medico_id = :med OR EXISTS (SELECT 1 FROM agenda.cita_estudios x WHERE x.cita_id = c.id AND x.medico_id = :med AND x.deleted_at IS NULL))' : ''}
    ORDER BY ff, c.id`, { d: desde, h: hasta, m: metodo, med: medico });

  // Banco: si dos cuentas son del mismo banco, se distinguen con los 4 últimos dígitos
  const nb = new Map<number, [string, string]>();
  for (const r of filas) if (r.banco_id) nb.set(Number(r.banco_id), [String(r.nombre_banco ?? '').trim() || 'Banco', String(r.cta4 ?? '')]);
  const rep = new Map<string, number>();
  for (const [n] of nb.values()) rep.set(n.toLowerCase(), (rep.get(n.toLowerCase()) ?? 0) + 1);
  const banco = (r: Record<string, unknown>) => {
    if (r.banco_id) { const [n, c4] = nb.get(Number(r.banco_id))!; return rep.get(n.toLowerCase())! > 1 && c4 ? `${n} ·${c4}` : n; }
    return /transfer/i.test(String(r.metodo ?? '')) ? 'Banco no indicado' : '';
  };
  const pac = (r: Record<string, unknown>) => (r.paciente_id ? `id:${String(r.paciente_id)}` : `n:${String(r.nombre ?? '').trim().toLowerCase()}`);

  const porMes = dias(desde, hasta) > 62;
  const usadas = filas.filter((r) => !excluir.has(Number(r.id)));
  const met = new Map<string, { nombre: string; id: number; n: number; total: number; pacs: Set<string>; bancos: Map<string, { nombre: string; n: number; total: number; pacs: Set<string> }> }>();
  const serie = new Map<string, { k: string; n: number; total: number }>();
  let total = 0;
  for (const r of usadas) {
    const monto = Number(r.monto) || 0;
    const k = (r.metodo as string) || 'Sin método';
    total += monto;
    const m = met.get(k) ?? { nombre: k, id: r.metodo_pago_id ? Number(r.metodo_pago_id) : -1, n: 0, total: 0, pacs: new Set(), bancos: new Map() };
    m.n++; m.total += monto; m.pacs.add(pac(r)); met.set(k, m);
    const b = banco(r);
    if (b) { const x = m.bancos.get(b) ?? { nombre: b, n: 0, total: 0, pacs: new Set() }; x.n++; x.total += monto; x.pacs.add(pac(r)); m.bancos.set(b, x); }
    const sk = String(r.ff).slice(0, porMes ? 7 : 10);
    const s = serie.get(sk) ?? { k: sk, n: 0, total: 0 }; s.n++; s.total += monto; serie.set(sk, s);
  }
  const serieTodo: { k: string; n: number; total: number }[] = [];
  for (let d = desde; d <= hasta; d = porMes ? sumarDias(finMes(d), 1) : sumarDias(d, 1)) {
    const k = d.slice(0, porMes ? 7 : 10);
    serieTodo.push(serie.get(k) ?? { k, n: 0, total: 0 });
  }
  const r2 = redondear2;
  const dw = DIAS[new Date(`${desde}T00:00:00Z`).getUTCDay()]!;
  const etiqueta = p === 'dia' ? `${dw[0]!.toUpperCase()}${dw.slice(1)} ${dmy(desde)}` : p === 'semana' ? `Semana del ${dm(desde)} al ${dmy(hasta)}`
    : p === 'mes' ? `${MESES[Number(desde.slice(5, 7)) - 1]!.replace(/^./, (x) => x.toUpperCase())} ${desde.slice(0, 4)}` : p === 'anio' ? `Año ${desde.slice(0, 4)}` : `Del ${dmy(desde)} al ${dmy(hasta)}`;
  const filtros: string[] = [];
  if (metodo) filtros.push(metodo === -1 ? 'Sin método' : (await uno<{ n: string }>('SELECT nombre AS n FROM contabilidad.tipos_pago WHERE id = :id', { id: metodo }))?.n ?? 'Método');
  if (medico) filtros.push((await uno<{ n: string }>(`SELECT trim(coalesce(nombre, '') || ' ' || coalesce(apellido, '')) AS n FROM clinico.medicos WHERE id = :id`, { id: medico }))?.n ?? 'Médico');
  const mejor = serieTodo.filter((s) => s.total > 0).sort((a, b) => b.total - a.total)[0] ?? null;
  // Paciente de cada cobro como número anónimo (para contar pacientes por grupo sin exponer nombres) y quien imprime el cierre
  const pacN = new Map<string, number>();
  const pacDe = (r: Record<string, unknown>) => { const k = pac(r); if (!pacN.has(k)) pacN.set(k, pacN.size + 1); return pacN.get(k)!; };
  const quien = (await uno<{ n: string }>('SELECT nombre AS n FROM seguridad.usuarios WHERE id = :u', { u: q.uid }))?.n ?? '';
  return {
    quien, p, desde, hasta, etiqueta, filtros, porMes, nombres, total: r2(total), n: usadas.length, nTodos: filas.length,
    titulo: { dia: 'CIERRE DEL DÍA', semana: 'CIERRE DE LA SEMANA', mes: 'CIERRE DEL MES', anio: 'CIERRE DEL AÑO', rango: 'CIERRE DEL PERÍODO' }[p],
    pacientes: new Set(usadas.map(pac)).size, mejor: mejor && { ...mejor, total: r2(mejor.total) },
    metodos: [...met.values()].sort((a, b) => b.total - a.total).map((m) => ({
      nombre: m.nombre, id: m.id, n: m.n, pac: m.pacs.size, total: r2(m.total),
      bancos: [...m.bancos.values()].sort((a, b) => b.total - a.total).map((b) => ({ nombre: b.nombre, n: b.n, pac: b.pacs.size, total: r2(b.total) })),
    })),
    serie: serieTodo.map((s) => ({ ...s, total: r2(s.total) })),
    cobros: filas.map((r) => ({ id: Number(r.id), nombre: nombres ? String(r.nombre ?? '') : null, metodo: (r.metodo as string) || 'Sin método', banco: banco(r),
      monto: r2(Number(r.monto) || 0), f: String(r.ff), entra: !excluir.has(Number(r.id)), pac: pacDe(r) })),
    porCobrar: await porCobrar(desde, hasta, medico), papel: await papel(), anterior: await totalAnterior(desde, hasta, metodo, medico), auto: await autoCierre(q),
  };
}

/** ag-2 / H12: la impresión del cierre queda en la bitácora con el período, los filtros y si fue parcial (docs/seguridad.md). */
export async function cierreImpreso(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_ver_citas'));
  const f = (v: unknown) => (esFecha(String(v ?? '')) ? String(v) : '?'), n = Number(i.n) || 0, todos = Number(i.todos) || 0;
  await log(q, 'imprimir_cierre', `Imprimió el cierre ${String(i.p ?? '').slice(0, 10)} del ${f(i.desde)} al ${f(i.hasta)}${n !== todos ? ` · PARCIAL ${n} de ${todos}` : ''}${i.filtros ? ` · ${String(i.filtros).slice(0, 120)}` : ''}`, p);
  return { ok: true as const };
}
