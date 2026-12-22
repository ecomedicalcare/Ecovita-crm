import { z } from 'zod';
import { MODALIDADES_PACS, type ModalidadPacs } from './catalogo.js';
import { SECCIONES_INFORME, type SeccionInforme } from './informe.js';

/**
 * inf-4 (plan-informe-pacs §B): frases rápidas del informe. Se abren al escribir «/» en la hoja: las de la modalidad
 * del estudio (o de todas) y de la sección donde está el cursor (o de cualquiera). El HTML puede llevar campos.
 */
export interface FrasePacs {
  id: number; atajo: string; titulo: string; html: string;
  /** null = todas las modalidades. */ modalidad: ModalidadPacs | null;
  /** null = cualquier sección. */ seccion: SeccionInforme | null;
  activa: boolean; orden: number;
}

const SECCIONES = SECCIONES_INFORME.map((s) => s.k) as [SeccionInforme, ...SeccionInforme[]];
export const fraseSchema = z.object({
  frase_id: z.number().int().min(0).default(0),
  atajo: z.string().trim().min(1, 'Escribe el atajo.').max(30).regex(/^[\p{L}\d-]+$/u, 'El atajo va sin espacios (letras, números o guiones).'),
  titulo: z.string().trim().min(1, 'Escribe el título.').max(80),
  html: z.string().max(20000),
  modalidad: z.enum(MODALIDADES_PACS as unknown as [ModalidadPacs, ...ModalidadPacs[]]).nullable(),
  seccion: z.enum(SECCIONES).nullable(),
  activa: z.boolean().default(true),
});
export type GuardarFrasePacs = z.input<typeof fraseSchema>;

/** Normaliza para buscar: sin tildes ni mayúsculas. */
const plano = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');

/**
 * Las frases que se ofrecen al escribir «/consulta» en una sección de un estudio: activas, de su modalidad o de todas,
 * de su sección o de cualquiera; primero las que empiezan por la consulta y las más específicas.
 */
export function frasesPara(lista: readonly FrasePacs[], o: { consulta: string; modalidad?: string | null; seccion?: SeccionInforme | null }): FrasePacs[] {
  const q = plano(o.consulta);
  const puntos = (f: FrasePacs) => {
    const a = plano(f.atajo), t = plano(f.titulo);
    const coincide = !q ? 1 : a.startsWith(q) ? 3 : t.startsWith(q) ? 2 : a.includes(q) || t.includes(q) ? 1 : 0;
    return coincide && coincide * 10 + (f.modalidad ? 2 : 0) + (f.seccion ? 1 : 0);
  };
  return lista
    .filter((f) => f.activa && (!f.modalidad || !o.modalidad || f.modalidad === o.modalidad) && (!f.seccion || !o.seccion || f.seccion === o.seccion))
    .map((f) => ({ f, p: puntos(f) })).filter((x) => x.p > 0)
    .sort((a, b) => b.p - a.p || a.f.orden - b.f.orden || a.f.atajo.localeCompare(b.f.atajo, 'es'))
    .map((x) => x.f).slice(0, 8);
}

/** Lo escrito después de «/» al final del texto antes del cursor (null si no se está escribiendo un atajo). */
export const consultaBarra = (antes: string): string | null => /(?:^|\s)\/([\p{L}\d-]{0,30})$/u.exec(antes)?.[1] ?? null;
