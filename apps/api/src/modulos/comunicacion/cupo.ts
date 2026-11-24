import type { AvisoCuota, CanalProv } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import type { Prov } from './proveedores';

/**
 * Cuota de cada proveedor (hub-3): cuántos salieron hoy y este mes (sistema.proveedores_uso), si está agotado
 * (sistema.proveedores_agotados, hasta medianoche o hasta fin de mes) y los avisos activos para la campanita.
 */
const TZ = `'America/Santo_Domingo'`;
const HOY = `(now() AT TIME ZONE ${TZ})::date`;
const FIN_DIA = `((date_trunc('day', now() AT TIME ZONE ${TZ}) + interval '1 day') AT TIME ZONE ${TZ})`;
const FIN_MES = `((date_trunc('month', now() AT TIME ZONE ${TZ}) + interval '1 month') AT TIME ZONE ${TZ})`;

export async function uso(c: CanalProv, slot: number): Promise<{ hoy: number; mes: number }> {
  const r = await uno<{ hoy: number; mes: number }>(`SELECT coalesce(sum(n) FILTER (WHERE dia = ${HOY}), 0)::int AS hoy,
      coalesce(sum(n) FILTER (WHERE dia >= date_trunc('month', ${HOY})), 0)::int AS mes FROM sistema.proveedores_uso WHERE canal = :c AND slot = :s`, { c, s: slot }).catch(() => null);
  return r ?? { hoy: 0, mes: 0 };
}

export async function sumar(c: CanalProv, slot: number) {
  await ej(`INSERT INTO sistema.proveedores_uso (canal, slot, dia, n) VALUES (:c, :s, ${HOY}, 1)
    ON CONFLICT (canal, slot, dia) DO UPDATE SET n = sistema.proveedores_uso.n + 1`, { c, s: slot }).catch(() => undefined);
}

/** ¿Ya llegó a su límite propio? */
export async function enLimite(p: Prov): Promise<boolean> {
  if (!p.limite) return false;
  const u = await uso(p.canal, p.slot);
  return (p.periodo === 'mes' ? u.mes : u.hoy) >= p.limite;
}

export async function agotado(c: CanalProv, slot: number) {
  return uno<{ id: number; motivo: string; desde: string; hasta: string }>(`SELECT id::int AS id, motivo, desde::text, hasta::text FROM sistema.proveedores_agotados
    WHERE canal = :c AND slot = :s AND deleted_at IS NULL AND hasta > now() ORDER BY desde DESC LIMIT 1`, { c, s: slot }).catch(() => null);
}

/** Lo marca agotado (una sola vez mientras dure) y devuelve true si es nuevo: así el aviso sale una vez. */
export async function marcar(p: Prov, motivo: string, siguiente: string | null, porLimite: boolean): Promise<boolean> {
  if (await agotado(p.canal, p.slot)) return false;
  const hasta = porLimite && p.periodo === 'mes' ? FIN_MES : FIN_DIA;
  await ej(`INSERT INTO sistema.proveedores_agotados (canal, slot, proveedor, motivo, siguiente, hasta) VALUES (:c, :s, :p, :m, :sig, ${hasta})`,
    { c: p.canal, s: p.slot, p: p.nombre, m: motivo.slice(0, 400), sig: siguiente }).catch(() => undefined);
  console.warn(`[comunicacion] ${p.canal}: ${p.nombre} sin cuota (${motivo})${siguiente ? ` → sigue ${siguiente}` : ''}`);
  return true;
}

/** Reactivar a mano (el usuario recargó la cuenta o subió de plan). */
export async function reactivar(c: CanalProv, slot: number, uid: number) {
  await ej(`UPDATE sistema.proveedores_agotados SET deleted_at = now(), deleted_by = :u WHERE canal = :c AND slot = :s AND deleted_at IS NULL`, { c, s: slot, u: uid });
}

/** Avisos activos (campanita y mensaje). */
export async function avisosCuota(): Promise<AvisoCuota[]> {
  return sel<AvisoCuota>(`SELECT id::int AS id, canal, proveedor, motivo, siguiente, desde::text, hasta::text FROM sistema.proveedores_agotados
    WHERE deleted_at IS NULL AND hasta > now() ORDER BY desde DESC LIMIT 10`).catch(() => []);
}
