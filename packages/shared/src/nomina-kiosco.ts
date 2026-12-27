import { z } from 'zod';
import { TIPOS_MARCA, type TipoMarca } from './nomina-marcas.js';

/**
 * Kiosco de ponche (pon-2b, D5): la tableta de recepción con el permiso «Kiosco de ponche». Cada persona toca su nombre,
 * pone su PIN de 6 dígitos y se toma una foto. Cinco PIN errados bloquean 15 minutos.
 */
export const INTENTOS_PIN = 5;
export const MINUTOS_BLOQUEO_PIN = 15;

/** Un PIN fácil de adivinar (todos iguales o en escalera) no se acepta. */
export function pinDebil(pin: string): boolean {
  if (/^(\d)\1{5}$/.test(pin)) return true;
  const d = [...pin].map(Number);
  const paso = d[1]! - d[0]!;
  return Math.abs(paso) === 1 && d.every((x, i) => i === 0 || x - d[i - 1]! === paso);
}
const pin = z.string().regex(/^\d{6}$/, 'El PIN son 6 números.');

export const ponerPinSchema = z.object({ pin, repetir: z.string() })
  .refine((p) => !pinDebil(p.pin), { path: ['pin'], message: 'Ese PIN es muy fácil de adivinar: evita números iguales o seguidos.' })
  .refine((p) => p.pin === p.repetir, { path: ['repetir'], message: 'Los dos PIN no coinciden.' });
export type PonerPin = z.infer<typeof ponerPinSchema>;

export const kioscoEstadoSchema = z.object({ empleado_id: z.number().int().positive(), pin });
export const kioscoMarcarSchema = kioscoEstadoSchema.extend({
  tipo: z.enum(TIPOS_MARCA),
  sucursal_id: z.number().int().positive({ message: 'Elige la sede de este kiosco.' }),
  foto: z.string().min(100, 'Falta la foto.').max(700_000, 'La foto es muy pesada.'),
});
export type KioscoMarcar = z.infer<typeof kioscoMarcarSchema>;

export interface KioscoDatos { personas: { id: number; nombre: string }[]; sedes: { id: number; nombre: string }[] }
export interface KioscoEstado { nombre: string; permitidas: TipoMarca[] }

/** pon-5: el enlace propio de la tablet, uno vigente por sede. La sede la pone el enlace, nunca la tablet. */
export const sedeTabletaSchema = z.object({ sucursal_id: z.number().int().positive({ message: 'Elige la sede.' }) });
export interface TabletaSede { sucursal_id: number; sede: string; creado_en: string | null; ultimo_uso: string | null }
