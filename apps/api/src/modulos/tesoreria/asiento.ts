import { uno, ej, type Cliente } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import { nuevoAsiento, periodoDe, siguienteNumero } from '../agenda/contab';
import { T, err, r2 } from './comun';

/**
 * Asiento de un movimiento de caja o banco (ctbAsientoMovimiento del CRM), dentro de la transacción de quien llama:
 * entrada → Debe caja/banco · Haber contrapartida; salida → Debe contrapartida · Haber caja/banco. Respeta los períodos
 * cerrados y usa el «Diario para movimientos de caja y banco» (o el de gastos) de Contabilidad › Ajustes.
 */
export async function diarioMov(c: Cliente) {
  const id = (await cfgNum('diario_movimientos_id', 0, 0, 1e12)) || (await cfgNum('diario_gastos_id', 0, 0, 1e12));
  const d = id ? await uno<{ id: number; codigo: string }>(`SELECT id::int AS id, codigo FROM contabilidad.diarios WHERE id = :id AND deleted_at IS NULL`, { id }, c) : null;
  if (!d) throw err('Elige el «Diario para movimientos de caja y banco» en Contabilidad › Ajustes para crear el asiento.');
  return d;
}

export async function validarFecha(fecha: string, c?: Cliente) {
  const p = await periodoDe(fecha, c);
  if (p.cerrado) throw err(`El período ${p.nombre || 'de esa fecha'} está cerrado: no se registran ni cambian movimientos en él.`);
  return p;
}

export async function asientoMovimiento(c: Cliente, t: 'banco' | 'caja', movId: number, contraId: number, uid: number): Promise<string> {
  const m = await uno<{ fecha: string; tipo: string; monto: number; descripcion: string; asiento_id: number | null; padre: number; auto: boolean }>(`SELECT m.fecha::text AS fecha, m.tipo,
      m.monto::float AS monto, coalesce(m.descripcion, '') AS descripcion, m.asiento_id::int AS asiento_id, m.${T[t].padre}::int AS padre,
      (m.origen = 'auto' OR coalesce(m.descripcion, '') ~ '^(Ingreso por cita #|Reversión cita #|Pago de gasto #|Reversión gasto #)') AS auto
    FROM ${T[t].mov} m WHERE m.id = :movId AND m.deleted_at IS NULL FOR UPDATE`, { movId }, c);
  if (!m) throw err('Movimiento no encontrado.', 404, 'no_encontrado');
  if (m.asiento_id) throw err('Ese movimiento ya tiene asiento.');
  if (m.auto) throw err('Ese movimiento lo creó el sistema (cobro de cita o pago de gasto) y ya está en su asiento.');
  const per = await validarFecha(m.fecha, c);
  const pa = await uno<{ nombre: string; cta: number | null }>(`SELECT ${T[t].nombre} AS nombre, b.cuenta_contable_id::int AS cta FROM ${T[t].tabla} b WHERE b.id = :id`, { id: m.padre }, c);
  if (!pa) throw err('La caja o el banco del movimiento ya no existe.');
  if (!pa.cta) throw err(`«${pa.nombre}» no tiene cuenta contable: edítala y elígela.`);
  if (contraId === pa.cta) throw err('La contrapartida no puede ser la misma cuenta de la caja o banco.');
  if (!(await uno(`SELECT 1 FROM contabilidad.cuentas WHERE id = :id AND deleted_at IS NULL AND coalesce(permite_movimiento, true)`, { id: contraId }, c))) throw err('La contrapartida no existe o no permite movimiento.');
  const d = await diarioMov(c), numero = await siguienteNumero(d.codigo, c), monto = r2(m.monto), salida = ['gasto', 'retiro', 'cargo'].includes(m.tipo);
  const desc = `${m.tipo.charAt(0).toUpperCase()}${m.tipo.slice(1).replace('_', ' ')} en «${pa.nombre}»${m.descripcion.trim() ? ` — ${m.descripcion.trim()}` : ''}`.slice(0, 250);
  const lin = salida ? [{ cuenta: contraId, debe: monto, haber: 0 }, { cuenta: pa.cta, debe: 0, haber: monto }] : [{ cuenta: pa.cta, debe: monto, haber: 0 }, { cuenta: contraId, debe: 0, haber: monto }];
  const aid = await nuevoAsiento(c, { numero, diario: d.id, fecha: m.fecha, periodo: per.id, ref: `mov:${t}:${movId}`, desc, monto, uid }, lin.map((x) => ({ ...x, desc })));
  await ej(`UPDATE ${T[t].mov} SET asiento_id = :aid, origen = coalesce(origen, 'manual') WHERE id = :movId`, { aid, movId }, c);
  return numero;
}
