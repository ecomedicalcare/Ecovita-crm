import { PAPELES_LOGO, logoEnPapel, type BoolClinica, type PapelLogo } from './configuracion.js';

/**
 * Identidad en los documentos (logo-3, docs/propuesta-logo-clinica.md §2.2.5): en qué grupos sale el logo, a qué medida y
 * en qué posición. Viaja una sola vez con el marco (GET /api/marco) y cada impreso lo aplica con lib/logoDoc.ts.
 */
export type GrupoLogo = 'clinicos' | 'legales' | 'facturas' | 'tickets' | 'correos' | 'reserva';
export type AlinearLogoDoc = 'izquierda' | 'centro' | 'derecha';

/** Grupo → interruptor de Mi empresa › Identidad en documentos, con su título y qué cubre. */
export const GRUPOS_LOGO: Record<GrupoLogo, readonly [BoolClinica, string, string]> = {
  clinicos: ['clinic_logo_mostrar', 'Documentos clínicos', 'Recetas, indicaciones, certificados, evaluación médica, notas, historia clínica e informes de PACS'],
  legales: ['logo_legales_mostrar', 'Médico-legales', 'Consentimientos y demás documentos médico-legales'],
  facturas: ['logo_facturas_mostrar', 'Facturas y recibos', 'Facturas, cotizaciones y recibos en hoja'],
  tickets: ['logo_tickets_mostrar', 'Tickets térmicos', 'Tickets de venta y de turno, recibos QR y cierres de caja (80 y 58 mm)'],
  correos: ['logo_correos_mostrar', 'Correos a pacientes', 'Cabecera de los correos de citas, informes, indicaciones, certificados, evaluaciones y facturas'],
  reserva: ['logo_reserva_mostrar', 'Reserva en línea', 'Tarjeta de la clínica en la página para reservar y en la vista previa del enlace en WhatsApp'],
};

export interface IdentidadDocs {
  ancho: number;
  alto: number;
  alinear: AlinearLogoDoc;
  /** Tickets térmicos en blanco y negro (imprime mejor). */
  bn: boolean;
  grupos: Record<GrupoLogo, boolean>;
}

export const IDENTIDAD_DEF: IdentidadDocs = {
  ancho: 22, alto: 0, alinear: 'izquierda', bn: true,
  grupos: { clinicos: true, legales: true, facturas: true, tickets: true, correos: true, reserva: true },
};

/**
 * Estilo en línea del logo en un impreso: el ancho y el alto configurados, hasta el tope de ese papel. `max-width:100%`
 * solo en los tickets (fila propia): dentro de la celda del membrete encogería el logo a 0 (el tope del papel ya lo limita).
 */
export function estiloLogo(i: IdentidadDocs, papel: PapelLogo): string {
  const m = logoEnPapel(papel, i.ancho, i.alto), ticket = papel === 't80' || papel === 't58';
  return `width:${m.ancho}mm;${ticket ? 'max-width:100%;' : ''}max-height:${m.alto || PAPELES_LOGO[papel][3]}mm;object-fit:contain`;
}
