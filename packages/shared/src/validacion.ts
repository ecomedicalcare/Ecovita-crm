/**
 * qr-1 (Carlos, 18-dic-2026, Q1): una sola página pública /validar/:codigo para todos los documentos clínicos. El código
 * lleva delante el tipo (IN-, CE-, EV-, PA-, RS-, ML-, NE-) y detrás el token opaco del documento. La factura y la cotización
 * no son clínicas y siguen en /validar/factura (Q5).
 */
export const TIPOS_VALIDACION = {
  IN: 'indicacion', CE: 'certificado', EV: 'evaluacion', PA: 'pacs', RS: 'reporte-salud', ML: 'medico-legal',
  /** fcu-6 (R8): la nota de evolución entra al mismo motor de validación. */
  NE: 'nota',
} as const;
export type PrefijoValidacion = keyof typeof TIPOS_VALIDACION;
export type TipoValidacion = (typeof TIPOS_VALIDACION)[PrefijoValidacion];

const PREFIJO = Object.fromEntries(Object.entries(TIPOS_VALIDACION).map(([p, t]) => [t, p])) as Record<TipoValidacion, PrefijoValidacion>;

/** Ruta pública de validación de un documento: /validar/IN-<token>. */
export const rutaValidar = (tipo: TipoValidacion, token: string) => `/validar/${PREFIJO[tipo]}-${encodeURIComponent(token)}`;

/** Tipo y token de un código /validar/:codigo; null si el prefijo no existe. */
export function leerCodigo(codigo: string): { tipo: TipoValidacion; token: string } | null {
  const m = /^([A-Za-z]{2})-(.{1,120})$/.exec(codigo.trim());
  const tipo = m ? TIPOS_VALIDACION[m[1]!.toUpperCase() as PrefijoValidacion] : undefined;
  return m && tipo ? { tipo, token: m[2]! } : null;
}

/** Documentos que el paciente puede descargar desde la validación con su fecha de nacimiento (Q3, hasta el portal de qr-2). */
export const TIPOS_CON_DESCARGA: readonly TipoValidacion[] = ['indicacion', 'certificado', 'pacs'];

/** Respuesta del POST /api/publico/pase: un pase firmado que vence a los 30 minutos. */
export interface PaseValidacion { pase: string; vence: string }
