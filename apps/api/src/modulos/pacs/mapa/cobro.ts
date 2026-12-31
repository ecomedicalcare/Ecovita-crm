import { uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { exigirCobro, exigirEntregaPublica, ordenDe, puedeEntregar } from '../../clinico/barrera';
import { fin13Activo } from '../../clinico/ordenes';
import { err, type Quien } from '../comun';

/**
 * map-2b · el cobro del mapeo agregado sin estar en la orden (D3 de Carlos: «Por facturar»). Deja su propia orden clínica
 * `sin_factura` con el ítem «Mapeo vascular» de la región; sale en Ventas › Caja › Por facturar y en la cita. El informe se
 * firma igual; solo se retiene la entrega (envío, PDF final, QR y portal) hasta que esa orden deje entregar.
 */
export const QUE_MAPA = 'El mapeo vascular';

/** Dentro de la transacción de «Agregar mapeo»: la orden «Por facturar» del mapeo. */
export async function ordenDelMapeo(t: Cliente, estudioId: number, region: string, sistemas: string[], numero: string, uid: number): Promise<number> {
  // map-6: el ítem del mismo sistema que se explora (arterial, venoso o ambos); si no hay, el de la región
  const sis = sistemas.length > 1 ? 'ambos' : sistemas[0] ?? null;
  const it = await uno<{ id: number }>(`SELECT id::int FROM finanzas.items WHERE mapeo_region = :r AND deleted_at IS NULL
    ORDER BY coalesce(activo, true) DESC, (vascular_sistema IS NOT DISTINCT FROM :s::text) DESC, id LIMIT 1`, { r: region, s: sis }, t);
  if (!it) throw err('Para cobrar el mapeo, crea primero en Ítems el servicio «Mapeo vascular» de esta región (Ítems › servicio › Mapeo vascular).', 409, 'mapa_sin_item');
  const e = await uno<{ pid: number; cita: number | null }>('SELECT paciente_id::int AS pid, cita_id::int AS cita FROM pacs.estudios WHERE id = :e', { e: estudioId }, t);
  const o = await uno<{ id: number }>(`INSERT INTO clinico.ordenes (servicio, origen, paciente_id, cita_id, item_id, por_facturar, urgente, motivo_sin_factura, autorizado_por, creado_por)
    VALUES ('imagen', 'sin_factura', :p, :c, :i, true, false, :m, :u, :u) RETURNING id::int AS id`,
  { p: e!.pid, c: e!.cita, i: it.id, m: `Mapeo vascular agregado durante el estudio ${numero}`, u: uid }, t);
  return o!.id;
}

/** La orden de cobro del mapa vigente del estudio (solo la del mapeo agregado; la del estudio va aparte). */
export async function ordenMapa(estudioId: number): Promise<number | null> {
  return (await uno<{ o: number | null }>(`SELECT orden_id::int AS o FROM pacs.mapas WHERE estudio_id = :e AND deleted_at IS NULL ORDER BY version DESC LIMIT 1`, { e: estudioId }))?.o ?? null;
}

/** Enviar o entregar: el informe y, si lo hay, el mapeo agregado tienen que dejar entregar. */
export async function exigirCobroPacs(q: Quien, estudioId: number, p: Peticion): Promise<void> {
  await exigirCobro(q, await ordenDe('pacs', estudioId), 'entregar', 'El informe', p);
  const om = await ordenMapa(estudioId);
  if (om) await exigirCobro(q, om, 'entregar', QUE_MAPA, p);
}

/** Lo público (QR y portal) del mapeo: igual que el informe, salvo lo ya entregado. */
export async function exigirMapaPublico(estudioId: number, yaEntregado: boolean): Promise<void> {
  await exigirEntregaPublica(await ordenMapa(estudioId), yaEntregado);
}

/** ¿El mapeo retiene la entrega? Para el PDF (vista previa sin firma, sello ni QR). */
export async function mapaRetenido(estudioId: number): Promise<boolean> {
  const om = await ordenMapa(estudioId);
  return !!om && (await fin13Activo()) && !(await puedeEntregar(om));
}

