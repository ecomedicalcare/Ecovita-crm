import { decidirCobro, type RespuestaCobro } from '@ecovita/shared';
import { uno, type Cliente } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';

/**
 * fin-13a · ¿Se puede firmar y entregar el informe de esta orden? Junta los datos de la orden, su factura, su línea, la ARS
 * y el crédito del cliente, y decide con `decidirCobro` (packages/shared/src/cobro-clinico.ts). Solo lee.
 * Mientras `fin13_desde` esté vacío (fin-13 apagado), todo cuenta como «legado» y nada se retiene.
 * Diseño en docs/auditoria/flujo-6-clinico.md §4.
 */
interface Fila {
  estado: string;
  por_facturar: boolean;
  urgente: boolean;
  legado: boolean;
  origen: string;
  factura_id: number | null;
  factura_numero: string | null;
  factura_estado: string | null;
  total: string | null;
  pagado: string | null;
  acreditado: string | null;
  cortesia: boolean;
  linea_acreditada: boolean;
  cubierto_ars: boolean;
  credito_aprobado: boolean;
}

const SQL = `SELECT o.estado, o.por_facturar, o.origen,
    (o.urgente OR coalesce(e.urgente, false) OR lower(coalesce(e.prioridad, '')) IN ('urgente', 'critica', 'crítica')) AS urgente,
    (:desde = '' OR o.creado_en < nullif(:desde, '')::timestamptz) AS legado,
    d.id::int AS factura_id, d.numero AS factura_numero, d.estado AS factura_estado, d.total, d.pagado, d.acreditado,
    coalesce(length(btrim(d.cortesia_motivo)) > 0, false) AS cortesia,
    coalesce(l.total > 0 AND (SELECT coalesce(sum(n.total), 0) FROM ventas.lineas n
        JOIN ventas.documentos nc ON nc.id = n.documento_id AND nc.tipo = 'nota_credito' AND nc.estado <> 'anulada' AND nc.deleted_at IS NULL
       WHERE n.linea_origen_id = l.id) >= l.total - 0.005, false) AS linea_acreditada,
    (o.origen = 'ars' AND EXISTS (SELECT 1 FROM finanzas.ars_reclamos r WHERE r.cita_id = o.cita_id AND r.estado <> 'anulado')) AS cubierto_ars,
    coalesce(k.credito_aprobado AND (coalesce(k.limite_credito, 0) = 0 OR (SELECT coalesce(sum((v.total - v.pagado - v.acreditado) * coalesce(nullif(v.tasa_cambio, 0), 1)), 0)
        FROM ventas.documentos v WHERE v.contacto_id = k.id AND v.tipo = 'factura' AND v.estado IN ('emitida', 'parcial', 'vencida')
         AND v.deleted_at IS NULL) <= k.limite_credito), false) AS credito_aprobado
  FROM clinico.ordenes o
  LEFT JOIN pacs.estudios e ON e.orden_id = o.id AND e.deleted_at IS NULL
  LEFT JOIN ventas.documentos d ON d.id = o.factura_id AND d.deleted_at IS NULL
  LEFT JOIN ventas.lineas l ON l.id = o.factura_linea_id
  LEFT JOIN finanzas.contactos k ON k.id = d.contacto_id
 WHERE o.id = :id`;

export type EstadoCobroOrden = RespuestaCobro & { factura: { id: number; numero: string | null } | null };

/** Estado del cobro de una orden clínica; null si la orden no existe. Acepta la transacción en curso. */
export async function estadoCobro(ordenId: number, c?: Cliente): Promise<EstadoCobroOrden | null> {
  const desde = (await cfgTexto('fin13_desde', '')).trim();
  const f = await uno<Fila>(SQL, { id: ordenId, desde }, c);
  if (!f) return null;
  const r = decidirCobro({
    ordenEstado: f.estado,
    legado: f.legado,
    porFacturar: f.por_facturar,
    urgente: f.urgente,
    factura: f.factura_id
      ? { estado: f.factura_estado ?? '', total: Number(f.total), pagado: Number(f.pagado), acreditado: Number(f.acreditado), cortesia: f.cortesia }
      : null,
    // La orden de la ARS cuyo reclamo se anuló queda «anulada» (no «atendida sin factura»)
    lineaAcreditada: f.linea_acreditada || (f.origen === 'ars' && !f.cubierto_ars),
    cubiertoArs: f.cubierto_ars,
    creditoAprobado: f.credito_aprobado,
  });
  return { ...r, factura: f.factura_id ? { id: f.factura_id, numero: f.factura_numero } : null };
}
