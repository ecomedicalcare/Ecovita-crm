/**
 * qr-2 (V1–V6 aprobados por Carlos el 18-dic-2026): la visita del paciente y su ticket de acceso al portal. La visita es
 * el paciente en un día y reúne todos los documentos de ese día (V1). La clave tiene 8 caracteres sin letras que se
 * confundan (V2) y el QR abre /portal/V-… con la clave en el fragmento (#), que no llega al servidor (V3).
 */
import type { ReciboDoc } from './docmed.js';

/** Sin 0/O, 1/I/L: lo que se lee mal en un ticket térmico. */
export const ALFABETO_CLAVE = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const LARGO_CLAVE = 8;
/** V2: la clave vence a los 90 días. */
export const DIAS_CLAVE = 90;

/** Quita espacios y guiones, pasa a mayúsculas; null si no es una clave posible. */
export function normalizarClave(c: string): string | null {
  const t = c.replace(/[\s-]/g, '').toUpperCase();
  return t.length === LARGO_CLAVE && [...t].every((x) => ALFABETO_CLAVE.includes(x)) ? t : null;
}
/** La clave en el ticket: ABCD-2345. */
export const claveVisible = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;

/** Número de visita: V-2026-000123. */
export const numeroVisita = (anio: number | string, n: number) => `V-${anio}-${String(n).padStart(6, '0')}`;
export const esNumeroVisita = (s: string) => /^V-\d{4}-\d{6}$/.test(s.trim().toUpperCase());

/** V3: ruta del portal; con la clave, va en el fragmento para que no viaje al servidor ni quede en registros. */
export const rutaPortal = (numero: string, clave?: string) => `/portal/${encodeURIComponent(numero)}${clave ? `#k=${clave}` : ''}`;

/** Desde dónde se pide el ticket (V5). */
export const ORIGENES_TICKET = ['cita', 'indicacion', 'pacs', 'certificado', 'evaluacion'] as const;
export type OrigenTicket = (typeof ORIGENES_TICKET)[number];

/** Un documento de la visita, como lo muestra el ticket (sin contenido clínico). */
export interface DocVisita { tipo: 'indicacion' | 'certificado' | 'evaluacion' | 'pacs'; titulo: string; numero: string; estado: 'listo' | 'proceso' | 'anulado' }

/**
 * El ticket de acceso: el mismo recibo térmico (ReciboDoc) con la visita en lugar del documento. `codigo` lleva la clave
 * visible, `qr` el enlace al portal con la clave y `grupo` los documentos de la visita.
 */
export interface TicketAcceso extends ReciboDoc {
  acceso: { visita: string; clave: string; url: string; portal: string; docs: DocVisita[]; barras: string | null; whatsapp: { telefono: string; texto: string } | null };
}
