import { anotar } from '@/lib/http';
import { ej, sel } from '@/lib/pg';
import { equipoDe, listarEquipos } from './posEquipos';
import { exigir, s, type Quien } from './comun';

/**
 * pos-4 · Lo que el CRM ve de los equipos sin conexión (docs/plan-pos.md §3):
 * - el pulso de cada equipo (cuántas ventas tiene sin subir), para el aviso de la campanita;
 * - lo subido, en vivo;
 * - lo que la API rechazó («Por revisar»), registrado aquí, porque en el equipo solo lo ve quien está en él.
 */
export async function pulsoEquipo(q: Quien, i: Record<string, unknown>) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para facturar.');
  const e = await equipoDe(i.token), n = Math.max(0, Math.min(100_000, Number(i.pendientes) || 0));
  await ej(`UPDATE ventas.pos_equipos SET pendientes = :n, pendientes_en = CASE WHEN :n > 0 THEN coalesce(pendientes_en, now()) END WHERE id = :id`, { n, id: e.id });
  return { ok: true };
}

/** La venta que la API rechazó al subir (número ajeno, cajero sin permiso…): queda «Por revisar» hasta que se suba bien. */
export async function anotarRechazo(equipoId: number, v: Record<string, unknown>, motivo: string) {
  await ej(`INSERT INTO ventas.pos_rechazos (uuid, equipo_id, numero, total, motivo) VALUES (:u::uuid, :e, :n, :t, :m)
    ON CONFLICT (uuid) DO UPDATE SET motivo = excluded.motivo, intentos = ventas.pos_rechazos.intentos + 1, actualizado_en = now(), resuelto_en = NULL`,
  { u: s(v.uuid), e: equipoId, n: s(v.numero).slice(0, 40), t: Number(v.total) || 0, m: motivo.slice(0, 500) }).catch(anotar('pos/rechazo', undefined));
}
export const resolverRechazo = (uuid: string) => ej(`UPDATE ventas.pos_rechazos SET resuelto_en = now() WHERE uuid = :u::uuid AND resuelto_en IS NULL`, { u: uuid }).catch(anotar('pos/rechazo', undefined));

/** Ventas › Equipos sin conexión: equipos, lo subido (las últimas 40) y lo que hay que revisar. */
export async function monitorPos(q: Quien) {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para ver las ventas.');
  const verEquipos = q.claims.rol === 'superadmin' || q.claims.permisos.includes('puede_anular_facturas');
  const subidas = await sel<{ id: number; numero: string; ncf: string; total: number; estado: string; emitida_en: string; subida_en: string; equipo: string; cajero: string; cita_id: number | null }>(`SELECT d.id::int AS id,
      coalesce(d.numero, '') AS numero, coalesce(d.ncf, '') AS ncf, d.total::float AS total, d.estado, d.emitida_en::text AS emitida_en, d.creado_en::text AS subida_en,
      e.nombre AS equipo, coalesce(u.nombre, u.usuario, '') AS cajero, d.cita_id::int AS cita_id
    FROM ventas.documentos d JOIN ventas.pos_equipos e ON e.id = d.pos_equipo_id LEFT JOIN seguridad.usuarios u ON u.id = d.creado_por
    WHERE d.deleted_at IS NULL AND d.estado <> 'borrador' ORDER BY d.creado_en DESC LIMIT 40`);
  const revisar = await sel<{ uuid: string; numero: string; total: number; motivo: string; intentos: number; actualizado_en: string; equipo: string }>(`SELECT r.uuid::text AS uuid,
      coalesce(r.numero, '') AS numero, coalesce(r.total, 0)::float AS total, r.motivo, r.intentos, r.actualizado_en::text AS actualizado_en, e.nombre AS equipo
    FROM ventas.pos_rechazos r JOIN ventas.pos_equipos e ON e.id = r.equipo_id WHERE r.resuelto_en IS NULL ORDER BY r.actualizado_en DESC LIMIT 100`);
  return { equipos: verEquipos ? await listarEquipos(q) : [], subidas, revisar, puede_revocar: verEquipos };
}

/** Aviso de la campanita: «Subiendo N facturas sin conexión desde [equipo]» y lo que quedó por revisar. */
export interface AvisoPos { id: number; nombre: string; pendientes: number; desde: string | null; revisar: number }
export async function avisosPos(): Promise<AvisoPos[]> {
  return sel<AvisoPos>(`SELECT e.id::int AS id, e.nombre, e.pendientes, e.pendientes_en::text AS desde,
      (SELECT count(*) FROM ventas.pos_rechazos r WHERE r.equipo_id = e.id AND r.resuelto_en IS NULL)::int AS revisar
    FROM ventas.pos_equipos e WHERE e.deleted_at IS NULL AND e.estado = 'activo' AND (e.pendientes > 0 OR EXISTS (SELECT 1 FROM ventas.pos_rechazos r
      WHERE r.equipo_id = e.id AND r.resuelto_en IS NULL)) ORDER BY e.nombre`).catch(anotar('pos/avisos', [] as AvisoPos[]));
}
