import type { AmbienteEcf } from './finanzas-ecf.js';

/**
 * Envío de cada e-CF a la DGII (fin-5c1). Estados según la consulta de TrackId de la DGII (0 No encontrado, 1 Aceptado,
 * 2 Rechazado, 3 En proceso, 4 Aceptado condicional) más los propios de la cola: pendiente (firmado, por enviar) y error
 * (no se pudo conectar: se reintenta solo). Las facturas de consumo (E32) de menos de RD$250,000 van como resumen (RFCE).
 */
export type EstadoEnvioEcf = 'pendiente' | 'en_proceso' | 'aceptado' | 'aceptado_condicional' | 'rechazado' | 'error' | 'anulado';
export const ESTADO_ENVIO_ECF: Record<EstadoEnvioEcf, [string, 'ok' | 'warn' | 'danger' | 'info', string]> = {
  pendiente: ['Por enviar a la DGII', 'info', 'clock'], en_proceso: ['En proceso en la DGII', 'info', 'loader'],
  aceptado: ['Aceptado por la DGII', 'ok', 'circle-check'], aceptado_condicional: ['Aceptado condicional', 'warn', 'circle-alert'],
  rechazado: ['Rechazado por la DGII', 'danger', 'circle-x'], error: ['Sin respuesta: se reintenta', 'warn', 'refresh-cw'],
  anulado: ['Anulado antes de enviarse (ANECF)', 'info', 'ban'], // flu-2 / H2
};
export interface MensajeDgii { codigo: string; valor: string }
export interface EnvioEcf {
  id: number; encf: string; tipo: string; ambiente: AmbienteEcf; estado: EstadoEnvioEcf; resumen: boolean; track_id: string;
  codigo_seguridad: string; fecha_firma: string | null; mensajes: MensajeDgii[]; intentos: number; enviado_en: string | null; respondido_en: string | null;
}
/** Tope del resumen de consumo (RFCE): E32 por debajo de este monto. */
export const TOPE_RFCE = 250_000;
const RUTA: Record<AmbienteEcf, string> = { pruebas: 'testecf', certificacion: 'certecf', produccion: 'ecf' };
const dmy = (iso: string) => `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}`;

/** Fecha y hora de firma como la escribe el e-CF (dd-MM-yyyy HH:mm:ss, hora de Santo Domingo). */
export function fechaFirmaEcf(d: Date): string {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Santo_Domingo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
    .formatToParts(d).reduce<Record<string, string>>((a, x) => ({ ...a, [x.type]: x.value }), {});
  return `${p.day}-${p.month}-${p.year} ${p.hour === '24' ? '00' : p.hour}:${p.minute}:${p.second}`;
}

/** URL del timbre (QR) de la representación impresa: ConsultaTimbre, o ConsultaTimbreFC para el resumen de consumo. */
export function urlTimbreEcf(a: { ambiente: AmbienteEcf; rnc_emisor: string; rnc_comprador: string; encf: string; fecha: string; total: number; fecha_firma: string; codigo: string; resumen: boolean }): string {
  const n = (v: string) => v.replace(/\D/g, '');
  if (a.resumen) return `https://fc.dgii.gov.do/${RUTA[a.ambiente]}/ConsultaTimbreFC?${new URLSearchParams({ RncEmisor: n(a.rnc_emisor), ENCF: a.encf, MontoTotal: a.total.toFixed(2), CodigoSeguridad: a.codigo }).toString().replace(/\+/g, '%20')}`;
  const q = new URLSearchParams({ RncEmisor: n(a.rnc_emisor), ...(a.rnc_comprador ? { RncComprador: n(a.rnc_comprador) } : {}), ENCF: a.encf, FechaEmision: dmy(a.fecha),
    MontoTotal: a.total.toFixed(2), FechaFirma: a.fecha_firma, CodigoSeguridad: a.codigo });
  // El espacio de FechaFirma va como %20 (así lo muestra la DGII), no como «+» de URLSearchParams
  return `https://ecf.dgii.gov.do/${RUTA[a.ambiente]}/ConsultaTimbre?${q.toString().replace(/\+/g, '%20')}`;
}
