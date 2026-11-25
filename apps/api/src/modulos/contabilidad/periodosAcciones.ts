import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { s, type Quien } from '../tesoreria/comun';
import { eliminarPeriodo, guardarContable, guardarFiscal } from './periodos';
import { aperturaSiguiente, generarPeriodos } from './periodosGenerar';

/** Acciones de la pestaña Períodos que no son cerrar/reabrir (fin-8b1): cada una queda en la bitácora. */
const log = (q: Quien, a: string, d: string, p: Peticion, id: number) => registrarLog(q.uid, a, 'contabilidad', d, p, { referencia: id });

export async function fiscalGuardar(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const id = await guardarFiscal(q, i);
  await log(q, Number(i.id) ? 'periodo_fiscal_editar' : 'periodo_fiscal_crear', `Año fiscal «${s(i.nombre) || id}» ${Number(i.id) ? 'editado' : 'creado'}`, p, id);
  return { ok: true as const, id, mensaje: Number(i.id) ? 'Año fiscal guardado.' : 'Año fiscal creado. Ahora genera sus meses.' };
}
export async function contableGuardar(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const id = await guardarContable(q, i);
  await log(q, Number(i.id) ? 'periodo_editar' : 'periodo_crear', `Período «${s(i.nombre)}» ${Number(i.id) ? 'editado' : 'creado'}`, p, id);
  return { ok: true as const, id, mensaje: 'Período guardado.' };
}
export async function periodoEliminar(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const tipo = i.tipo === 'fiscal' ? 'fiscal' : 'contable', id = Number(i.id) || 0;
  await eliminarPeriodo(q, tipo, id);
  await log(q, `periodo_${tipo}_eliminar`, `${tipo === 'fiscal' ? 'Año fiscal' : 'Período'} #${id} eliminado`, p, id);
  return { ok: true as const, mensaje: tipo === 'fiscal' ? 'Año fiscal eliminado.' : 'Período eliminado.' };
}
export async function periodosGenerar(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const r = await generarPeriodos(q, Number(i.id) || 0, s(i.tipo));
  await log(q, 'periodo_generar', r.mensaje, p, Number(i.id) || 0);
  return r;
}
export async function periodoSiguiente(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const r = await aperturaSiguiente(q, Number(i.id) || 0, s(i.tipo));
  await log(q, 'periodo_apertura_siguiente', r.mensaje, p, r.id);
  return r;
}
