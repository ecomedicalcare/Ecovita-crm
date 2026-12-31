import { emparejarMapeos, regionMapa, sistemaVascular, NOMBRE_SISTEMA, type LineaVascular, type RegionMapa } from '@ecovita/shared';
import { ej, sel, uno, type Cliente } from '@/lib/pg';
import { err } from './comun';

/**
 * map-6 (decisiones de Carlos del 31-dic-2026): al emitir la factura, cada línea de mapeo se pega a la línea del Doppler
 * de su región y sistema (`lineas.linea_padre_id`); su mapa se abre después solo en el estudio de ese Doppler. Un mapeo
 * sin su Doppler no se factura, salvo que cobre el mapeo que el médico ya agregó «Por facturar» durante un estudio.
 * Dentro de la transacción de `emitirVenta`: si algo falla, la factura no se emite.
 */
export async function emparejarMapeosFactura(t: Cliente, docId: number): Promise<void> {
  const ls = await sel<{ id: number; nombre: string; mapeo: string | null; doppler: string | null; sistema: string | null; cant: number }>(`SELECT l.id::int AS id,
      coalesce(nullif(btrim(l.descripcion), ''), i.nombre) AS nombre, i.mapeo_region AS mapeo, CASE WHEN i.mapeo_region IS NULL THEN i.vascular_region END AS doppler,
      i.vascular_sistema AS sistema, greatest(1, ceil(l.cantidad))::int AS cant
    FROM ventas.lineas l JOIN finanzas.items i ON i.id = l.item_id WHERE l.documento_id = :d AND (i.mapeo_region IS NOT NULL OR i.vascular_region IS NOT NULL)
    ORDER BY l.orden, l.id`, { d: docId }, t);
  if (!ls.some((l) => l.mapeo)) return;
  const lineas: LineaVascular[] = ls.map((l) => ({ id: l.id, mapeo: (l.mapeo as RegionMapa) ?? null, doppler: (l.doppler as RegionMapa) ?? null, sistema: sistemaVascular(l.sistema), cant: l.cant }));
  const r = emparejarMapeos(lineas);
  for (const p of r.pares) await ej('UPDATE ventas.lineas SET linea_padre_id = :d WHERE id = :m', { d: p.doppler, m: p.mapeo }, t);
  for (const id of new Set(r.sueltos)) {
    if (await porFacturar(t, docId, id)) continue;
    const l = ls.find((x) => x.id === id)!, sis = sistemaVascular(l.sistema);
    throw err(`«${l.nombre}» va con su Doppler${sis ? ` ${NOMBRE_SISTEMA[sis]}` : ''} de ${regionMapa(l.mapeo ?? '')?.t.toLowerCase() ?? 'la misma región'}: agrégalo a la factura `
      + '(una unidad por mapeo) o quita el mapeo. Si el Doppler ya está pero no lo reconoce, márcalo en Ítems › Estudio vascular.', 409, 'mapeo_sin_doppler');
  }
}

/** El mapeo agregado «Por facturar» del paciente (map-2b) se cobra solo: su estudio ya existe. */
async function porFacturar(t: Cliente, docId: number, lineaId: number): Promise<boolean> {
  return !!(await uno(`SELECT 1 AS x FROM ventas.lineas l JOIN ventas.documentos d ON d.id = l.documento_id
      JOIN clinico.ordenes o ON o.item_id = l.item_id AND o.por_facturar AND o.factura_linea_id IS NULL AND o.estado <> 'anulada'
        AND o.paciente_id = coalesce(d.paciente_atendido_id, d.paciente_id, (SELECT k.paciente_id FROM finanzas.contactos k WHERE k.id = d.contacto_id))
    WHERE l.id = :l AND d.id = :d LIMIT 1`, { l: lineaId, d: docId }, t));
}
