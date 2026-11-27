import type { ComercialRep, VistaCom } from '@ecovita/shared';
import type { Peticion } from '../acceso/registro';
import { exigir, puede, type Quien } from '../agenda/comun';
import { registrarLog } from '../perfil/registro';
import { clientes, productos, ventas } from './comercial';
import { antiguedadCxc, antiguedadCxp, compras, proveedores } from './compras';
import { rangoRep } from './rango';

/**
 * rep-2 · Reportes comerciales: una vista a la vez (ventas, compras, por cliente, por proveedor, productos y servicios,
 * antigüedad). Ventas, clientes, productos y cuentas por cobrar piden «Ver facturas»; compras, proveedores y cuentas por
 * pagar, «Ver contabilidad» (como el módulo Compras).
 */
const NOTA: Record<VistaCom, string> = {
  ventas: 'Facturas emitidas por su fecha; las notas de crédito restan. Neto = sin ITBIS. Costo = productos del inventario a costo promedio.',
  compras: 'Facturas de proveedores vigentes por su fecha. Subtotal = bienes + servicios; retenciones = ITBIS e ISR retenidos.',
  clientes: 'Lo facturado a cada cliente en el período, lo cobrado y lo que debe de esas facturas.',
  proveedores: 'Lo comprado a cada proveedor en el período, lo pagado y lo que se le debe.',
  productos: 'Unidades, neto y ganancia por artículo. En los estudios, el costo de insumos y honorarios llega con el margen por estudio.',
  antiguedad: 'Lo pendiente al día de hoy, por días vencidos (sin fecha de vencimiento, desde la fecha de la factura).',
};

export async function comercialRep(q: Quien, g: URLSearchParams): Promise<ComercialRep> {
  const P = { ventas: puede(q, 'puede_ver_facturas'), compras: puede(q, 'puede_ver_contabilidad') };
  const v = (['ventas', 'compras', 'clientes', 'proveedores', 'productos', 'antiguedad'].includes(g.get('vista') ?? '') ? g.get('vista') : 'ventas') as VistaCom;
  const R = rangoRep(g.get('rango'), g.get('desde'), g.get('hasta'));
  const base: ComercialRep = { vista: v, rango: R, kpis: {}, serie: null, filas: [], antiguedad: null, permisos: P, nota: NOTA[v] };
  if (['ventas', 'clientes', 'productos'].includes(v)) exigir(P.ventas, 'Necesitas «Ver facturas» para este reporte.');
  if (['compras', 'proveedores'].includes(v)) exigir(P.compras, 'Necesitas «Ver contabilidad» para este reporte.');
  if (v === 'ventas') return { ...base, ...(await ventas(R)) };
  if (v === 'compras') return { ...base, ...(await compras(R)) };
  if (v === 'clientes') return { ...base, filas: await clientes(R) };
  if (v === 'proveedores') return { ...base, filas: await proveedores(R) };
  if (v === 'productos') return { ...base, filas: await productos(R) };
  exigir(P.ventas || P.compras, 'No tienes permiso para ver cuentas por cobrar ni por pagar.');
  return { ...base, antiguedad: { cxc: P.ventas ? await antiguedadCxc() : null, cxp: P.compras ? await antiguedadCxp() : null } };
}

/** CSV de un reporte comercial: se arma en la pantalla; aquí queda en la bitácora. */
export async function csvRep(q: Quien, i: Record<string, unknown>, p: Peticion) {
  await registrarLog(q.uid, 'exportar_csv', 'reportes', `Exportó a CSV el reporte «${String(i.vista ?? '').slice(0, 30)}» · ${String(i.etiqueta ?? '').slice(0, 80)}`, p);
  return { ok: true as const };
}
