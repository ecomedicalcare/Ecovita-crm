import { estadoSecuencia, formatoNcf, type DatosNcf, type NcfAnulado, type NcfSecuencia, type NcfTipo } from '@ecovita/shared';
import { ej, sel, type Cliente, uno } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import { exigirCfg, type Quien } from '../configuracion/comun';

/**
 * Comprobantes fiscales (fin-2, docs/plan-finanzas.md): tipos, secuencias autorizadas con lo emitido, lo disponible y su
 * estado (agotada, vencida, por agotarse, por vencer), los anulados del 608 y la toma del siguiente número.
 * El CRM empezaba en 1 aunque el rango dijera «desde 101» y rellenaba los B a 10 dígitos: aquí se respeta el «desde» y el
 * largo de cada serie.
 */
const HOY = `(now() AT TIME ZONE 'America/Santo_Domingo')::date`;
/** Último número usado (el CRM guardaba 0 al crear: se toma «desde − 1»). */
export const ULTIMO = `greatest(coalesce(s.actual, 0), s.desde - 1)`;

export async function leerNcf(q: Quien): Promise<DatosNcf> {
  exigirCfg(q, 'comprobantes');
  const alertaDias = await cfgNum('ncf_alerta_vence_dias', 30, 1, 180);
  const hoy = (await uno<{ h: string }>(`SELECT ${HOY}::text AS h`))!.h;
  const tipos = await sel<NcfTipo>(`SELECT t.id::int AS id, upper(t.codigo) AS codigo, coalesce(t.nombre, '') AS nombre, coalesce(t.descripcion, '') AS descripcion,
      coalesce(t.aplica_itbis, true) AS aplica_itbis, coalesce(t.activo, false) AS activo, t.electronico, t.uso,
      (SELECT count(*)::int FROM finanzas.ncf_secuencias s WHERE s.ncf_tipo_id = t.id AND s.deleted_at IS NULL) AS secuencias
    FROM finanzas.ncf_tipos t WHERE t.deleted_at IS NULL ORDER BY t.electronico, t.orden, t.codigo`);
  const filas = await sel<Omit<NcfSecuencia, 'estado' | 'proximo'>>(`SELECT s.id::int AS id, s.ncf_tipo_id::int AS ncf_tipo_id, upper(t.codigo) AS tipo, coalesce(t.nombre, '') AS tipo_nombre,
      upper(s.serie) AS serie, s.desde::float AS desde, s.hasta::float AS hasta, ${ULTIMO}::float AS actual, s.vence_el::text AS vence_el, coalesce(s.activo, false) AS activo,
      coalesce(s.alerta_agot, 20)::int AS alerta_agot, coalesce(s.autorizacion, '') AS autorizacion, coalesce(s.nota, '') AS nota,
      (${ULTIMO} - s.desde + 1)::float AS emitidos, (s.hasta - ${ULTIMO})::float AS disponibles
    FROM finanzas.ncf_secuencias s JOIN finanzas.ncf_tipos t ON t.id = s.ncf_tipo_id WHERE s.deleted_at IS NULL ORDER BY t.electronico, t.orden, s.desde`);
  const anulados = await sel<NcfAnulado>(`SELECT a.id::int AS id, upper(t.codigo) AS tipo, a.desde_ncf, a.hasta_ncf, a.cantidad, a.motivo, a.fecha::text AS fecha, coalesce(a.nota, '') AS nota,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = a.creado_por), '') AS por
    FROM finanzas.ncf_anulados a JOIN finanzas.ncf_tipos t ON t.id = a.ncf_tipo_id WHERE a.deleted_at IS NULL ORDER BY a.fecha DESC, a.id DESC LIMIT 60`);
  // El próximo número salta los anulados (como al facturar)
  const saltar = (serie: string, n: number) => { let x = n, mover = true; while (mover) { mover = false; for (const a of anulados) if (a.desde_ncf.slice(0, 3) === serie && Number(a.desde_ncf.slice(3)) <= x && Number(a.hasta_ncf.slice(3)) >= x) { x = Number(a.hasta_ncf.slice(3)) + 1; mover = true; } } return x; };
  const secuencias = filas.map((x) => { const p = saltar(x.serie, x.actual + 1); return { ...x, proximo: p <= x.hasta ? formatoNcf(x.serie, p) : null, estado: estadoSecuencia(x, hoy, alertaDias) }; });
  return { tipos, secuencias, anulados, alertaDias };
}

/**
 * Toma el siguiente comprobante de un tipo DENTRO de la transacción de la factura: bloquea la secuencia (FOR UPDATE)
 * para que dos cajeros nunca reciban el mismo número; usa la activa, sin vencer y con números, que vence primero.
 * Devuelve null si no hay ninguna disponible (la factura no se emite).
 */
export async function tomarNcf(t: Cliente, tipoId: number): Promise<{ ncf: string; secuenciaId: number } | null> {
  const s = await uno<{ id: number; serie: string; siguiente: number }>(`SELECT s.id::int AS id, upper(s.serie) AS serie, (${ULTIMO} + 1)::float AS siguiente
    FROM finanzas.ncf_secuencias s WHERE s.ncf_tipo_id = :t AND s.activo AND s.deleted_at IS NULL AND ${ULTIMO} < s.hasta
      AND (s.vence_el IS NULL OR s.vence_el >= ${HOY}) ORDER BY s.vence_el NULLS LAST, s.desde LIMIT 1 FOR UPDATE`, { t: tipoId }, t);
  if (!s) return null;
  // Un número anulado (608) no se vuelve a usar: se salta hasta el final de su rango
  let n = s.siguiente;
  for (;;) {
    const a = await uno<{ fin: number }>(`SELECT max(substr(hasta_ncf, 4)::bigint)::float AS fin FROM finanzas.ncf_anulados
      WHERE deleted_at IS NULL AND left(desde_ncf, 3) = :se AND substr(desde_ncf, 4)::bigint <= :n AND substr(hasta_ncf, 4)::bigint >= :n`, { se: s.serie, n }, t);
    if (!a?.fin) break;
    n = a.fin + 1;
  }
  const tope = await uno<{ hasta: number }>(`SELECT hasta::float AS hasta FROM finanzas.ncf_secuencias WHERE id = :id`, { id: s.id }, t);
  if (!tope || n > tope.hasta) { await ej(`UPDATE finanzas.ncf_secuencias SET actual = hasta WHERE id = :id`, { id: s.id }, t); return null; }
  await ej(`UPDATE finanzas.ncf_secuencias SET actual = :n WHERE id = :id`, { n, id: s.id }, t);
  return { ncf: formatoNcf(s.serie, n), secuenciaId: s.id };
}
