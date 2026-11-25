import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { asientoMovimiento, validarFecha } from './asiento';
import { dinero, err, exigir, r2, s, type Quien } from './comun';
import { SIGNO, autoEmparejar, leerConc } from './conciliacion';
import { mover } from './movimientos';

/**
 * Acciones sobre una línea del extracto (fin-7d1): emparejar a mano con un movimiento del libro (mismo monto), soltarla,
 * ignorarla (p. ej. un movimiento que se anuló en el mismo día) o registrar desde ella lo que el libro no tiene
 * (comisiones, intereses, cargos) con su asiento si se elige la contrapartida. Solo en conciliaciones abiertas.
 */
export async function accionLinea(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para conciliar.');
  const lid = Number(i.linea_id) || 0, a = s(i.accion);
  const r = await tx(async (c) => {
    const l = await uno<{ id: number; cid: number; fecha: string; monto: number; descripcion: string; referencia: string; estado: string; movimiento_id: number | null }>(`SELECT id::int AS id,
        conciliacion_id::int AS cid, fecha::text AS fecha, monto::float AS monto, coalesce(descripcion, '') AS descripcion, coalesce(referencia, '') AS referencia, estado, movimiento_id::int AS movimiento_id
      FROM contabilidad.extracto_lineas WHERE id = :lid FOR UPDATE`, { lid }, c);
    if (!l) throw err('Esa línea no existe.', 404, 'no_encontrado');
    const k = await leerConc(c, l.cid, true);
    if (k.estado !== 'abierta') throw err('La conciliación está cerrada: reábrela para cambiarla.');
    if (a === 'emparejar') {
      const mid = Number(i.movimiento_id) || 0;
      const m = await uno<{ monto: number; conciliado: boolean }>(`SELECT (${SIGNO})::float AS monto, coalesce(m.conciliado, false) AS conciliado FROM contabilidad.banco_movimientos m
        WHERE m.id = :mid AND m.banco_id = :b AND m.deleted_at IS NULL`, { mid, b: k.banco_id }, c);
      if (!m) throw err('Ese movimiento no es de este banco.');
      if (m.conciliado) throw err('Ese movimiento ya está conciliado en otra conciliación.');
      if (Math.abs(m.monto - l.monto) >= 0.005) throw err(`Los montos no coinciden (banco ${dinero(l.monto)} · libro ${dinero(m.monto)}). Si el libro está mal, corrígelo primero.`);
      if (await uno(`SELECT 1 AS x FROM contabilidad.extracto_lineas WHERE conciliacion_id = :cid AND movimiento_id = :mid AND id <> :lid`, { cid: l.cid, mid, lid }, c)) throw err('Ese movimiento ya está emparejado con otra línea.');
      await ej(`UPDATE contabilidad.extracto_lineas SET movimiento_id = :mid, estado = 'emparejada', auto = false WHERE id = :lid`, { mid, lid }, c);
      return 'Línea emparejada.';
    }
    if (a === 'soltar') { await ej(`UPDATE contabilidad.extracto_lineas SET movimiento_id = NULL, estado = 'pendiente', auto = false WHERE id = :lid`, { lid }, c); return 'Línea pendiente otra vez.'; }
    if (a === 'ignorar') {
      if (l.estado !== 'pendiente') throw err('Solo se ignora una línea pendiente.');
      await ej(`UPDATE contabilidad.extracto_lineas SET estado = 'ignorada' WHERE id = :lid`, { lid }, c);
      return 'Línea ignorada (no cuenta en la diferencia).';
    }
    if (a === 'registrar') {
      if (l.estado !== 'pendiente') throw err('Esa línea ya está resuelta.');
      await validarFecha(l.fecha, c);
      const tipo = l.monto > 0 ? (s(i.mov) === 'deposito' ? 'deposito' : 'nota_credito') : s(i.mov) === 'retiro' ? 'retiro' : 'cargo';
      const desc = (s(i.descripcion).trim() || l.descripcion || 'Según extracto bancario').slice(0, 250);
      const m = await mover(c, 'banco', k.banco_id, tipo, r2(Math.abs(l.monto)), l.fecha, desc, { ref: l.referencia.slice(0, 120), origen: 'conciliacion' }, q.uid);
      const contra = Number(i.contrapartida_id) || 0, asiento = contra ? await asientoMovimiento(c, 'banco', m.movId, contra, q.uid) : '';
      await ej(`UPDATE contabilidad.extracto_lineas SET movimiento_id = :mid, estado = 'creada' WHERE id = :lid`, { mid: m.movId, lid }, c);
      return `Registrado en el libro${asiento ? ` con el asiento ${asiento}` : ' (sin asiento: contabilízalo luego en la cuenta)'}.`;
    }
    if (a === 'volver') {
      if (l.estado !== 'ignorada') throw err('Solo se recupera una línea ignorada.');
      await ej(`UPDATE contabilidad.extracto_lineas SET estado = 'pendiente' WHERE id = :lid`, { lid }, c);
      return 'Línea pendiente otra vez.';
    }
    throw err('Acción no reconocida.');
  });
  await registrarLog(q.uid, `conciliacion_${a}`, 'tesoreria', `Conciliación: ${r} (línea #${lid})`, p, { referencia: lid });
  return { mensaje: r };
}

export async function reEmparejar(q: Quien, i: Record<string, unknown>) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para conciliar.');
  const cid = Number(i.id) || 0;
  const n = await tx(async (c) => { const k = await leerConc(c, cid, true); if (k.estado !== 'abierta') throw err('La conciliación está cerrada.'); return autoEmparejar(c, cid); });
  return { mensaje: n ? `${n} línea(s) emparejadas solas.` : 'No se encontraron más coincidencias por monto y fecha.' };
}
