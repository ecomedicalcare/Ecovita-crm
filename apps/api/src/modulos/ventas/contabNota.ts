import type { MetodoCobro } from '@ecovita/shared';
import { ej, sel, uno, type Cliente } from '@/lib/pg';
import { nuevoAsiento, periodoDe, siguienteNumero } from '../agenda/contab';
import { r2 } from '../tesoreria/comun';
import { AJ, diario, k, METODO_CFG } from './contab';
import { cuentaCajaDelCobro } from './cajaFisica';

/**
 * Asiento de una nota de crédito (flu-2 / H3). Es el contrario de la factura, por lo acreditado:
 *   Debe  ingresos (la «Cuenta de venta» de cada ítem o la general) + ITBIS por pagar   [descuento al Haber si hay cuenta]
 *   Haber Clientes por cobrar, por lo que rebajó del saldo de la factura
 *   Haber caja / banco (según el método), por lo que se le devolvió al cliente
 * Un solo asiento por nota (`nota:<id>`); la devolución (cobro negativo) queda enlazada al mismo asiento. Si falta una cuenta o el
 * período está cerrado, la nota se emite igual, sin asiento, y «Contabilizar pendientes» la asienta después.
 */
type F = Record<string, unknown>;

export async function asentarNota(c: Cliente, id: number, uid: number): Promise<{ numero?: string; aviso?: string }> {
  const d = await uno<F>(`SELECT n.id, coalesce(n.numero, '') AS numero, coalesce(n.ncf, '') AS ncf, n.cliente_nombre, to_char(n.fecha, 'YYYY-MM-DD') AS f, n.total::float AS total,
      coalesce(nullif(n.tasa_cambio, 0), 1)::float AS tasa, n.asiento_id, coalesce(o.numero, '') AS factura, (n.fecha - o.fecha) > 30 AS mas30
    FROM ventas.documentos n JOIN ventas.documentos o ON o.id = n.documento_origen_id WHERE n.id = :id AND n.tipo = 'nota_credito' AND n.estado = 'emitida' AND n.deleted_at IS NULL
    FOR UPDATE OF n`, { id }, c);
  if (!d || d.asiento_id) return {};
  const dev = await sel<{ id: number; monto: number; metodo: MetodoCobro }>(`SELECT id::int AS id, (-monto)::float AS monto, metodo FROM ventas.cobros
    WHERE nota_credito_id = :id AND anulado_en IS NULL`, { id }, c);
  const [dia, cxc, ing, itbis, desc] = [await diario(c), await k('vta_cuenta_cxc_id'), await k('vta_cuenta_ingresos_id'), await k('vta_cuenta_itbis_id'), await k('vta_cuenta_descuentos_id')];
  const falta = [!dia && 'el diario de ventas', !cxc && 'la cuenta de Clientes por cobrar', !ing && 'la cuenta de ingresos'].filter(Boolean);
  if (!dia || falta.length) return { aviso: `Sin asiento: falta ${falta.join(' y ')} en ${AJ}.` };
  const ls = await sel<{ cta: number | null; sub: number; des: number; iva: number }>(`SELECT i.cuenta_venta_id::int AS cta, l.subtotal::float AS sub, l.descuento::float AS des, l.impuesto::float AS iva
    FROM ventas.lineas l LEFT JOIN finanzas.items i ON i.id = l.item_id WHERE l.documento_id = :id ORDER BY l.orden`, { id }, c);
  const tasa = Number(d.tasa), $ = (n: number) => r2(n * tasa), iva = $(ls.reduce((a, l) => a + l.iva, 0)), dsc = desc ? $(ls.reduce((a, l) => a + l.des, 0)) : 0;
  // Investigación DGII (Reglamento 293-11, arts. 8 y 28): a más de 30 días de la factura, el ITBIS de la nota ya no rebaja el
  // ITBIS por pagar (IT-1, casilla 43); va a la cuenta de gasto «ITBIS de notas de crédito a más de 30 días»
  const ivaCta = d.mas30 ? await k('vta_cuenta_itbis_nc_id') : itbis;
  if (iva > 0 && !ivaCta) return { aviso: `Sin asiento: falta la cuenta de ${d.mas30 ? 'ITBIS de notas de crédito a más de 30 días' : 'ITBIS por pagar'} en ${AJ}.` };
  const salidas: { cuenta: number; debe: number; haber: number }[] = [];
  for (const x of dev) {
    // ag-2c: la devolución en efectivo de un turno con caja física sale de la cuenta de esa caja
    const [clave, nombre] = METODO_CFG[x.metodo] ?? METODO_CFG.otro, cta = (x.metodo === 'efectivo' ? await cuentaCajaDelCobro(c, x.id) : null) ?? (await k(clave));
    if (!cta) return { aviso: `Sin asiento: falta la cuenta de cobros por ${nombre} en ${AJ}.` };
    salidas.push({ cuenta: cta, debe: 0, haber: $(x.monto) });
  }
  const per = await periodoDe(String(d.f), c);
  if (per.cerrado) return { aviso: `Sin asiento: el período ${per.nombre} está cerrado (se contabiliza cuando lo reabran, desde Contabilidad › Resumen).` };
  const porCta = new Map<number, number>();
  for (const l of ls) { const cta = l.cta || ing; porCta.set(cta, r2((porCta.get(cta) ?? 0) + $(desc ? l.sub : l.sub - l.des))); }
  const debe = [...porCta].filter(([, m]) => m > 0).map(([cuenta, m]) => ({ cuenta, debe: m, haber: 0 }));
  if (iva > 0) debe.push({ cuenta: ivaCta, debe: iva, haber: 0 });
  const total = r2(debe.reduce((a, l) => a + l.debe, 0)), neto = r2(total - dsc), devuelto = r2(salidas.reduce((a, l) => a + l.haber, 0)), rebaja = r2(neto - devuelto);
  if (!(neto > 0)) return {};
  const txt = `Nota de crédito ${String(d.numero)}${d.ncf ? ` — NCF ${String(d.ncf)}` : ''} a la factura ${String(d.factura)} — ${String(d.cliente_nombre)}`.slice(0, 250);
  const lin = [...debe, ...(dsc > 0 ? [{ cuenta: desc, debe: 0, haber: dsc }] : []), ...(rebaja > 0 ? [{ cuenta: cxc, debe: 0, haber: rebaja }] : []), ...salidas];
  // Auditoría #4: nunca un asiento descuadrado (queda sin asiento y avisa)
  if (Math.abs(r2(lin.reduce((a, l) => a + l.debe - l.haber, 0))) > 0.001 || rebaja < 0) return { aviso: 'Sin asiento: la nota no cuadra (revisa sus líneas y la devolución).' };
  const numero = await siguienteNumero(dia.codigo, c);
  const aid = await nuevoAsiento(c, { numero, diario: dia.id, fecha: String(d.f), periodo: per.id, ref: `nota:${id}`, desc: txt, monto: total, uid }, lin.map((l) => ({ ...l, desc: txt })));
  await ej(`UPDATE ventas.documentos SET asiento_id = :aid WHERE id = :id`, { aid, id }, c);
  if (dev.length) await ej(`UPDATE ventas.cobros SET asiento_id = :aid WHERE nota_credito_id = :id AND anulado_en IS NULL`, { aid, id }, c);
  return { numero };
}
