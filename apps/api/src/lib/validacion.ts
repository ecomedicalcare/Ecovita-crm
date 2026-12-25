import { createHmac, timingSafeEqual } from 'node:crypto';
import type { TipoValidacion } from '@ecovita/shared';
import { env } from './env';
import { HttpError } from './http';
import { permitir } from './limites';
import { ej } from './pg';

/**
 * Validación pública de documentos por QR (qr-1, Q2–Q4 de Carlos, 18-dic-2026): lo común a todos los tipos.
 * - Mismo límite para todos: 20 consultas cada 10 minutos por conexión, con aviso visible (429).
 * - Bitácora de cada consulta (seguridad.validaciones): tipo, acción, resultado y huella HMAC de la IP, nada del paciente.
 * - Paciente enmascarado: iniciales y los últimos 4 del documento.
 * - Pase de descarga: el paciente confirma su fecha de nacimiento (5 intentos) y recibe un pase firmado de 30 minutos.
 */
const clave = () => env().JWT_ACCESS_SECRET;
const huellaIp = (ip: string) => createHmac('sha256', clave()).update(`ip:${ip}`).digest('hex').slice(0, 32);

/** Iniciales del nombre: «María José Peña» → «M. J. P.». */
export const mascaraNombre = (n: string) =>
  n.trim().split(/\s+/).filter(Boolean).map((w) => `${[...w][0]!.toUpperCase()}.`).join(' ');

/** Últimos 4 caracteres del documento: «001-1234567-8» → «•••• 5678». */
export function mascaraDoc(d: string) {
  const l = d.replace(/[^A-Za-z0-9]/g, '');
  return l.length < 5 ? '' : `•••• ${l.slice(-4)}`;
}

/** Anota la consulta en la bitácora. Nunca hace fallar la validación (si la migración 127 no está, se omite). */
export async function anotarValidacion(tipo: TipoValidacion | 'factura' | 'portal', resultado: string, ip: string, accion = 'consulta') {
  await ej(`INSERT INTO seguridad.validaciones (tipo, accion, resultado, ip_huella) VALUES (:tipo, :accion, :resultado, :ip)`,
    { tipo, accion, resultado: resultado.slice(0, 40), ip: huellaIp(ip) }).catch(() => undefined);
}

/** 20 consultas cada 10 minutos por conexión, compartido por todos los tipos; si se pasa, 429 con aviso. */
export async function limiteValidar(tipo: TipoValidacion | 'factura' | 'portal', ip: string) {
  if (await permitir(`val:${ip}`, 20, 600)) return;
  await anotarValidacion(tipo, 'limite', ip);
  throw new HttpError(429, 'Demasiadas consultas desde su conexión. Espere unos minutos e inténtelo de nuevo.', 'limite');
}

/** Límite + bitácora en un paso: corre la validación y anota su resultado (o el error). */
export async function conBitacora<T>(tipo: TipoValidacion | 'factura' | 'portal', ip: string, fn: () => Promise<T>, resultado: (r: T) => string, accion = 'consulta'): Promise<T> {
  await limiteValidar(tipo, ip);
  try {
    const r = await fn();
    await anotarValidacion(tipo, resultado(r), ip, accion);
    return r;
  } catch (e) {
    await anotarValidacion(tipo, e instanceof HttpError ? e.codigo ?? String(e.status) : 'error', ip, accion);
    throw e;
  }
}

const MIN_PASE = 30;
const firmaPase = (tipo: string, token: string, exp: number) =>
  createHmac('sha256', clave()).update(`pase:${tipo}:${token}:${exp}`).digest('hex').slice(0, 32);

/** Pase de descarga para un documento: «<vence en segundos>.<firma>». */
export function crearPase(tipo: TipoValidacion, token: string) {
  const exp = Math.floor(Date.now() / 1000) + MIN_PASE * 60;
  return { pase: `${exp}.${firmaPase(tipo, token, exp)}`, vence: new Date(exp * 1000).toISOString() };
}

/** Exige un pase válido y vigente para ese documento; si no, 403 con salida («confirme su fecha de nacimiento»). */
export function exigirPase(tipo: TipoValidacion, token: string, pase: string | null) {
  const m = /^(\d{10})\.([a-f0-9]{32})$/.exec(pase ?? '');
  const exp = m ? Number(m[1]) : 0;
  const bueno = !!m && exp > Date.now() / 1000 && timingSafeEqual(Buffer.from(m[2]!), Buffer.from(firmaPase(tipo, token, exp)));
  if (!bueno) throw new HttpError(403, 'Para descargar el documento, confirme primero su fecha de nacimiento.', 'pase');
}
