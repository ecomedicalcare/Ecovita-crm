import type { LadoPacs, ModalidadPacs, NuevoEstudioPacs, PacienteBuscaPacs, PrioridadPacs } from '@ecovita/shared';

/** Estado del formulario «Nuevo estudio» (PacsNuevo de pacs.js). */
export interface FormNuevo {
  paciente: PacienteBuscaPacs | null; modalidad: ModalidadPacs; tipo: string; manual: string; region: string; solicitante: string;
  interpreta: number; equipo: string; lado: LadoPacs | null; indicacion: string; prioridad: PrioridadPacs; urgente: boolean; notas: string; vigencia: number | null;
}
export const FORM0: FormNuevo = { paciente: null, modalidad: 'ECO', tipo: '', manual: '', region: '', solicitante: '', interpreta: 0, equipo: '', lado: null, indicacion: '',
  prioridad: 'normal', urgente: false, notas: '', vigencia: null };
export const OTRO = '__otro';
export type Poner = (c: Partial<FormNuevo>) => void;
export const tipoFinal = (f: FormNuevo) => (f.tipo === OTRO ? f.manual.trim() : f.tipo);

export const aEnvio = (f: FormNuevo): NuevoEstudioPacs => ({
  paciente_id: f.paciente?.id ?? 0, modalidad: f.modalidad, tipo_estudio: tipoFinal(f), region_anatomica: f.region, medico_solicitante_texto: f.solicitante,
  medico_interpreta_id: f.interpreta || null, equipo_utilizado: f.equipo, lado: f.lado, indicacion_clinica: f.indicacion, prioridad: f.prioridad, urgente: f.urgente,
  notas_tecnico: f.notas, imagenes_vigencia_dias: f.vigencia,
});
