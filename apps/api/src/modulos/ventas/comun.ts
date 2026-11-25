import { tienePermiso, type AccessClaims, type PermisoPedido } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { uno, type Cliente } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';

/**
 * Piezas comunes de Ventas (fin-4): los permisos del CRM (Ver facturas, Facturar, Anular facturas) y la numeración interna
 * por tipo y año (FAC-2026-00001, COT-…, REC-…) con los prefijos de Configuraciones › Finanzas › Comprobantes; se toma
 * dentro de la transacción del documento (sin huecos ni números repetidos).
 */
export interface Quien { uid: number; claims: AccessClaims }
export const puede = (q: Quien, p: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, p);
export function exigir(q: Quien, p: PermisoPedido, msg: string) { if (!puede(q, p)) throw new HttpError(403, msg, 'sin_permiso'); }
export const err = (m: string, st = 400, c = 'validacion') => new HttpError(st, m, c);
export const s = (v: unknown) => (v == null ? '' : String(v));
export const HOY = `(now() AT TIME ZONE 'America/Santo_Domingo')::date`;

const PREF: Record<string, [string, string]> = { factura: ['fact_prefijo_interno', 'FAC'], cotizacion: ['cot_prefijo', 'COT'], recibo: ['rec_prefijo', 'REC'], nota_credito: ['nc_prefijo', 'NC'], caja: ['caja_prefijo', 'CAJ'] };

export async function siguienteNumero(c: Cliente, tipo: keyof typeof PREF): Promise<string> {
  const [k, d] = PREF[tipo]!, pref = ((await cfgTexto(k, d)) || d).toUpperCase();
  const r = await uno<{ anio: number; ultimo: number }>(`INSERT INTO ventas.numeracion (tipo, anio, ultimo) VALUES (:t, extract(year FROM ${HOY})::int, 1)
    ON CONFLICT (tipo, anio) DO UPDATE SET ultimo = ventas.numeracion.ultimo + 1 RETURNING anio, ultimo`, { t: tipo }, c);
  return `${pref}-${r!.anio}-${String(r!.ultimo).padStart(5, '0')}`;
}
