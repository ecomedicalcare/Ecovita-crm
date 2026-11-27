/**
 * Finanzas · fin-2 (docs/plan-finanzas.md): comprobantes fiscales de la DGII. NCF de papel = serie B + tipo (2) + 8 dígitos
 * (11 caracteres, p. ej. B0100000001); e-NCF = serie E + tipo (2) + 10 dígitos (13 caracteres, p. ej. E310000000001).
 * El CRM rellenaba siempre a 10 dígitos (los B salían mal): aquí cada serie con su largo.
 */
export interface NcfTipo { id: number; codigo: string; nombre: string; descripcion: string; aplica_itbis: boolean; activo: boolean; electronico: boolean; uso: 'ventas' | 'compras' | 'notas'; secuencias: number }
export interface NcfSecuencia {
  id: number; ncf_tipo_id: number; tipo: string; tipo_nombre: string; serie: string; desde: number; hasta: number; actual: number; vence_el: string | null;
  activo: boolean; alerta_agot: number; autorizacion: string; nota: string; emitidos: number; disponibles: number; proximo: string | null; estado: EstadoSecuencia;
}
export type EstadoSecuencia = 'activa' | 'pausada' | 'agotada' | 'vencida' | 'por_agotarse' | 'por_vencer';
export interface NcfAnulado { id: number; tipo: string; desde_ncf: string; hasta_ncf: string; cantidad: number; motivo: string; fecha: string; nota: string; por: string }
export interface DatosNcf { tipos: NcfTipo[]; secuencias: NcfSecuencia[]; anulados: NcfAnulado[]; alertaDias: number }

/** Motivos de anulación del formato 608 de la DGII. */
export const MOTIVOS_608: [string, string][] = [
  ['01', 'Deterioro de factura preimpresa'], ['02', 'Errores de impresión (factura preimpresa)'], ['03', 'Impresión defectuosa'],
  ['04', 'Corrección de la información'], ['05', 'Cambio de productos'], ['06', 'Devolución de productos'], ['07', 'Omisión de productos'],
  ['08', 'Errores en secuencia de NCF'], ['09', 'Por cese de operaciones'], ['10', 'Pérdida o hurto de talonarios'],
];

export const digitosNcf = (serie: string) => (serie.toUpperCase().startsWith('E') ? 10 : 8);
/** El comprobante completo: serie (B01, E31…) + número con su relleno. */
export const formatoNcf = (serie: string, n: number) => `${serie.toUpperCase()}${String(n).padStart(digitosNcf(serie), '0')}`;
/** ¿Tiene la forma de un NCF o e-NCF? */
export const esNcf = (v: string) => /^B\d{2}\d{8}$/.test(v.toUpperCase()) || /^E\d{2}\d{10}$/.test(v.toUpperCase());
/** El número dentro del NCF (sin la serie). */
export const numeroDeNcf = (v: string) => Number(v.slice(3));
/** Tope de números que admite una serie. */
export const maxNcf = (serie: string) => 10 ** digitosNcf(serie) - 1;

/** Estado de una secuencia: lo peor primero (vencida, agotada) y los avisos antes de llegar. */
export function estadoSecuencia(s: { activo: boolean; disponibles: number; alerta_agot: number; vence_el: string | null }, hoy: string, diasAviso: number): EstadoSecuencia {
  if (s.vence_el && s.vence_el < hoy) return 'vencida';
  if (s.disponibles <= 0) return 'agotada';
  if (!s.activo) return 'pausada';
  if (s.disponibles <= s.alerta_agot) return 'por_agotarse';
  if (s.vence_el) {
    const dias = (Date.parse(s.vence_el) - Date.parse(hoy)) / 86_400_000;
    if (dias <= diasAviso) return 'por_vencer';
  }
  return 'activa';
}
export const ESTADO_SEC: Record<EstadoSecuencia, [string, string]> = {
  activa: ['Activa', 'ok'], pausada: ['Pausada', ''], agotada: ['Agotada', 'danger'], vencida: ['Vencida', 'danger'], por_agotarse: ['Por agotarse', 'warn'], por_vencer: ['Por vencer', 'warn'],
};

/** Aviso de la campanita: una secuencia activa que se acaba o vence. */
/** `ecf_sin_respuesta` (investigación DGII, punto 3): un e-CF lleva más de 48 h sin respuesta de la DGII (el límite es 72 h); `id` es el documento, `serie` su e-NCF y `disponibles` las horas. */
export interface AvisoNcf { id: number; serie: string; estado: 'agotada' | 'vencida' | 'por_agotarse' | 'por_vencer' | 'ecf_sin_respuesta'; disponibles: number; vence: string | null }
