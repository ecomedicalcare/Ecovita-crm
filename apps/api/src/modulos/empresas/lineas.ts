import { precioPorVolumen } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel } from '@/lib/pg';

/**
 * Líneas de Ventas para una empresa (empresas-5 y 6): cada pedido es un servicio del catálogo (y tipo de examen) por una
 * cantidad de empleados. El precio sale del tarifario de la empresa: primero el pactado para ese tipo de examen, si no el
 * del servicio sin tipo, si no el del catálogo; en cada caso, el de mayor «desde» que no pase la cantidad (volumen). El
 * ITBIS es el del ítem. Lo usan la cotización y la factura consolidada, para que las dos den el mismo precio.
 */
export interface Pedido { item_id: number; tipo_examen: string; cantidad: number }
export interface LineaEmpresa {
  item_id: number; descripcion: string; cantidad: number; precio: number; descuento_pct: number; impuesto_id: number | null; impuesto_tasa: number;
}

/** Texto de la línea: el servicio y, si lo hay, el tipo de examen (el anexo lo usa para casar cada empleado con su precio). */
export const descripcionLinea = (servicio: string, tipo: string) => `${servicio}${tipo ? ` · ${tipo}` : ''}`;

export async function armarLineas(empresa: number, pedidos: Pedido[]): Promise<LineaEmpresa[]> {
  const ids = [...new Set(pedidos.map((l) => l.item_id))];
  const items = new Map((await sel<{ id: number; nombre: string; precio: number; itbis: number }>(`SELECT id::int, nombre, coalesce(precio, 0)::float AS precio,
      coalesce(itbis_pct, 0)::float AS itbis FROM finanzas.items WHERE id = ANY(:ids::bigint[]) AND deleted_at IS NULL`, { ids })).map((x) => [x.id, x]));
  const tarifas = await sel<{ item_id: number; tipo: string; desde: number; precio: number }>(`SELECT item_id::int, coalesce(tipo_examen, '') AS tipo, desde, precio::float AS precio
    FROM ocupacional.tarifario WHERE empresa_id = :e AND deleted_at IS NULL AND item_id = ANY(:ids::bigint[])`, { e: empresa, ids });
  const tipos = new Map((await sel<{ clave: string; nombre: string }>('SELECT clave, nombre FROM ocupacional.tipos_examen')).map((x) => [x.clave, x.nombre]));
  const impuestos = await sel<{ id: number; tasa: number }>(`SELECT id::int, tasa::float AS tasa FROM finanzas.impuestos WHERE deleted_at IS NULL AND activo
    AND aplica_a IN ('ventas', 'ambos') AND tipo NOT IN ('ret_itbis', 'ret_isr') ORDER BY orden`);
  return pedidos.map((l) => {
    const it = items.get(l.item_id);
    if (!it) throw new HttpError(422, 'Algún servicio ya no está en el catálogo.', 'validacion');
    if (l.tipo_examen && !tipos.has(l.tipo_examen)) throw new HttpError(422, 'Ese tipo de examen no existe.', 'validacion');
    const propias = tarifas.filter((x) => x.item_id === l.item_id && x.tipo === l.tipo_examen);
    const generales = tarifas.filter((x) => x.item_id === l.item_id && x.tipo === '');
    const precio = precioPorVolumen(propias, l.cantidad) ?? precioPorVolumen(generales, l.cantidad) ?? it.precio;
    const imp = it.itbis > 0 ? impuestos.find((x) => x.tasa === it.itbis) : undefined;
    return { item_id: it.id, descripcion: descripcionLinea(it.nombre, l.tipo_examen ? tipos.get(l.tipo_examen)! : ''), cantidad: l.cantidad, precio,
      descuento_pct: 0, impuesto_id: imp?.id ?? null, impuesto_tasa: imp ? it.itbis : 0 };
  });
}
