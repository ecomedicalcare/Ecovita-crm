import type { BandejaConsultorio, ConsultaConsultorio, DocumentosConsulta, RespuestaAtender, RespuestaEvalConsulta, RespuestaFinalizar } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas del Consultorio (/api/consultorio/:accion). Los catálogos (CIE-10, Vademécum, citas) son los de Historia clínica. */
const B = '/api/consultorio/';
export const claveBandeja = (fecha: string, medico: string) => `${B}bandeja?${new URLSearchParams({ ...(fecha && { fecha }), ...(medico && { medico }) })}`;
export const bandeja = (clave: string) => api<BandejaConsultorio>(clave);
export const claveConsulta = (id: number) => `${B}consulta?id=${id}`;
export const consulta = (id: number) => api<ConsultaConsultorio>(claveConsulta(id));
export const claveDocumentos = (id: number) => `${B}documentos?consulta=${id}`;
export const documentos = (clave: string) => api<DocumentosConsulta>(clave, { cache: 'no-store' });

/** Escritura: refresca la bandeja, la Agenda y la Historia. La consulta abierta no se vuelve a pedir en cada autoguardado. */
async function enviar<T>(accion: string, datos: Record<string, unknown>): Promise<T> {
  const r = await api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  for (const p of [`${B}bandeja`, '/api/historia/', '/api/agenda/', '/api/medicos/']) invalidar(p);
  return r;
}
export const atender = (cita_id: number) => enviar<RespuestaAtender>('atender', { cita_id });
/** Sin cita: la consulta del paciente (por su historia o su ficha); `otra` abre un borrador nuevo aunque ya tenga uno. */
export const abrirConsulta = (d: { cita_id?: number; hc_id?: number; paciente_id?: number; otra?: boolean }) => enviar<RespuestaAtender>('atender', d);
export const guardar = (datos: Record<string, unknown>) => enviar<{ ok: true; id: number; version: string; avisos: string[]; msg: string }>('guardar', datos);
export const finalizar = (datos: Record<string, unknown>) => enviar<RespuestaFinalizar>('finalizar', datos);
export const descartar = (id: number) => enviar<{ ok: true; msg: string }>('descartar', { id });
/** fcu-3b: la evaluación ocupacional de la consulta (la retoma, liga la de la cita o la crea). */
export const evaluacionDeConsulta = (consulta: number) => enviar<RespuestaEvalConsulta>('evaluacion', { consulta });
