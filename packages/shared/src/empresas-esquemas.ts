/**
 * Reglas de Empresas: los filtros del directorio y el formulario.
 * Va aparte porque el marco de la app usa lo demás del archivo de al lado: así Zod no entra en la carga inicial.
 */
import { z } from 'zod';
import { ORDENES_EMP } from './empresas.js';

export const filtrosEmpSchema = z.object({
  q: z.string().trim().max(100).catch(''),
  sector: z.string().trim().max(100).catch(''),
  activo: z.enum(['', '1', '0']).catch(''),
  correo: z.enum(['', 'si', 'no']).catch(''),
  orden: z.enum(ORDENES_EMP).catch('nombre'),
  p: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type FiltrosEmp = z.infer<typeof filtrosEmpSchema>;

const correos = (etq: string) => z.string().trim().max(250).default('').superRefine((v, c) => {
  for (const e of v.split(/[;,\s]+/).filter(Boolean)) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) c.addIssue({ code: 'custom', message: `El ${etq} «${e}» no es válido.` });
  }
});
const t = (n: number) => z.string().trim().max(n).default('');
export const empresaSchema = z.object({
  nombre: z.string().trim().min(1, 'El nombre es obligatorio.').max(150),
  nombre_comercial: t(150),
  rnc: z.string().trim().max(20).default('').refine((v) => v === '' || /^[0-9\-\s]{5,20}$/.test(v), 'El RNC solo puede tener números y guiones.'),
  sector: t(100),
  cantidad_empleados: z.union([z.coerce.number().int().min(0).max(1_000_000), z.literal('')]).nullable().transform((v) => (v === '' ? null : v)).default(null),
  telefono: t(30),
  email: correos('correo'),
  contacto_nombre: t(150),
  contacto_cargo: t(100),
  contacto_email: correos('correo de Recursos Humanos'),
  contacto_telefono: t(40),
  direccion: t(255),
  notas: t(2000),
});
export type DatosEmpresa = z.infer<typeof empresaSchema>;
export type EntradaEmpresa = z.input<typeof empresaSchema>;
