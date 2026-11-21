import { SUBTIPOS_INV } from '@ecovita/shared';
import { err, n, s, texto } from './comun';
import type { DocReg, LineaReg } from './registrar';

/** Valida el pedido del navegador (registrar_documento): entrada, salida o transferencia entre almacenes, con sus líneas. */
export function docDe(i: Record<string, unknown>): { doc: DocReg; lineas: LineaReg[] } {
  const d = (i.doc ?? i) as Record<string, unknown>;
  const tipo = d.tipo === 'salida' ? 'salida' : d.tipo === 'entrada' ? 'entrada' : d.tipo === 'transferencia' ? 'transferencia' : null;
  if (!tipo) throw err('Tipo de movimiento inválido.');
  const sub = tipo === 'transferencia' ? 'transferencia' : s(d.subtipo);
  if (tipo !== 'transferencia' && !SUBTIPOS_INV[tipo][sub]) throw err('Elige el motivo del movimiento.');
  if (tipo === 'salida' && !texto(d.area_destino) && !['merma', 'vencido', 'devolucion_prov', 'ajuste'].includes(sub)) throw err('Indica el área que recibe la salida.');
  if (tipo === 'transferencia' && !(Number(d.almacen_destino_id) > 0)) throw err('Elige el almacén que recibe.');
  const lineas = (Array.isArray(i.lineas) ? i.lineas : []).slice(0, 201).map((x) => {
    const l = x as Record<string, unknown>;
    return { articulo_id: Number(l.articulo_id) || 0, cantidad: n(l.cantidad), costo_unitario: l.costo_unitario === '' || l.costo_unitario == null ? null : n(l.costo_unitario),
      lote: s(l.lote), vencimiento: s(l.vencimiento), lote_id: Number(l.lote_id) > 0 ? Number(l.lote_id) : undefined };
  });
  return { doc: { tipo, subtipo: sub, referencia: s(d.referencia), proveedor: s(d.proveedor), area_destino: s(d.area_destino), receptor_nombre: s(d.receptor_nombre), notas: s(d.notas),
    firma_responsable: s(d.firma_responsable), firma_receptor: s(d.firma_receptor), almacen_id: Number(d.almacen_id) || undefined, almacen_destino_id: Number(d.almacen_destino_id) || undefined }, lineas };
}
