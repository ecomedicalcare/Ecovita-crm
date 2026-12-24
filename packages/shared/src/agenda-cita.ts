import { z } from 'zod';
import { cedulaValida } from './pacientes-form.js';

/**
 * Regla única de la cita (Parte B · M3, FRM-001/002/003; 24-dic-2026): la pantalla la usa para marcar cada campo y la
 * API para rechazar lo que llegue mal. Antes había tres reglas de teléfono distintas y una cédula con el dígito
 * verificador mal se guardaba igual.
 */

/** Teléfono: solo dígitos, espacios, guiones, paréntesis y «+», con 10 a 15 dígitos (809-555-0000, +1 809…). */
export function telefonoValido(tel: string) {
  const s = tel.trim();
  const n = s.replace(/\D/g, '').length;
  return /^[\d\s()+-]+$/.test(s) && n >= 10 && n <= 15;
}

/** Documento opcional: vacío, cédula con verificador o pasaporte (5 a 20 letras y números). */
export function documentoError(doc: string): string | null {
  const d = doc.replace(/[\s.-]/g, '');
  if (!d) return null;
  if (/^\d{11}$/.test(d)) return cedulaValida(d) ? null : 'El dígito verificador no coincide: revisa la cédula.';
  return /^[A-Za-z0-9]{5,20}$/.test(d) ? null : 'Escribe una cédula de 11 dígitos o un pasaporte de 5 a 20 letras y números.';
}

const texto = (max: number) => z.string().trim().max(max);

export const citaSchema = z.object({
  nombre: texto(100).min(1, 'Escribe el nombre del paciente.'),
  apellido: texto(150).min(1, 'Escribe el apellido del paciente.'),
  telefono: z.string().refine(telefonoValido, 'Escribe un teléfono de 10 dígitos (809-555-0000).'),
  email: z
    .string()
    .trim()
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'El correo no es válido: revisa que tenga @ y dominio.'),
  cedula_pasaporte: z.string().superRefine((v, ctx) => {
    const e = documentoError(v);
    if (e) ctx.addIssue({ code: 'custom', message: e });
  }),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige la fecha de la cita.'),
  hora: z.string().regex(/^\d{2}:\d{2}$/, 'Elige la hora de la cita.'),
  estudios: z
    .array(z.object({ estudio: z.string() }).passthrough())
    .refine((l) => l.some((e) => e.estudio.trim()), 'Agrega al menos un estudio.'),
});
export type CitaEntrada = z.infer<typeof citaSchema>;

/** Lista de espera (FRM-006): nombre, y un teléfono o un correo para avisarle; los dos con su formato. */
export const esperaSchema = z
  .object({
    nombre: texto(160).min(3, 'Escribe el nombre y apellido del paciente.'),
    telefono: z.string().trim().refine((v) => !v || telefonoValido(v), 'Escribe un teléfono de 10 dígitos (809-555-0000).'),
    email: z.string().trim().refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'El correo no es válido: revisa que tenga @ y dominio.'),
  })
  .passthrough()
  .refine((o) => !!o.telefono || !!o.email, { message: 'Escribe un teléfono o un correo para avisarle.', path: ['telefono'] });
