import { anotar } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import { cfg, cfgTexto } from '../acceso/config';
import { tienePermiso, type PermisoPedido } from '@ecovita/shared';
import { err, limpio, s, type Quien } from './comun';

/**
 * Servicios y operación (config-4): datos «de un vistazo» de PACS e Inventario y sus reglas propias de guardado
 * (guardar_pacs y guardar_inventario de configuracion-actions.php).
 */
const HOY = `(now() AT TIME ZONE 'America/Santo_Domingo')::date`;

/** Pulso de PACS: estudios, pacientes, papelera, informes vigentes, plantillas por modalidad y la última retención. */
export async function extraPacs(q: Quien) {
  const vig = Math.max(1, Math.min(24, Number(await cfg('pacs_vigencia_meses', 6)) || 6));
  const r = await uno<Record<string, number>>(`SELECT
      (SELECT count(*)::int FROM pacs.estudios WHERE deleted_at IS NULL) AS est,
      (SELECT count(DISTINCT paciente_id)::int FROM pacs.estudios WHERE deleted_at IS NULL) AS pac,
      (SELECT count(*)::int FROM pacs.estudios WHERE deleted_at IS NOT NULL) AS pap,
      (SELECT count(*)::int FROM pacs.informes i JOIN pacs.estudios e ON e.id = i.estudio_id AND e.deleted_at IS NULL
        WHERE i.deleted_at IS NULL AND i.estado_informe = 'final') AS firm,
      (SELECT count(*)::int FROM pacs.informes i JOIN pacs.estudios e ON e.id = i.estudio_id AND e.deleted_at IS NULL
        WHERE i.deleted_at IS NULL AND i.estado_informe = 'final' AND i.firmado_en IS NOT NULL AND i.firmado_en + make_interval(months => :vig) > now()) AS vig`, { vig }).catch(anotar('configuracion/servicios', null));
  const pl = await sel<{ m: string; n: number }>(`SELECT upper(coalesce(modalidad, 'OTR')) AS m, count(*)::int AS n FROM pacs.plantillas_informe
    WHERE deleted_at IS NULL AND coalesce(activa, true) GROUP BY 1 ORDER BY 2 DESC`).catch(anotar('configuracion/servicios', []));
  const u = await cfgTexto('pacs_purga_ultimo_resultado', '');
  let ultimo: unknown = null; try { ultimo = u ? JSON.parse(u) : null; } catch { ultimo = null; }
  return { ...(r ?? {}), plantillas: Object.fromEntries(pl.map((x) => [x.m, x.n])), ultimo, admin: await cfgTexto('smtp_admin_email', ''),
    centro: (await cfgTexto('clinic_nombre_com', '')) || (await cfgTexto('clinic_name', 'ECOMEDICC')), puedeEliminar: tienePermiso(q.claims.permisos, q.claims.rol, 'puede_eliminar_pacs' as PermisoPedido) };
}

/** Inventario: existencia y mínimo de cada artículo activo y los días que faltan para cada vencimiento (la vista recalcula en vivo). */
export async function extraInv() {
  const a = await sel<{ s: number; m: number }>(`SELECT stock_actual::float AS s, stock_minimo::float AS m FROM inventario.articulos
    WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo' AND stock_minimo > 0 LIMIT 2000`).catch(anotar('configuracion/servicios', []));
  const v = await sel<{ d: number }>(`SELECT (fecha_vencimiento - ${HOY})::int AS d FROM inventario.articulos
    WHERE deleted_at IS NULL AND stock_actual > 0 AND fecha_vencimiento IS NOT NULL AND fecha_vencimiento <= ${HOY} + 365 LIMIT 2000`).catch(anotar('configuracion/servicios', []));
  const n = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM inventario.articulos WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo'`).catch(anotar('configuracion/servicios', null));
  return { articulos: n?.n ?? 0, stock: a.map((x) => [x.s, x.m]), vence: v.map((x) => x.d) };
}

/** Lista «una por línea» (guardar_inventario): sin vacíos ni repetidas, 60 caracteres y 60 elementos. */
export const listaCfg = (v: unknown) => [...new Set((Array.isArray(v) ? v : s(v).split(/\r\n|\r|\n/)).map((x) => limpio(x, 60)).filter(Boolean))].slice(0, 60);

export const ESPECIAL_SERVICIOS: Record<string, (v: unknown) => unknown> = {
  inv_factor_por_reponer: (v) => { const f = Number(s(v).replace(',', '.')); return (Number.isFinite(f) && f > 0 ? Math.max(1.1, Math.min(5, f)) : 1.5).toFixed(2); },
  inv_areas: (v) => { const l = listaCfg(v); if (!l.length) throw err('Deja al menos un área del centro.'); return l; },
  inv_unidades: (v) => { const l = listaCfg(v); if (!l.length) throw err('Deja al menos una unidad de medida.'); return l; },
};
