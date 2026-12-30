import { avisarCaja, despacharLuego } from '../avisos/eventos';
import { DENOMINACIONES, contarEfectivo, diferenciaCaja, esperadoCaja, redondear2 as r2 } from '@ecovita/shared';
import { ej, tx, uno } from '@/lib/pg';
import { cfgBool, cfgNum } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { totalesDe } from './caja';
import { verificarPassword } from '@/lib/auth/password';
import { err, exigir, puede, s, type Quien } from './comun';

/**
 * ag-2 · Cierre del turno (decisiones de Carlos del 27-nov: manda el cierre de Ventas).
 * - Cada cajero cierra su turno abierto. Un supervisor («Supervisar caja») puede cerrar el turno de otra persona: el que
 *   quedó abierto o es de ayer (H6), o uno en revisión.
 * - Si la diferencia pasa la tolerancia, el turno queda **por aprobar** (§4.8). Un supervisor que no sea el cajero lo aprueba
 *   o pide un reconteo; el reconteo pasa el turno a **revisión**.
 * - Reabrir también pasa a revisión (H5): ese turno ya no recibe cobros nuevos, solo se vuelve a contar y cerrar.
 *   El cierre anterior queda guardado en `cierres` (H16).
 */
const SUP = 'puede_supervisar_caja' as const;
const guardarCierre = (t: Parameters<typeof ej>[2], id: number, uid: number, motivo: string) => ej(`UPDATE ventas.caja_sesiones SET cierres = coalesce(cierres, '[]'::jsonb) ||
    jsonb_build_array(jsonb_build_object('cerrada_en', cerrada_en, 'cerrada_por', cerrada_por, 'esperado_efectivo', esperado_efectivo, 'contado_efectivo', contado_efectivo,
    'diferencia', diferencia, 'totales', totales, 'conteo', conteo, 'notas', notas_cierre, 'reabierta_en', now(), 'reabierta_por', :u::bigint, 'motivo', :m::text)) WHERE id = :id`,
{ u: uid, m: motivo, id }, t);

export async function cerrarCaja(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para cerrar caja.');
  const id = Number(i.id) || 0, c0 = (i.conteo ?? null) as Record<string, unknown> | null, notas = s(i.notas).trim().slice(0, 500);
  const conteo = c0 ? Object.fromEntries(DENOMINACIONES.map((d) => [String(d), Math.max(0, Math.floor(Number(c0[String(d)]) || 0))]).filter(([, n]) => Number(n) > 0)) : null;
  const contado = conteo ? contarEfectivo(conteo) : r2(Math.max(0, Number(i.contado) || 0));
  // ag-2b §4.1 (Carlos): quien recibe el dinero confirma con su usuario y su contraseña (no puede ser el cajero)
  let recibe: { id: number; nombre: string } | null = null;
  if (s(i.recibe_usuario).trim()) {
    const u = await uno<{ id: number; nombre: string; hash: string }>(`SELECT id::int AS id, coalesce(nullif(nombre, ''), usuario) AS nombre, password_hash AS hash
      FROM seguridad.usuarios WHERE lower(usuario) = lower(:u) AND activo AND deleted_at IS NULL`, { u: s(i.recibe_usuario).trim() });
    if (!u?.hash || !(await verificarPassword(s(i.recibe_clave), u.hash))) throw err('El usuario o la contraseña de quien recibe no son correctos.', 400, 'recibe');
    recibe = { id: u.id, nombre: u.nombre };
  }
  const r = await tx(async (t) => {
    const c = await uno<{ id: number; numero: string; fondo: number; usuario_id: number; reconteos: number }>(`SELECT id::int AS id, numero, fondo::float AS fondo, usuario_id::int AS usuario_id, reconteos
      FROM ventas.caja_sesiones WHERE ${id ? `id = :id AND estado IN ('abierta', 'revision')` : `usuario_id = :u AND estado = 'abierta'`} FOR UPDATE`, { id, u: q.uid }, t);
    if (!c) throw err(id ? 'Ese turno no existe o ya no está abierto.' : 'No tienes un turno de caja abierto.');
    if (c.usuario_id !== q.uid) exigir(q, SUP, 'Solo un supervisor de caja cierra el turno de otra persona.');
    if (recibe && recibe.id === c.usuario_id) throw err('Quien recibe el dinero no puede ser el mismo cajero.', 400, 'recibe');
    const tot = await totalesDe(c.id, t), esperado = esperadoCaja(c.fondo, tot), dif = diferenciaCaja(contado, esperado), tol = await cfgNum('caja_diferencia_tolerada', 100, 0, 1e6);
    // ag-2c §4.7: en el cierre ciego, si el primer conteo no cuadra, se guarda y se pide un reconteo (sin decir cuánto falta)
    const ciego = c.usuario_id === q.uid && !puede(q, SUP) && (await cfgBool('caja_cierre_ciego', false));
    if (ciego && Math.abs(dif) > tol && !c.reconteos) {
      await ej(`UPDATE ventas.caja_sesiones SET primer_contado = :con, reconteos = 1 WHERE id = :id`, { con: contado, id: c.id }, t);
      return { reconteo: true as const, numero: c.numero, contado };
    }
    if (Math.abs(dif) > tol && notas.length < 5)
      throw err(ciego ? 'Sigue sin cuadrar: explica en las notas qué pasó. El turno quedará por aprobar.' : `La diferencia (${dif.toFixed(2)}) pasa de lo tolerado (${tol.toFixed(2)}): explica en las notas qué pasó.`, 400, 'diferencia');
    const estado = Math.abs(dif) > tol ? 'por_aprobar' : 'cerrada';
    await ej(`UPDATE ventas.caja_sesiones SET estado = :estado, cerrada_en = now(), cerrada_por = :u, esperado_efectivo = :esp, contado_efectivo = :con, diferencia = :dif,
        totales = :tot::jsonb, conteo = :conteo::jsonb, notas_cierre = :notas, aprobada_por = NULL, aprobada_en = NULL, motivo_aprobacion = NULL,
        recibido_por = :rec, recibido_en = CASE WHEN :rec::bigint IS NULL THEN NULL ELSE now() END, primer_contado = coalesce(primer_contado, :con) WHERE id = :id`,
    { estado, rec: recibe?.id ?? null, u: q.uid, esp: esperado, con: contado, dif, tot: JSON.stringify(tot), conteo: conteo ? JSON.stringify(conteo) : null, notas: notas || null, id: c.id }, t);
    await avisarCaja(t, c.numero, c.usuario_id, tot.total, dif, estado); // avisos al celular
    return { reconteo: false as const, numero: c.numero, total: tot.total, dif, estado, ajeno: c.usuario_id !== q.uid, recibe: recibe?.nombre ?? '' };
  });
  if (r.reconteo) {
    await registrarLog(q.uid, 'caja_reconteo', 'ventas', `Primer conteo de ${r.numero} (${r.contado.toFixed(2)}) no cuadra: se pidió reconteo (cierre ciego)`, p);
    return { mensaje: 'El conteo no cuadra con lo esperado. Vuelve a contar el efectivo con calma y ciérralo otra vez.', estado: 'abierta', reconteo: true };
  }
  despacharLuego();
  await registrarLog(q.uid, 'caja_cierre', 'ventas', `Cerró ${r.ajeno ? 'el turno ajeno' : 'la caja'} ${r.numero}: cobrado ${r.total.toFixed(2)}, diferencia en efectivo ${r.dif.toFixed(2)}${r.estado === 'por_aprobar' ? ' · por aprobar' : ''}${r.recibe ? ` · recibió ${r.recibe}` : ''}`, p);
  const dif = r.dif === 0 ? 'Cuadró exacto.' : `Diferencia: RD$ ${r.dif.toFixed(2)} (${r.dif > 0 ? 'sobrante' : 'faltante'}).`;
  return { mensaje: `Caja ${r.numero} cerrada. Cobrado: RD$ ${r.total.toLocaleString('es-DO', { minimumFractionDigits: 2 })}. ${dif}${r.estado === 'por_aprobar' ? ' Pasa la tolerancia: queda por aprobar por un supervisor.' : ''}`, estado: r.estado };
}

/** §4.8: el supervisor (que no es el cajero) aprueba la diferencia o pide un reconteo (el turno pasa a revisión). */
export async function aprobarCaja(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, SUP, 'Necesitas el permiso «Supervisar caja».');
  const id = Number(i.id) || 0, reconteo = i.accion === 'reconteo', motivo = s(i.motivo).trim().slice(0, 300);
  if (motivo.length < 5) throw err(reconteo ? 'Escribe por qué hay que volver a contar.' : 'Escribe el motivo de la aprobación.');
  const c = await tx(async (t) => {
    const x = await uno<{ numero: string; usuario_id: number }>(`SELECT numero, usuario_id::int AS usuario_id FROM ventas.caja_sesiones WHERE id = :id AND estado = 'por_aprobar' FOR UPDATE`, { id }, t);
    if (!x) throw err('Ese turno no está por aprobar.', 404, 'no_encontrado');
    if (x.usuario_id === q.uid && q.claims.rol !== 'superadmin') throw err('No puedes aprobar tu propio turno: lo aprueba otro supervisor.', 403, 'propio');
    if (reconteo) { await guardarCierre(t, id, q.uid, `Reconteo: ${motivo}`); await ej(`UPDATE ventas.caja_sesiones SET estado = 'revision' WHERE id = :id`, { id }, t); }
    else {
      await ej(`UPDATE ventas.caja_sesiones SET estado = 'cerrada', aprobada_por = :u, aprobada_en = now(), motivo_aprobacion = :m WHERE id = :id`, { u: q.uid, m: motivo, id }, t);
      const d = await uno<{ dif: number; total: number }>(`SELECT coalesce(diferencia, 0)::float AS dif, coalesce((totales->>'total')::float, 0) AS total FROM ventas.caja_sesiones WHERE id = :id`, { id }, t);
      await avisarCaja(t, x.numero, x.usuario_id, d?.total ?? 0, d?.dif ?? 0, 'cerrada', q.uid);
    }
    return x;
  });
  if (!reconteo) despacharLuego();
  await registrarLog(q.uid, reconteo ? 'caja_reconteo' : 'caja_aprobacion', 'ventas', `${reconteo ? 'Pidió reconteo de' : 'Aprobó la diferencia de'} la caja ${c.numero}: ${motivo}`, p, { referencia: id });
  return { mensaje: reconteo ? `Caja ${c.numero} en revisión: hay que volver a contarla.` : `Diferencia de la caja ${c.numero} aprobada.` };
}

export async function reabrirCaja(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, SUP, 'Solo un supervisor de caja reabre un turno.');
  const id = Number(i.id) || 0, motivo = s(i.motivo).trim().slice(0, 300);
  if (motivo.length < 5) throw err('Escribe el motivo de la reapertura.');
  const c = await tx(async (t) => {
    const x = await uno<{ numero: string }>(`SELECT numero FROM ventas.caja_sesiones WHERE id = :id AND estado IN ('cerrada', 'por_aprobar') FOR UPDATE`, { id }, t);
    if (!x) throw err('Esa caja no existe o no está cerrada.', 404, 'no_encontrado');
    await guardarCierre(t, id, q.uid, motivo); // flu-2 / H16
    await ej(`UPDATE ventas.caja_sesiones SET estado = 'revision', reabierta_en = now(), reabierta_por = :u, motivo_reapertura = :m WHERE id = :id`, { u: q.uid, m: motivo, id }, t);
    return x;
  });
  await registrarLog(q.uid, 'caja_reapertura', 'ventas', `Reabrió la caja ${c.numero} en revisión: ${motivo}`, p, { referencia: id });
  return { mensaje: `Caja ${c.numero} en revisión: vuelve a contarla y ciérrala. No recibe cobros nuevos.` };
}
