import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from './env';
import { HttpError } from './http';
import { sinMetadatos } from './metadatos';

/**
 * Archivos clínicos de Ecognia en una carpeta PRIVADA (ARCHIVOS_DIR, fuera de la web pública): nunca tienen URL propia,
 * solo los sirve la API con sesión y permiso (docs/seguridad.md: archivos clínicos nunca públicos). El tipo se decide por
 * el contenido (firma de bytes), no por el nombre ni por lo que dice el navegador.
 */
export const MAX_BYTES = 15 * 1024 * 1024;
export const TIPOS: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4' };

export const carpetaArchivos = () => path.resolve(env().ARCHIVOS_DIR || path.join(process.cwd(), 'archivos-privados'));

/** pdf | png | jpg | webp | gif | mp4 según los primeros bytes; null si no es ninguno. */
export function tipoReal(b: Buffer): keyof typeof TIPOS | null {
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  if (b[0] === 0x89 && b.subarray(1, 4).toString('latin1') === 'PNG') return 'png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  if (/^GIF8[79]a$/.test(b.subarray(0, 6).toString('latin1'))) return 'gif';
  if (b.subarray(4, 8).toString('latin1') === 'ftyp') return 'mp4'; // pacs-d3b: clips del ecógrafo (solo donde se acepta mp4)
  return null;
}

/** Ruta absoluta de una relativa, sin salir de la carpeta. */
function absoluta(rel: string): string {
  const base = carpetaArchivos(), abs = path.resolve(base, rel);
  if (!abs.startsWith(base + path.sep)) throw new HttpError(400, 'Ruta de archivo no válida.', 'archivo');
  return abs;
}

/** Guarda en <carpeta>/<sub>/<aaaa-mm>/<uuid>.<ext> y devuelve la ruta relativa (la que va a la base). */
export interface OpcionesGuardar { maxBytes?: number; aceptar?: (keyof typeof TIPOS)[] }
const ACEPTAR0: (keyof typeof TIPOS)[] = ['pdf', 'png', 'jpg', 'webp'];
const NOMBRE: Record<string, string> = { pdf: 'PDF', png: 'PNG', jpg: 'JPG', webp: 'WEBP', gif: 'GIF', mp4: 'MP4' };
export async function guardarArchivo(sub: string, b: Buffer, o: OpcionesGuardar = {}): Promise<{ ruta: string; ext: string; mime: string }> {
  const max = o.maxBytes ?? MAX_BYTES, aceptar = o.aceptar ?? ACEPTAR0;
  if (!/^[a-z0-9_-]+(\/[a-z0-9_-]+)*$/.test(sub)) throw new HttpError(400, 'Carpeta no válida.', 'archivo');
  if (b.length > max) throw new HttpError(413, `El archivo pasa de ${Math.round(max / 1048576)} MB.`, 'archivo');
  const ext = tipoReal(b);
  if (!ext || !aceptar.includes(ext)) throw new HttpError(415, `Solo se aceptan ${aceptar.map((x) => NOMBRE[x]).join(', ')}.`, 'archivo');
  const mes = new Date().toISOString().slice(0, 7);
  const rel = `${sub}/${mes}/${randomUUID()}.${ext}`;
  const abs = absoluta(rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, sinMetadatos(b, ext), { flag: 'wx' }); // sin ubicación ni datos del teléfono (N3-02)
  return { ruta: rel, ext, mime: TIPOS[ext]! };
}

export async function leerArchivo(rel: string): Promise<Buffer> {
  try {
    return await readFile(absoluta(rel));
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(404, 'No se encontró el archivo.', 'no_encontrado');
  }
}

/** Respuesta para ver el archivo en el navegador: sin caché pública, sin adivinar el tipo y aislado. */
export function responderArchivo(b: Buffer, ext: string, nombre: string, descargar = false): Response {
  const n = nombre.replace(/[^\w.\- ()áéíóúñÁÉÍÓÚÑ]/g, '_').slice(0, 120) || `archivo.${ext}`;
  return new Response(new Uint8Array(b), { headers: {
    'Content-Type': TIPOS[ext] ?? 'application/octet-stream', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': `${descargar ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(n)}`,
    'Content-Security-Policy': "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
  } });
}
