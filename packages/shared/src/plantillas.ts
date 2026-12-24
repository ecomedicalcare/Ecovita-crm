import type { PdfDoc } from './docmed.js';
import type { TicketAcceso } from './visitas.js';

/**
 * Plantillas (Documentos médicos › Plantillas): reemplaza Configuraciones › Indicación médica del CRM
 * (configuracion.php?tab=indicaciones + guardar_indicaciones de configuracion-actions.php) y reúne las plantillas
 * de Certificados y Médico-legales. Mismas claves de configuracion_clinica (indicacion_* · im_envio_* · im_recibo_*).
 */

/** Claves de los ajustes y su tipo: b = interruptor ('1'/'0'), n = número, t = texto. */
export const AJUSTES_IM = {
  indicacion_vigencia_dias: 'n', indicacion_max_medicamentos: 'n', indicacion_requiere_diagnostico: 'b', indicacion_alerta_controlados: 'b',
  indicacion_controlados_doble_firma: 'b', indicacion_pdf_firma: 'b', indicacion_pdf_sello_medico: 'b', indicacion_validar_firma_sello: 'b',
  indicacion_instrucciones_default: 't', indicacion_pdf_formato: 't', indicacion_pdf_marca_agua: 'b', indicacion_pdf_marca_agua_alpha: 'n',
  indicacion_pdf_columnas: 'n',
  im_envio_email_on: 'b', im_envio_wa_on: 'b', im_envio_sms_on: 'b', im_envio_email_pdf: 'b', im_envio_receta_doble: 'b', im_envio_tutor: 'b',
  im_envio_email_asunto: 't', im_envio_email_cuerpo: 't', im_envio_wa_texto: 't', im_envio_sms_texto: 't',
  im_recibo_papel: 't', im_recibo_qr: 't', im_recibo_titulo: 't', im_recibo_cedula: 'b', im_recibo_edad: 'b', im_recibo_medico: 'b', im_recibo_docs: 'b',
  im_recibo_sello: 'b', im_recibo_mensaje: 't', im_recibo_pie: 't', im_recibo_al_cobrar: 'b',
} as const;
export type ClaveAjusteIm = keyof typeof AJUSTES_IM;
export type AjustesIm = { [K in ClaveAjusteIm]: (typeof AJUSTES_IM)[K] extends 'b' ? boolean : (typeof AJUSTES_IM)[K] extends 'n' ? number : string };

/** Largo máximo de cada texto (los mismos s($_POST[…], N) del CRM). */
export const MAX_TEXTO_IM: Partial<Record<ClaveAjusteIm, number>> = {
  indicacion_instrucciones_default: 1000, im_envio_email_asunto: 200, im_envio_email_cuerpo: 3000, im_envio_wa_texto: 1000, im_envio_sms_texto: 480,
  im_recibo_titulo: 60, im_recibo_mensaje: 160, im_recibo_pie: 100,
};

/** Variables de los mensajes al paciente (IM_ENV_VARS de includes/indicaciones_envio.php). */
export const VARIABLES_ENVIO: readonly [string, string][] = [
  ['{nombre}', 'Primer nombre del paciente'], ['{paciente}', 'Nombre completo'], ['{titulo}', 'Tipo de documento (Orden de Laboratorio…)'],
  ['{numero}', 'Número (OLB-2026-0001)'], ['{fecha}', 'Fecha de emisión'], ['{vence}', 'Válida hasta'], ['{medico}', 'Médico que la firma'],
  ['{centro}', 'Nombre del centro'], ['{telefono_centro}', 'Teléfono del centro'], ['{enlace}', 'Enlace de descarga del PDF'], ['{validar}', 'Enlace de verificación (QR)'],
];

/** Plantilla rápida = un tipo de documento: «sistema» (receta y general: solo color, símbolo y título), «base» (de fábrica) o «propia». */
export type ClasePlantillaIm = 'sistema' | 'base' | 'propia';
export interface DefPlantillaIm { color: string; simbolo: string; titulo: string; texto: string; icono: string }
export interface PlantillaIm {
  id: number; clave: string; tipo: ClasePlantillaIm; nombre: string; icono: string; ico: string; texto: string; orden: number; activo: boolean;
  color: string; simbolo: string; titulo: string; prefijo: string; ambito: 'recetas' | 'ordenes'; def: DefPlantillaIm | null;
}
/** Lo que se guarda de cada plantilla (borrar = solo las propias). */
export interface PlantillaImGuardar {
  id: number; clave: string; nombre: string; icono: string; texto: string; color: string; simbolo: string; titulo: string; activo: boolean; orden: number; ambito?: 'recetas' | 'ordenes'; borrar?: boolean;
}

export interface CanalListo { email: boolean; whatsapp: boolean; sms: boolean }
export interface DatosPlantillasIm {
  ajustes: AjustesIm; porDefecto: Partial<AjustesIm>; plantillas: PlantillaIm[]; uso: Record<string, number>;
  pulso: { mes: number; recetas: number; vigentes: number }; anio: string; clinica: string; telefono: string; listos: CanalListo;
  /** Documento y recibo de ejemplo con los datos del centro: la vista previa los pinta con el MISMO diseño del PDF. */
  muestra: PdfDoc; recibo: TicketAcceso;
  /** doc-3: la receta de ejemplo para el editor de la hoja y si los documentos nuevos salen con el diseño nuevo. */
  muestraReceta: PdfDoc; disenoNuevo: boolean;
}
export interface ResumenPlantillas {
  indicaciones: { tipos: number; propias: number; apagadas: number } | null;
  certificados: { personalizadas: number; total: number } | null;
  legales: { activas: number; total: number } | null;
}
export interface PedidoGuardarIm { ajustes: Partial<AjustesIm>; plantillas?: PlantillaImGuardar[] }
export interface RespGuardarIm { ok: true; msg: string; guardadas: number; eliminadas: number }
