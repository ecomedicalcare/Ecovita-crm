import type { AccessClaims, PermisoPedido } from '@ecovita/shared';
import { tienePermiso } from '@ecovita/shared';
import type { ZodTypeAny, output } from 'zod';
import { HttpError } from '@/lib/http';

/**
 * Lo común de Nómina: quién pide, qué puede y la validación de entradas.
 * - Ver (lista, ficha, estructura, documentos): puede_ver_nomina, en la ruta.
 * - Crear o cambiar empleados, salarios y estructura: puede_calcular_nomina (quien prepara la nómina).
 * - Confirmar el tamaño de la empresa: puede_aprobar_nomina (plan §2b).
 */
export interface Quien { uid: number; claims: AccessClaims }
export const puede = (q: Quien, x: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, x);

export function exigir(q: Quien, x: PermisoPedido, msg: string) {
  if (!puede(q, x)) throw new HttpError(403, msg, 'sin_permiso');
}
export const exigirEditar = (q: Quien) =>
  exigir(q, 'puede_calcular_nomina', 'Solo quien prepara la nómina puede cambiar empleados, salarios y estructura.');

/** Valida con el esquema de shared; el primer error sale con su campo. */
export function validar<S extends ZodTypeAny>(esquema: S, datos: unknown): output<S> {
  const r = esquema.safeParse(datos);
  if (r.success) return r.data;
  const e = r.error.issues[0]!;
  throw new HttpError(400, e.message, String(e.path[0] ?? 'datos'));
}

/** Un id positivo de la entrada o un 400. */
export function idDe(v: unknown, campo = 'id'): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, 'Falta el registro.', campo);
  return n;
}

/** Hoy en Santo Domingo (YYYY-MM-DD), para vigencias y antigüedad. */
export const hoyRD = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' });

/** Errores de llave única de PostgreSQL con un mensaje que se entiende. */
export function duplicado(e: unknown, msg: string, campo: string): never {
  if ((e as { code?: string })?.code === '23505') throw new HttpError(409, msg, campo);
  throw e;
}
