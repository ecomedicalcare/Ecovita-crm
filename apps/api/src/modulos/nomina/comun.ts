import type { AccessClaims, PermisoPedido } from '@ecovita/shared';
import { tienePermiso } from '@ecovita/shared';
import type { ZodIssue, ZodTypeAny, output } from 'zod';
import { HttpError } from '@/lib/http';

/**
 * Lo común de Nómina: quién pide, qué puede y la validación de entradas.
 * - Ver (lista, ficha, estructura, documentos): puede_ver_nomina, en la ruta.
 * - Crear o cambiar empleados, salarios y estructura: puede_calcular_nomina (quien prepara la nómina).
 * - Confirmar el tamaño de la empresa: puede_aprobar_nomina (plan §2b).
 */
export interface Quien { uid: number; claims: AccessClaims }
export const puede = (q: Quien, x: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, x);

/**
 * D5 (nom-9, Carlos 15-dic-2026): lo de cada persona (salarios, recibos, vencimientos) solo lo ve quien calcula o aprueba.
 * Los recibos los ve además quien paga, porque paga uno por uno. Quien solo ve Nómina recibe los totales.
 */
export const veDetalle = (q: Quien) => puede(q, 'puede_calcular_nomina') || puede(q, 'puede_aprobar_nomina');
export const veRecibos = (q: Quien) => veDetalle(q) || puede(q, 'puede_pagar_nomina');
export function exigirDetalle(q: Quien, recibos = false) {
  if (!(recibos ? veRecibos(q) : veDetalle(q))) throw new HttpError(403, 'Lo de cada persona solo lo ve quien calcula, aprueba o paga la nómina.', 'sin_permiso');
}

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
  throw new HttpError(400, enEspanol(e), String(e.path[0] ?? 'datos'));
}

/** hon-4c2 (CON-010): los mensajes por defecto de Zod salen en inglés; los propios del esquema se respetan. */
function enEspanol(e: ZodIssue): string {
  if (!/^(Invalid|Required|Expected|String must|Number must|Array must)/.test(e.message)) return e.message;
  if (e.code === 'invalid_type' && e.received === 'undefined') return 'Este campo es obligatorio.';
  if (e.code === 'invalid_enum_value') return `Elige una opción válida: ${e.options.join(', ')}.`;
  return 'Revisa este dato: no tiene el formato esperado.';
}

/** Un id positivo de la entrada o un 400. */
export function idDe(v: unknown, campo = 'id'): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, 'Falta elegir el registro: actualiza la lista e intenta de nuevo.', campo);
  return n;
}

/** Hoy en Santo Domingo (YYYY-MM-DD), para vigencias y antigüedad. */
export const hoyRD = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' });

/** Errores de llave única de PostgreSQL con un mensaje que se entiende. */
export function duplicado(e: unknown, msg: string, campo: string): never {
  if ((e as { code?: string })?.code === '23505') throw new HttpError(409, msg, campo);
  throw e;
}
