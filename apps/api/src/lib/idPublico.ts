import { tienePermiso, type AccessClaims, type PermisoPedido } from '@ecovita/shared';
import { HttpError } from './http';
import { uno, type Cliente } from './pg';
import { segLog, type Peticion } from '../modulos/acceso/registro';

/**
 * fin-14c · IDOR (docs/guias/ids-predecibles-idor.md): cada id de un documento financiero que llega a la API se resuelve
 * aquí, con el alcance del usuario en la MISMA consulta (permiso del recurso + que no esté borrado). Llega el `public_id`
 * (UUID v4) que ven la web, las URL y los PDF; el id numérico se acepta solo en la transición (etapa 3 de la guía) y pasa
 * por el mismo filtro. Si no existe o no le toca, el mismo 404 y se anota el intento en la bitácora (sin decir cuál fue).
 * Un recurso que no esté en la tabla no se resuelve: denegar por defecto.
 */
export type Recurso = 'venta' | 'cobro' | 'asiento' | 'compra' | 'reclamo_ars' | 'lote_ars';
type Politica = { tabla: string; permisos: readonly PermisoPedido[]; alcance: string; nombre: string };

/** `x` es el alias de la tabla en la consulta. El alcance se suma al WHERE junto con el id. */
export const POLITICAS: Record<Recurso, Politica> = {
  venta: { tabla: 'ventas.documentos', permisos: ['puede_ver_facturas'], alcance: 'x.deleted_at IS NULL', nombre: 'el documento' },
  cobro: { tabla: 'ventas.cobros', permisos: ['puede_ver_facturas'],
    alcance: 'EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.id = x.documento_id AND d.deleted_at IS NULL)', nombre: 'el cobro' },
  asiento: { tabla: 'contabilidad.asientos', permisos: ['puede_ver_contabilidad'], alcance: 'x.deleted_at IS NULL', nombre: 'el asiento' },
  compra: { tabla: 'compras.facturas', permisos: ['puede_ver_contabilidad'], alcance: 'x.deleted_at IS NULL', nombre: 'la factura del proveedor' },
  reclamo_ars: { tabla: 'finanzas.ars_reclamos', permisos: ['puede_ver_facturas'], alcance: 'TRUE', nombre: 'el reclamo' },
  lote_ars: { tabla: 'finanzas.ars_lotes', permisos: ['puede_ver_facturas'], alcance: 'TRUE', nombre: 'el lote' },
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const esUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);
const ENTERO = /^[1-9]\d{0,17}$/;

export interface QuienId { uid: number; claims: AccessClaims }

/** El 404 único: el mismo texto exista o no (no confirma qué ids existen). */
export const noEncontrado = (r: Recurso) => new HttpError(404, `No se encontró ${POLITICAS[r].nombre}.`, 'no_encontrado');

/** La forma del valor: UUID → por `public_id`; entero → por `id` (transición). Lo demás no se consulta. */
export function forma(v: unknown): { u: string | null; n: string | null } | null {
  const t = typeof v === 'number' ? String(v) : typeof v === 'string' ? v.trim() : '';
  if (esUuid(t)) return { u: t.toLowerCase(), n: null };
  if (ENTERO.test(t)) return { u: null, n: t };
  return null;
}

/** El id interno de `valor` si el usuario puede ver ese recurso; si no, null. */
export async function buscarId(q: QuienId, r: Recurso, valor: unknown, c?: Cliente): Promise<number | null> {
  const pol = POLITICAS[r], f = forma(valor);
  if (!pol || !f) return null;
  if (!pol.permisos.some((p) => tienePermiso(q.claims.permisos, q.claims.rol, p))) return null;
  const w = f.u ? 'x.public_id = :u::uuid' : 'x.id = :n::bigint';
  const fila = await uno<{ id: number }>(`SELECT x.id::int AS id FROM ${pol.tabla} x WHERE ${w} AND (${pol.alcance})`, { u: f.u, n: f.n }, c);
  return fila?.id ?? null;
}

/** Como buscarId, pero si no le toca: anota el intento y lanza el 404 único. */
export async function idInterno(q: QuienId, r: Recurso, valor: unknown, p?: Peticion, c?: Cliente): Promise<number> {
  const id = await buscarId(q, r, valor, c);
  if (id != null) return id;
  if (p && forma(valor)) await segLog('acceso_denegado', `fin-14c: ${r} no visible para el usuario`, q.uid, p);
  throw noEncontrado(r);
}

/**
 * Cambia en el cuerpo de la petición los campos que nombran un recurso por su id interno, ya con el alcance revisado.
 * Un campo vacío se deja como viene (cada servicio decide si es obligatorio); uno con valor que no se ve → 404.
 */
export async function resolverIds<T extends Record<string, unknown>>(q: QuienId, cuerpo: T, campos: Record<string, Recurso>, p?: Peticion): Promise<T> {
  const fuera: Record<string, unknown> = { ...cuerpo };
  for (const [campo, r] of Object.entries(campos)) {
    const v = cuerpo[campo];
    if (v == null || v === '' || v === 0) continue;
    fuera[campo] = await idInterno(q, r, v, p);
  }
  return fuera as T;
}
