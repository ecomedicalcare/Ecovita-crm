import { sel, tx, uno, ej } from '@/lib/pg';
import { cfgBool } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { n, s } from './comun';
import { disponible } from './lotes';
import { registrarEn, type LineaReg } from './registrar';

/**
 * Consumo automático desde la Agenda (inventario-4 · M3): al completar una cita, los insumos de sus estudios salen del
 * inventario (motivo «Uso en estudios», FEFO) del almacén del insumo, del área del estudio o del central; una sola vez por
 * cita. Si no alcanza, sale lo que haya y se avisa qué faltó (nunca bloquea completar la cita). Al reabrir o cancelar la
 * cita, lo consumido vuelve con un ajuste. También: lo que piden los estudios de un día contra lo que hay (aviso en la Agenda).
 */
interface Req { articulo_id: number; nombre: string; unidad: string; almacen_id: number; cantidad: number; fijo: boolean }

/** Lo que piden los estudios de una cita, agrupado por almacén y artículo. */
async function requeridos(citaId: number, c?: import('@/lib/pg').Cliente): Promise<Req[]> {
  return (await sel<Record<string, unknown>>(`SELECT x.articulo_id::int, a.nombre, coalesce(a.unidad, 'unidad') AS unidad, sum(x.cantidad)::float AS cantidad,
      coalesce(x.almacen_id, (SELECT al.id FROM inventario.almacenes al JOIN finanzas.item_categorias ic ON ic.id = i.categoria_id
        WHERE al.activo AND lower(sistema.sin_tildes(al.area)) = lower(sistema.sin_tildes(ic.nombre)) LIMIT 1),
        (SELECT id FROM inventario.almacenes WHERE tipo = 'central' ORDER BY id LIMIT 1))::int AS almacen_id, (x.almacen_id IS NOT NULL) AS fijo
    FROM agenda.cita_estudios ce JOIN finanzas.items i ON i.id = ce.item_id
    JOIN inventario.insumos_estudio x ON x.item_id = ce.item_id AND x.deleted_at IS NULL JOIN inventario.articulos a ON a.id = x.articulo_id AND a.deleted_at IS NULL
    WHERE ce.cita_id = :c AND ce.deleted_at IS NULL GROUP BY 1, 2, 3, 5, 6 ORDER BY 5, 2`, { c: citaId }, c))
    .map((r) => ({ articulo_id: Number(r.articulo_id), nombre: s(r.nombre), unidad: s(r.unidad), almacen_id: Number(r.almacen_id), cantidad: n(r.cantidad), fijo: !!r.fijo }));
}

export async function consumirCita(citaId: number, autor: { uid: number; nombre: string }, p: Peticion): Promise<{ documentos: string[]; faltantes: string[] } | null> {
  try {
    if (!(await cfgBool('inv_consumo_auto', true))) return null;
    const r = await tx(async (c) => {
      await ej('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `inv_cita_${citaId}` }, c);
      if (await uno('SELECT 1 FROM inventario.consumos_cita WHERE cita_id = :c AND devuelto_en IS NULL', { c: citaId }, c)) return null;
      const req = await requeridos(citaId, c);
      if (!req.length) return null;
      const cita = await uno<{ pac: string; area: string }>(`SELECT trim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellido, '')) AS pac,
          coalesce((SELECT ic.nombre FROM agenda.cita_estudios ce JOIN finanzas.items i ON i.id = ce.item_id JOIN finanzas.item_categorias ic ON ic.id = i.categoria_id
            WHERE ce.cita_id = ct.id AND ce.deleted_at IS NULL LIMIT 1), '') AS area
        FROM agenda.citas ct LEFT JOIN clinico.pacientes p ON p.id = ct.paciente_id WHERE ct.id = :c`, { c: citaId }, c);
      const docs: string[] = [], faltan: string[] = [];
      // Sin almacén fijo: primero el del área del estudio y lo que falte, del central
      const central = Number((await uno<{ id: number }>("SELECT id::int FROM inventario.almacenes WHERE tipo = 'central' ORDER BY id LIMIT 1", {}, c))?.id ?? 0);
      const plan = new Map<number, LineaReg[]>(), poner = (alm: number, l: LineaReg) => plan.set(alm, [...(plan.get(alm) ?? []), l]);
      for (const x of req) {
        let falta = x.cantidad;
        for (const alm of x.fijo || !central || central === x.almacen_id ? [x.almacen_id] : [x.almacen_id, central]) {
          const sale = Math.min(falta, Math.max(0, await disponible(c, x.articulo_id, alm)));
          if (sale > 0) { poner(alm, { articulo_id: x.articulo_id, cantidad: sale }); falta = Math.round((falta - sale) * 100) / 100; }
          if (falta <= 0) break;
        }
        if (falta > 0) faltan.push(`${x.nombre}: faltaron ${falta} ${x.unidad}`);
      }
      for (const [alm, lineas] of plan) {
        if (!lineas.length) continue;
        const d = await registrarEn(c, { tipo: 'salida', subtipo: 'estudio', referencia: `Cita #${citaId}`, area_destino: cita?.area || 'Estudios', receptor_nombre: cita?.pac ?? '',
          notas: 'Consumo automático al completar la cita', almacen_id: alm }, lineas, autor);
        docs.push(d.numero);
      }
      await ej('INSERT INTO inventario.consumos_cita (cita_id, documentos, faltantes, creado_por) VALUES (:c, :d::text[], :f::jsonb, :u)', { c: citaId, d: docs, f: JSON.stringify(faltan), u: autor.uid }, c);
      return { documentos: docs, faltantes: faltan };
    });
    if (r?.documentos.length) await registrarLog(autor.uid, 'consumo_cita', 'inventario', `Cita #${citaId}: insumos descontados en ${r.documentos.join(', ')}${r.faltantes.length ? ` · faltó: ${r.faltantes.join('; ')}` : ''}`, p, { referencia: citaId });
    return r;
  } catch (e) {
    await registrarLog(autor.uid, 'consumo_cita_error', 'inventario', `Cita #${citaId}: no se pudieron descontar los insumos (${(e as Error).message})`, p, { referencia: citaId }).catch(() => undefined);
    return { documentos: [], faltantes: ['No se pudieron descontar los insumos: revisa el inventario.'] };
  }
}

/** La cita dejó de estar completada: lo consumido vuelve (ajuste AJU- por cada salida, al mismo lote y costo). */
export async function devolverCita(citaId: number, autor: { uid: number; nombre: string }, p: Peticion): Promise<string[]> {
  try {
    const docs = await tx(async (c) => {
      const k = await uno<{ id: number; documentos: string[] }>('SELECT id::int, documentos FROM inventario.consumos_cita WHERE cita_id = :c AND devuelto_en IS NULL FOR UPDATE', { c: citaId }, c);
      if (!k) return [];
      const out: string[] = [];
      for (const numero of k.documentos) {
        // flu-2 / H3: lo que ya volvió por una nota de crédito no se devuelve dos veces (vuelve solo lo que queda)
        const movs = (await sel<Record<string, unknown>>(`SELECT m.*, (m.cantidad - coalesce((SELECT sum(r.cantidad) FROM inventario.movimientos r WHERE r.revierte_id = m.id
            AND r.deleted_at IS NULL), 0))::float AS queda FROM inventario.movimientos m WHERE m.grupo = :g AND m.tipo = 'salida' AND m.deleted_at IS NULL ORDER BY m.articulo_id, m.id`,
        { g: numero }, c)).filter((m) => n(m.queda) > 0.0001);
        if (!movs.length) continue;
        const d = await registrarEn(c, { tipo: 'entrada', subtipo: 'reverso', prefijo: 'AJU', referencia: `Reverso de ${numero} (cita #${citaId} reabierta)`, notas: 'La cita dejó de estar completada: los insumos vuelven',
          almacen_id: Number(movs[0]!.almacen_id) || undefined }, movs.map((m) => ({ articulo_id: Number(m.articulo_id), cantidad: n(m.queda), costo_unitario: n(m.costo_unitario),
          revierte_id: Number(m.id), lote: s(m.lote), vencimiento: m.vencimiento ? String(m.vencimiento).slice(0, 10) : '', lote_id: Number(m.lote_id) || undefined })), autor);
        out.push(d.numero);
      }
      await ej('UPDATE inventario.consumos_cita SET devuelto_en = now(), devuelto_docs = :d::text[] WHERE id = :id', { id: k.id, d: out }, c);
      return out;
    });
    if (docs.length) await registrarLog(autor.uid, 'devolver_consumo_cita', 'inventario', `Cita #${citaId} reabierta: insumos devueltos en ${docs.join(', ')}`, p, { referencia: citaId });
    return docs;
  } catch (e) {
    await registrarLog(autor.uid, 'devolver_consumo_error', 'inventario', `Cita #${citaId}: no se pudieron devolver los insumos (${(e as Error).message})`, p, { referencia: citaId }).catch(() => undefined);
    return [];
  }
}

/** Faltantes del día: lo que piden los estudios de las citas aún no completadas ni canceladas contra lo que hay. */
export async function faltantesDia(fecha: string) {
  const f = /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : new Date(Date.now() - 4 * 3_600_000).toISOString().slice(0, 10);
  return sel<{ articulo_id: number; nombre: string; unidad: string; requerido: number; hay: number; citas: number }>(`SELECT a.id::int AS articulo_id, a.nombre, coalesce(a.unidad, 'unidad') AS unidad,
      sum(x.cantidad)::float AS requerido, a.stock_actual::float AS hay, count(DISTINCT ct.id)::int AS citas
    FROM agenda.citas ct JOIN agenda.cita_estudios ce ON ce.cita_id = ct.id AND ce.deleted_at IS NULL
    JOIN inventario.insumos_estudio x ON x.item_id = ce.item_id AND x.deleted_at IS NULL JOIN inventario.articulos a ON a.id = x.articulo_id AND a.deleted_at IS NULL
    WHERE ct.deleted_at IS NULL AND (ct.fecha AT TIME ZONE 'America/Santo_Domingo')::date = :f::date AND ct.estado NOT IN ('completada', 'cancelada', 'no_show')
    GROUP BY a.id, a.nombre, a.unidad, a.stock_actual HAVING sum(x.cantidad) > a.stock_actual ORDER BY (sum(x.cantidad) - a.stock_actual) DESC LIMIT 30`, { f });
}

/** Quien hace el cambio en la Agenda, como autor de la salida. */
export const autorInv = async (uid: number) => ({ uid, nombre: (await uno<{ n: string }>("SELECT coalesce(nullif(nombre, ''), usuario) AS n FROM seguridad.usuarios WHERE id = :id", { id: uid }))?.n ?? '' });
/** Frase para el aviso de la Agenda. */
export function textoInv(r: { documentos: string[]; faltantes: string[]; devuelto?: boolean } | null) {
  if (!r || (!r.documentos.length && !r.faltantes.length)) return '';
  if (r.devuelto) return ` Insumos devueltos al inventario (${r.documentos.join(', ')}).`;
  return `${r.documentos.length ? ` Insumos descontados (${r.documentos.join(', ')}).` : ''}${r.faltantes.length ? ` Ojo, inventario: ${r.faltantes.join('; ')}.` : ''}`;
}
