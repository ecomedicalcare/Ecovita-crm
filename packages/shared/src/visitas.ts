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
export const ORIGENES_TICKET = ['cita', 'indicacion', 'pacs', 'certificado', 'evaluacion', 'factura'] as const;
export type OrigenTicket = (typeof ORIGENES_TICKET)[number];

/**
 * qr-3 (Carlos 23-dic-2026, tarjeta «Siempre, junto con la factura»): al cobrar, el ticket sale solo (`auto`). Cuando no
 * corresponde, la API no imprime nada y dice por qué: apagado en Plantillas, factura sin nada clínico, sin paciente, o el
 * paciente ya tiene su ticket de hoy (reimprimirlo anularía la clave del papel que se llevó).
 */
export type MotivoSinTicket = 'apagado' | 'sin_clinico' | 'sin_paciente' | 'ya_impreso';
export interface TicketOmitido { omitido: MotivoSinTicket; msg: string }
export const esTicketOmitido = (r: TicketAcceso | TicketOmitido): r is TicketOmitido => 'omitido' in r;

/** Un documento de la visita, como lo muestra el ticket (sin contenido clínico). */
export interface DocVisita { tipo: 'indicacion' | 'certificado' | 'evaluacion' | 'pacs'; titulo: string; numero: string; estado: 'listo' | 'proceso' | 'anulado' }

/**
 * El ticket de acceso: el mismo recibo térmico (ReciboDoc) con la visita en lugar del documento. `codigo` lleva la clave
 * visible, `qr` el enlace al portal con la clave y `grupo` los documentos de la visita.
 */
export interface TicketAcceso extends ReciboDoc {
  acceso: { visita: string; clave: string; url: string; portal: string; docs: DocVisita[]; barras: string | null; whatsapp: { telefono: string; texto: string } | null };
}

/**
 * qr-2b · Portal del paciente (V3–V4). El paciente entra con el número de la visita, la clave del ticket y su fecha de
 * nacimiento; recibe una sesión de 30 minutos. Cada documento listo trae su ruta de /validar y un pase para descargarlo
 * allí (la descarga y la bitácora son las mismas de la validación).
 */
export interface EntradaPortal { numero: string; clave: string; nacimiento: string }

export interface DocPortal extends DocVisita {
  /** Ruta /validar/… con el pase en el fragmento; null si todavía no se descarga. */
  enlace: string | null;
  /** Por qué no se descarga todavía (en proceso, retenido por cobro, se entrega en el centro). */
  aviso: string | null;
}

export interface SesionPortal {
  sesion: string;
  vence: string;
  visita: { numero: string; fecha: string; paciente: string; clave_vence: string };
  clinica: { nombre: string; logo: string | null; telefono: string; whatsapp: string };
  docs: DocPortal[];
}

/** El pase de descarga va en el fragmento del enlace: /validar/IN-…#pase=… (nunca llega al servidor). */
export const enlaceConPase = (ruta: string, pase: string) => `${ruta}#pase=${encodeURIComponent(pase)}`;
