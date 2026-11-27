import { sel, tx } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { autorInv } from '../inventario/consumo';
import { registrarEn, type LineaReg } from '../inventario/registrar';
import { registrarLog } from '../perfil/registro';

/**
 * «Devolver al inventario» de una nota de crédito (flu-2 / H3, Carlos 27-nov): Ventas no mueve inventario al vender; lo que
 * sale son los insumos de los estudios al completar la cita (inventario-4). Por eso, en cada línea marcada de una factura de
 * cita, vuelven los insumos de ese estudio (lo que pide por unidad × la cantidad acreditada), al mismo almacén, lote y costo
 * de su salida, y nunca más de lo que salió. Sin cita no salió nada: no hay qué devolver. Si falla, la nota queda emitida
 * igual y se anota en la bitácora (se ajusta a mano en Inventario).
 */
const r2 = (n: number) => Math.round(n * 100) / 100;

export async function devolverInsumosNota(uid: number, notaId: number, citaId: number | null, p: Peticion): Promise<string[]> {
  if (!citaId) return [];
  try {
    const autor = await autorInv(uid);
    const docs = await tx(async (c) => {
      // Por unidad de cada estudio acreditado: qué insumo y cuánto
      const pide = await sel<{ articulo_id: number; cantidad: number }>(`SELECT x.articulo_id::int AS articulo_id, sum(x.cantidad * l.cantidad)::float AS cantidad
        FROM ventas.lineas l JOIN inventario.insumos_estudio x ON x.item_id = l.item_id AND x.deleted_at IS NULL
        WHERE l.documento_id = :n AND l.devolver_inventario GROUP BY 1`, { n: notaId }, c);
      if (!pide.length) return [];
      // Lo que salió por esa cita y todavía no volvió (ni por reabrirla ni por otra nota)
      const salio = await sel<Record<string, unknown>>(`SELECT m.id::int AS id, m.articulo_id::int AS articulo_id, m.almacen_id::int AS almacen_id, m.costo_unitario::float AS costo,
          m.lote, m.vencimiento, m.lote_id::int AS lote_id, (m.cantidad - coalesce((SELECT sum(r.cantidad) FROM inventario.movimientos r WHERE r.revierte_id = m.id AND r.deleted_at IS NULL), 0))::float AS queda
        FROM inventario.consumos_cita k JOIN inventario.movimientos m ON m.grupo = ANY (k.documentos) AND m.tipo = 'salida' AND m.deleted_at IS NULL
        WHERE k.cita_id = :cita AND k.devuelto_en IS NULL ORDER BY m.id FOR UPDATE OF k`, { cita: citaId }, c);
      const porAlmacen = new Map<number, LineaReg[]>();
      for (const x of pide) {
        let falta = r2(x.cantidad);
        for (const m of salio.filter((y) => y.articulo_id === x.articulo_id && Number(y.queda) > 0)) {
          const vuelve = r2(Math.min(falta, Number(m.queda)));
          if (vuelve <= 0) break;
          const alm = Number(m.almacen_id);
          porAlmacen.set(alm, [...(porAlmacen.get(alm) ?? []), { articulo_id: x.articulo_id, cantidad: vuelve, costo_unitario: Number(m.costo), revierte_id: Number(m.id),
            lote: String(m.lote ?? ''), vencimiento: m.vencimiento ? String(m.vencimiento).slice(0, 10) : '', lote_id: Number(m.lote_id) || undefined }]);
          m.queda = r2(Number(m.queda) - vuelve);
          falta = r2(falta - vuelve);
          if (falta <= 0) break;
        }
      }
      const out: string[] = [];
      for (const [alm, lineas] of porAlmacen) {
        const d = await registrarEn(c, { tipo: 'entrada', subtipo: 'reverso', prefijo: 'AJU', referencia: `Nota de crédito #${notaId} (cita #${citaId})`,
          notas: 'Nota de crédito con «Devolver al inventario»: los insumos del estudio vuelven', almacen_id: alm }, lineas, autor);
        out.push(d.numero);
      }
      return out;
    });
    if (docs.length) await registrarLog(uid, 'devolver_insumos_nota', 'inventario', `Nota de crédito #${notaId}: insumos de la cita #${citaId} devueltos en ${docs.join(', ')}`, p, { referencia: notaId });
    return docs;
  } catch (e) {
    await registrarLog(uid, 'devolver_insumos_nota_error', 'inventario', `Nota de crédito #${notaId}: no se pudieron devolver los insumos (${(e as Error).message}). Ajústalos en Inventario.`, p,
      { referencia: notaId }).catch(() => undefined);
    return [];
  }
}
