import type { EmpresaEval, ExtraEval, FormEval, MotivoEval, PdfCtxEval, ValoresEval } from '@ecovita/shared';

/** Todo lo que necesita el documento: el formulario (guardado o lo que hay en pantalla) y el contexto de la API. */
export interface DocEval {
  f: FormEval; v: ValoresEval; ex: ExtraEval; motivo: MotivoEval; unidad: 'kg' | 'lbs';
  empresa: EmpresaEval | null; dias: number; ctx: PdfCtxEval;
  /** Vista previa: lo de la pantalla, sin guardar (marca «VISTA PREVIA»). */
  previa: boolean;
}
export type EstadoDoc = 'borrador' | 'finalizado' | 'anulado';
export const estadoDe = (d: DocEval): EstadoDoc => (d.f.estado === 'finalizado' || d.f.estado === 'anulado' ? d.f.estado : 'borrador');
export const nombrePac = (d: DocEval) => `${d.f.paciente.nombre} ${d.f.paciente.apellido}`.trim();
export const laboral = (d: DocEval) => d.motivo.cat.includes('laboral');
/** Nombre de la empresa: el escrito en el motivo laboral o el de la ficha elegida. */
export const empresaNombre = (d: DocEval) => (laboral(d) ? String(d.v.lab_empresa_nombre ?? '').trim() : '') || d.empresa?.nombre_comercial || d.empresa?.nombre || '';
