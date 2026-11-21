import type { ClaveVital, EstadoNota, EvolNota, NotaFila, OrigenNota } from './notas-evolucion.js';
import type { FrasesNota } from './notas-textos.js';

/** Tipos del episodio, el formulario SOAP y la lectura de una nota (notas-2). */
export interface MedicoNota {
  id: number; titulo: string; nombre: string; especialidad: string; subespecialidad: string; exequatur: string; cmd: string; cedula: string;
  firma: string | null; sello: string | null; sello_forma: string;
}
/** El origen de la nota (evaluación o consulta de Historia clínica) con su paciente. */
export interface OrigenNotaInfo {
  origen: OrigenNota; id: number; codigo: string; estado: string; fecha: string; historia_id: number | null;
  paciente: { id: number; nombre: string; edad: string; sexo: string; documento: string };
}
export type VitalesValores = Partial<Record<ClaveVital, number | null>>;
export interface AdendaNota { id: number; texto: string; motivo: string; fecha: string; autor: string }
export interface NotaCompleta {
  id: number; codigo: string; estado: EstadoNota; evolucion: EvolNota | null; fecha: string; hora: string | null; proximo_control: string | null;
  subjetivo: string; objetivo: string; analisis: string; plan: string; vitales: VitalesValores; medico_firma_id: number | null;
  firmado_en: string | null; motivo_anulacion: string; redacto: string; adendas: AdendaNota[]; legacy_id: number | null;
}
export interface NotaAnterior { id: number; codigo: string; fecha: string; subjetivo: string; objetivo: string; analisis: string; plan: string; evolucion: EvolNota | null; vitales: VitalesValores }
/** Lo que necesita el formulario o la lectura (GET /api/notas/nota). */
export interface ContextoNota {
  origen: OrigenNotaInfo; nota: NotaCompleta | null; anterior: NotaAnterior | null; medicos: MedicoNota[]; medico_usuario: number | null;
  frases: FrasesNota; perm: { crear: boolean; eliminar: boolean }; origen_abierto: boolean;
}
export interface PuntoVitalNota { fecha: string; codigo: string; ta_s: number | null; ta_d: number | null; fc: number | null; spo2: number | null; temperatura: number | null; peso: number | null }
/** El episodio: origen, sus notas, resumen y tendencia (GET /api/notas/episodio). */
export interface EpisodioNotas {
  origen: OrigenNotaInfo; notas: NotaFila[]; resumen: { total: number; firmadas: number; borradores: number; ultima: string | null };
  tendencia: PuntoVitalNota[]; perm: { crear: boolean; eliminar: boolean }; origen_abierto: boolean;
}
export interface GuardarNota {
  id: number; origen: OrigenNota; origen_id: number; fecha: string; hora: string; evolucion: EvolNota | ''; proximo_control: string;
  subjetivo: string; objetivo: string; analisis: string; plan: string; vitales: VitalesValores; medico_firma_id: number;
}
