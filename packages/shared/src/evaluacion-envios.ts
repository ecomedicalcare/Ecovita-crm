/**
 * Envíos de la evaluación médica (evaluacion-3 parte 2): correo al paciente con el PDF, WhatsApp con el enlace de
 * verificación, ZIP y correo a empresas (empresa-correo-actions.php del CRM). El PDF lo arma el navegador con el mismo
 * documento; la API valida, envía y deja la traza.
 *
 * Mejora sobre el CRM: a la empresa solo va lo que el paciente autorizó en su evaluación — expediente si autorizó los
 * estudios, certificado de aptitud (sin datos clínicos) si autorizó solo la aptitud, nada si no autorizó—; el resto
 * entra solo con una confirmación explícita y queda en la bitácora.
 */
export type DocEnvioEval = 'expediente' | 'aptitud';
export interface PlantillaEmpresaEval { id: number; nombre: string; asunto: string; cuerpo: string; adjuntar_evaluaciones: boolean; predeterminada: boolean }
export interface EvalEnvioEmpresa { id: number; codigo: string; paciente: string; doc: DocEnvioEval | null; motivo: string }
export interface GrupoEmpresaEval {
  empresa_id: number; nombre: string; email: string; email_rrhh: string; contacto: string;
  evaluaciones: EvalEnvioEmpresa[]; vars: Record<string, string>;
}
export interface PreviaEmpresasEval {
  grupos: GrupoEmpresaEval[]; sin_empresa: number; no_finalizadas: number; plantillas: PlantillaEmpresaEval[];
  admin_email: string; max_evaluaciones: number; max_mb: number;
}
/** Variables de las plantillas de correo a empresas (ecm_variables_lista del CRM). */
export const VARIABLES_CORREO_EMPRESA: readonly [string, string][] = [
  ['empresa', 'Nombre de la empresa'], ['contacto', 'Persona de contacto'], ['cargo_contacto', 'Cargo del contacto'], ['clinica', 'Nombre de tu clínica'],
  ['telefono_clinica', 'Teléfono de tu clínica'], ['fecha', 'Fecha de envío'], ['periodo', 'Período'], ['total_evaluaciones', 'Evaluaciones incluidas'],
  ['total_evaluados', 'Personas evaluadas'],
];
export const rellenarVars = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m);
/** Texto por defecto si no hay plantillas activas (la segunda plantilla de fábrica del CRM, sin el reporte). */
export const PLANTILLA_EMPRESA_DEFECTO = {
  asunto: 'Evaluaciones médicas — {empresa}',
  cuerpo: 'Buen día, {contacto}:\n\nReciba un cordial saludo de parte de {clinica}.\n\nAdjuntamos las {total_evaluaciones} evaluación(es) médica(s) finalizadas de su personal ({periodo}).\n\nLas evaluaciones contienen información médica confidencial. Le pedimos limitar su uso a los fines de salud ocupacional y resguardarlas con la debida reserva.\n\nAtentamente,\n{clinica}\n{telefono_clinica}',
};
