import { resumirIr17, type DatosIr17, type FilaIr17 } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, type Cliente } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/**
 * IR-17 (hon-4a1, P1–P4 aprobadas por Carlos el 17-dic-2026): las retenciones de ISR de todas las compras cuyo primer
 * pago cae en el mes (la retención nace al pagar). Incluye las liquidaciones de honorarios, que son compras. Bajarlo
 * lleva los proveedores y sus montos: va a la bitácora y, si no se puede anotar, no sale (SEG-7).
 */
export async function filasIr17(periodo: string, c?: Cliente): Promise<FilaIr17[]> {
  return sel<FilaIr17>(`SELECT f.id::int AS compra_id, f.numero, f.proveedor, coalesce(f.rnc, '') AS rnc, upper(coalesce(f.ncf, '')) AS ncf,
      p.primero::text AS fecha_pago, coalesce(f.isr_tipo, '') AS tipo, (f.servicios + f.bienes)::float8 AS base, f.isr_retenido::float8 AS retenido,
      EXISTS (SELECT 1 FROM nomina.honorario_liquidaciones l WHERE l.compra_id = f.id) AS honorarios
    FROM compras.facturas f
    JOIN LATERAL (SELECT min(fecha) AS primero FROM compras.pagos WHERE factura_id = f.id AND NOT anulado) p ON true
    WHERE f.deleted_at IS NULL AND f.estado <> 'anulada' AND f.isr_retenido > 0
      AND p.primero >= :d::date AND p.primero < :d::date + interval '1 month'
    ORDER BY p.primero, f.id LIMIT 5000`, { d: periodo }, c);
}

export async function datosIr17(periodo: string, c?: Cliente): Promise<DatosIr17> {
  const [filas, rnc = '', empresa = ''] = await Promise.all([filasIr17(periodo, c), cfgTexto('clinic_rnc', ''), cfgTexto('clinic_name', '')]);
  return { periodo, rnc, empresa, filas, ...resumirIr17(filas) };
}

/** El resumen y el detalle del mes; la pantalla los arma en Excel y en PDF. */
export async function exportarIr17(q: { uid: number }, periodo: string, p: Peticion) {
  const d = await datosIr17(periodo);
  if (!d.filas.length) throw new HttpError(409, 'No hay retenciones de ISR pagadas en ese mes.', 'vacio');
  await registrarLog(q.uid, 'exportar_declaracion', 'nomina', `Bajó el IR-17 de ${periodo.slice(0, 7)} (${d.filas.length} compras)`, p, { estricto: true });
  return d;
}

/** P4: quien aprobó una liquidación cuya retención entra en el mes no paga ese IR-17. */
export async function aproboEnMes(uid: number, periodo: string, c?: Cliente): Promise<boolean> {
  const r = await sel<{ n: number }>(`SELECT 1 AS n FROM nomina.honorario_liquidaciones l
      JOIN LATERAL (SELECT min(fecha) AS primero FROM compras.pagos WHERE factura_id = l.compra_id AND NOT anulado) p ON true
    WHERE l.aprobada_por = :u AND p.primero >= :d::date AND p.primero < :d::date + interval '1 month' LIMIT 1`, { u: uid, d: periodo }, c);
  return r.length > 0;
}
