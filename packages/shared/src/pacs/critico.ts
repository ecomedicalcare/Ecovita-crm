/**
 * pacs-m2 (plan docs/plan-pacs-completo.md §A; Carlos, 22-dic-2026): F1 hallazgo crítico con circuito cerrado y F5
 * adenda firmada aparte. Lo comparten la web y la API: medios del aviso, plazo, esquemas y el texto del mensaje.
 */
import { z } from 'zod';

/** Minutos para registrar el aviso de un crítico antes de escalar al administrador («Acuse registrado, 60 min»). */
export const MINUTOS_CRITICO = 60;

export const MEDIOS_CRITICO = { telefono: 'Teléfono', whatsapp: 'WhatsApp', correo: 'Correo', en_persona: 'En persona' } as const;
export type MedioCritico = keyof typeof MEDIOS_CRITICO;
const MEDIOS = Object.keys(MEDIOS_CRITICO) as [MedioCritico, ...MedioCritico[]];

const sinEtiquetas = (t: string) => t.replace(/<[^>]*>/g, '').trim();

/** El hallazgo en una línea, como se marca en el informe (también lo valida la API al firmar). */
export const hallazgoCriticoSchema = z.string().transform(sinEtiquetas)
  .pipe(z.string().min(3, 'Escriba en una línea cuál es el hallazgo crítico.').max(300, 'El hallazgo es muy largo (máximo 300).'));

/** «Registrar aviso»: a quién se avisó, por qué medio y, si se eligió del directorio, qué médico. */
export const avisoCriticoSchema = z.object({
  estudio_id: z.number().int().positive(),
  avisado_a: z.string().transform(sinEtiquetas).pipe(z.string().min(2, 'Escriba a quién se avisó.').max(150, 'El nombre es muy largo (máximo 150).')),
  medio: z.enum(MEDIOS, { errorMap: () => ({ message: 'Elija por qué medio se avisó.' }) }),
  nota: z.string().transform(sinEtiquetas).pipe(z.string().max(500, 'La nota es muy larga (máximo 500).')).optional(),
  /** Médico del directorio al que se avisó: queda como solicitante del estudio si no tenía uno. */
  medico_id: z.number().int().positive().nullable().optional(),
}).strict();
export type AvisoCritico = z.input<typeof avisoCriticoSchema>;

/** «Enviar por correo» desde el aviso: al correo del médico del directorio. */
export const correoCriticoSchema = z.object({ estudio_id: z.number().int().positive(), medico_id: z.number().int().positive() }).strict();

export interface CriticoPacs {
  id: number; hallazgo: string; version: number; marcado: string; marcado_por: string | null;
  /** Minutos desde la firma; sirve para «hace N min» y para marcarlo vencido pasado MINUTOS_CRITICO. */
  minutos: number;
  avisado: { a: string; medio: MedioCritico; nota: string; en: string; por: string | null } | null;
  escalado: string | null;
}
export interface MedicoContactoPacs { id: number; nombre: string; sexo: string | null; telefono: string; email: string }
/** Lo que abre el modal «Avisar hallazgo crítico». */
export interface ContactoCriticoPacs {
  critico: CriticoPacs | null; numero: string; solicitante: string;
  /** El médico del directorio unido al estudio, o el que coincide con el nombre escrito. */
  medico: MedicoContactoPacs | null;
  medicos: MedicoContactoPacs[]; centro: string;
}

/** Mensaje del aviso (WhatsApp y correo). Lleva lo justo para identificar el estudio y pide comunicarse. */
export function mensajeCritico(d: { centro: string; numero: string; paciente: string; hallazgo: string; medico?: string }): string {
  return [`${d.medico ? `${d.medico}: ` : ''}Hallazgo crítico — ${d.centro}.`, `Estudio ${d.numero} de ${d.paciente}: ${d.hallazgo}`,
    'Por favor, comuníquese con el centro para confirmar que recibió este aviso.'].join('\n');
}

/** F5 · Adenda: texto que el médico firma aparte; el informe original no cambia. */
export const adendaSchema = z.object({
  estudio_id: z.number().int().positive(),
  texto: z.string().transform(sinEtiquetas).pipe(z.string().min(3, 'Escriba el texto de la adenda.').max(4000, 'La adenda es muy larga (máximo 4000).')),
  medico_id: z.number().int().positive({ message: 'Elija el médico que firma la adenda.' }),
}).strict();
export type GuardarAdenda = z.input<typeof adendaSchema>;
export interface AdendaPacs { id: number; texto: string; version: number; firmado: string; medico: string; medico_sexo: string | null; medico_id: number }
