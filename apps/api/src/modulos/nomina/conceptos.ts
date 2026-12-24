import { conceptoSchema, type ConceptoNomina } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { duplicado, exigirEditar, puede, validar, type Quien } from './comun';

/**
 * Catálogo de conceptos de nómina (nom-2, §3.1). Los del sistema siguen la ley: de ellos solo se cambia la cuenta
 * contable. Los propios se crean, se editan y se desactivan (no se borran: las novedades los guardan).
 */
export async function listarConceptos(): Promise<ConceptoNomina[]> {
  return sel<ConceptoNomina>(`SELECT c.id::int, c.clave, c.nombre, c.tipo, c.forma, c.cotiza_tss, c.grava_isr, c.regalia, c.base_legal,
      c.manual, c.sistema, c.activo, c.cuenta_id::int, nullif(concat_ws(' ', k.codigo, k.nombre), '') AS cuenta
    FROM nomina.conceptos c LEFT JOIN contabilidad.cuentas k ON k.id = c.cuenta_id
    WHERE c.deleted_at IS NULL ORDER BY c.tipo DESC, c.sistema DESC, c.nombre`);
}

export async function guardarConcepto(q: Quien, i: unknown, p: Peticion) {
  exigirEditar(q);
  const d = validar(conceptoSchema, i);
  if (d.cuenta_id && !(await uno(`SELECT 1 FROM contabilidad.cuentas WHERE id = :id AND deleted_at IS NULL`, { id: d.cuenta_id })))
    throw new HttpError(400, 'Esa cuenta contable no existe.', 'cuenta_id');
  if (d.id) {
    const actual = await uno<{ sistema: boolean }>(`SELECT sistema FROM nomina.conceptos WHERE id = :id AND deleted_at IS NULL`, { id: d.id });
    if (!actual) throw new HttpError(404, 'Ese concepto ya no existe: actualiza la lista.', 'no_encontrado');
    if (actual.sistema) {
      await ej(`UPDATE nomina.conceptos SET cuenta_id = :cta WHERE id = :id`, { cta: d.cuenta_id, id: d.id });
      await registrarLog(q.uid, 'concepto', 'nomina', `Cuenta contable del concepto #${d.id} cambiada`, p, { referencia: d.id });
      return { mensaje: 'Cuenta contable guardada. Las reglas de ley del concepto no se cambian.' };
    }
  }
  const v = {
    id: d.id ?? 0, n: d.nombre, t: d.tipo, f: d.forma, tss: d.tipo === 'ingreso' && d.cotiza_tss, isr: d.tipo === 'ingreso' && d.grava_isr,
    reg: d.tipo === 'ingreso' && d.regalia, base: d.tipo === 'descuento' ? d.base_legal : null, a: d.activo, cta: d.cuenta_id,
  };
  let ref = 0;
  try {
    const ok = d.id
      ? (await ej(`UPDATE nomina.conceptos SET nombre = :n, tipo = :t, forma = :f, cotiza_tss = :tss, grava_isr = :isr, regalia = :reg,
          base_legal = :base, activo = :a, cuenta_id = :cta WHERE id = :id AND NOT sistema AND deleted_at IS NULL`, v)) && d.id
      : (await uno<{ id: number }>(`INSERT INTO nomina.conceptos (nombre, tipo, forma, cotiza_tss, grava_isr, regalia, base_legal, activo, cuenta_id)
          VALUES (:n, :t, :f, :tss, :isr, :reg, :base, :a, :cta) RETURNING id::int`, v))?.id;
    if (!ok) throw new HttpError(404, 'Ese concepto ya no existe: actualiza la lista.', 'no_encontrado');
    ref = ok;
  } catch (e) { duplicado(e, 'Ya hay un concepto con ese nombre.', 'nombre'); }
  await registrarLog(q.uid, 'concepto', 'nomina', `Concepto «${d.nombre}» guardado`, p, { referencia: ref });
  return { mensaje: 'Concepto guardado.' };
}

type Opcion = { valor: string; nombre: string; saldo: number };
const ACT = `deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo'`;
/** Opciones de los formularios: cuentas contables de movimiento y, a quien paga la nómina, las cajas y los bancos. */
export async function catalogoNomina(q: Quien) {
  const [cuentas, cajas, bancos] = await Promise.all([
    sel<{ id: number; codigo: string; nombre: string }>(`SELECT id::int, coalesce(codigo, '') AS codigo, nombre FROM contabilidad.cuentas
      WHERE ${ACT} AND coalesce(permite_movimiento, true) ORDER BY codigo, nombre`),
    puede(q, 'puede_pagar_nomina') ? sel<Opcion>(`SELECT 'caja:' || id AS valor, nombre, coalesce(saldo_actual, 0)::float AS saldo FROM contabilidad.caja_chica WHERE ${ACT} ORDER BY nombre`) : [],
    puede(q, 'puede_pagar_nomina') ? sel<Opcion>(`SELECT 'banco:' || id AS valor, nombre_banco || ' · ' || right(coalesce(numero_cuenta, ''), 4) AS nombre,
      coalesce(saldo_actual, 0)::float AS saldo FROM contabilidad.bancos WHERE ${ACT} ORDER BY nombre_banco`) : [],
  ]);
  return { cuentas, origenes: [...cajas, ...bancos] };
}
