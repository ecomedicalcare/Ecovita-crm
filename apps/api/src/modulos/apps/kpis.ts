import { KPIS_APPS, tienePermiso, veTotales, type AccessClaims, type ClaveKpiApps, type KpiApps } from '@ecovita/shared';
import { resumenError } from '@/lib/http';
import { uno } from '@/lib/pg';

/**
 * Las 8 cifras de la vista aplicaciones (plan-modo-aplicaciones.md §2; Carlos, 12-dic-2026). Cada una se calcula solo
 * si el usuario tiene su permiso, con el mismo criterio de su módulo: ventas y vencido como el pulso de Ventas,
 * por pagar como Compras, por informar como el contador del menú y las tareas como las «tuyas» de la Agenda.
 * Si una consulta falla, esa cifra no sale y las demás sí. Solo totales: ningún dato de pacientes.
 */
const HOY = `(now() AT TIME ZONE 'America/Santo_Domingo')::date`;
const MES = `date_trunc('month', ${HOY})`;
const FACTURA = `d.deleted_at IS NULL AND d.tipo = 'factura' AND d.estado NOT IN ('borrador', 'anulada')`;

type Fila = { v: number | null; n: number | null; p?: number | null };
type Calculo = (uid: number) => Promise<Fila | null | undefined>;

const CALCULOS: Record<ClaveKpiApps, Calculo> = {
  ventas_mes: () =>
    uno<Fila>(`SELECT coalesce(sum(d.total) FILTER (WHERE d.fecha >= ${MES}), 0)::float AS v,
        count(*) FILTER (WHERE d.fecha >= ${MES})::int AS n,
        coalesce(sum(d.total) FILTER (WHERE d.fecha >= ${MES} - interval '1 month' AND d.fecha < ${MES}), 0)::float AS p
      FROM ventas.documentos d WHERE ${FACTURA} AND d.fecha >= ${MES} - interval '1 month'`),
  // Ventas netas (sin ITBIS) menos su costo promedio de Ítems; lo que no tiene costo cuenta como servicio sin costo
  utilidad_mes: () =>
    uno<Fila>(`SELECT (coalesce(sum(l.subtotal - l.descuento), 0) - coalesce(sum(l.cantidad * coalesce(i.costo_promedio, 0)), 0))::float AS v,
        count(DISTINCT d.id)::int AS n
      FROM ventas.documentos d JOIN ventas.lineas l ON l.documento_id = d.id LEFT JOIN finanzas.items i ON i.id = l.item_id
      WHERE ${FACTURA} AND d.fecha >= ${MES}`),
  cobrar_vencido: () =>
    uno<Fila>(`SELECT coalesce(sum(d.total - d.acreditado - d.pagado), 0)::float AS v, count(*)::int AS n
      FROM ventas.documentos d WHERE d.deleted_at IS NULL AND d.tipo = 'factura' AND d.estado IN ('emitida', 'parcial') AND d.vence < ${HOY}`),
  pagar_vencido: () =>
    uno<Fila>(`SELECT coalesce(sum(a_pagar - pagado), 0)::float AS v, count(*)::int AS n FROM compras.facturas
      WHERE deleted_at IS NULL AND estado IN ('pendiente', 'parcial') AND coalesce(vence, fecha) < ${HOY}`),
  // Las del día sin canceladas ni ausentes; n = las que faltan por atender
  citas_hoy: () =>
    uno<Fila>(`SELECT count(*)::int AS v, count(*) FILTER (WHERE estado IN ('pendiente', 'confirmada'))::int AS n FROM agenda.citas
      WHERE deleted_at IS NULL AND (fecha AT TIME ZONE 'America/Santo_Domingo')::date = ${HOY} AND estado NOT IN ('cancelada', 'no_show')`),
  pacientes_mes: () =>
    uno<Fila>(`SELECT count(*)::int AS v, null::int AS n FROM clinico.pacientes
      WHERE deleted_at IS NULL AND creado_en >= ${MES}`),
  pacs_por_informar: () =>
    uno<Fila>(`SELECT count(*)::int AS v, count(*) FILTER (WHERE pe.urgente)::int AS n FROM pacs.estudios pe
      WHERE pe.estado = 'completado' AND pe.deleted_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM pacs.informes pi WHERE pi.estudio_id = pe.id AND pi.estado_informe = 'final')`),
  tareas_vencidas: (uid) =>
    uno<Fila>(
      `SELECT count(*)::int AS v, null::int AS n FROM agenda.tareas
        WHERE deleted_at IS NULL AND NOT coalesce(completada, false) AND fecha < ${HOY}
          AND (asignado_a = :u OR (asignado_a IS NULL AND (creado_por = :u OR coalesce(compartida, false))))`,
      { u: uid },
    ),
};

export async function kpisApps(uid: number, claims: AccessClaims): Promise<KpiApps[]> {
  const mias = KPIS_APPS.filter((k) => tienePermiso(claims.permisos, claims.rol, k.permiso) && (!k.dinero || veTotales(claims.permisos, claims.rol)));
  const filas = await Promise.all(
    mias.map((k) =>
      CALCULOS[k.clave](uid).catch((e) => {
        console.error(`[apps] cifra ${k.clave}`, resumenError(e));
        return null;
      }),
    ),
  );
  return mias.flatMap((k, i): KpiApps[] => {
    const f = filas[i];
    if (!f) return [];
    return [{ clave: k.clave, valor: Number(f.v ?? 0), n: f.n ?? undefined, previo: f.p ?? undefined }];
  });
}
