import { randomUUID } from 'node:crypto';
import { mkdir, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { carpetaArchivos, leerArchivo, responderArchivo, tipoReal } from '@/lib/archivos';
import { uno } from '@/lib/pg';
import { err } from '../tesoreria/comun';

/**
 * Foto o PDF del comprobante, en la carpeta PRIVADA (docs/seguridad.md: nunca una URL pública). Mientras se confirma vive
 * en gastos/tmp/<usuario>/<token>.<ext> (el navegador solo conoce el token, nunca rutas, y solo su dueño puede usarlo);
 * al guardar pasa a gastos/AAAA/MM/gasto-<id>-….<ext>. Las fotos llegan ya reducidas a JPG desde el teléfono y aquí se les
 * quita además todo bloque EXIF/XMP (ubicación GPS) por si acaso. Lo temporal de más de un día se borra solo.
 */
const MAX_IMG = 8 * 1024 * 1024, MAX_PDF = 5 * 1024 * 1024;
const dirTmp = (uid: number) => path.join(carpetaArchivos(), 'gastos', 'tmp', String(uid));
const TOKEN = /^[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/;

/** Quita los segmentos APP1 (EXIF/XMP), APP13 (IPTC) y comentarios de un JPEG. */
export function sinExif(b: Buffer): Buffer {
  if (b[0] !== 0xff || b[1] !== 0xd8) return b;
  const partes: Buffer[] = [b.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= b.length && b[i] === 0xff) {
    const m = b[i + 1]!;
    if (m === 0xda) break; // empieza la imagen: lo demás se copia tal cual
    const largo = b.readUInt16BE(i + 2);
    if (m !== 0xe1 && m !== 0xed && m !== 0xfe) partes.push(b.subarray(i, i + 2 + largo));
    i += 2 + largo;
  }
  partes.push(b.subarray(i));
  return Buffer.concat(partes);
}

async function limpiarViejos(dir: string) {
  const ya = Date.now() - 86400_000;
  for (const f of await readdir(dir).catch(() => [] as string[])) {
    const p = path.join(dir, f);
    if (((await stat(p).catch(() => null))?.mtimeMs ?? Infinity) < ya) await unlink(p).catch(() => undefined);
  }
}

export async function guardarTemporal(uid: number, b: Buffer): Promise<{ token: string; ext: string; mime: string; datos: Buffer }> {
  const ext = tipoReal(b);
  if (!ext || !['jpg', 'png', 'webp', 'pdf'].includes(ext)) throw err('Solo se aceptan fotos (JPG, PNG, WEBP) o PDF.', 415, 'archivo');
  if (b.length > (ext === 'pdf' ? MAX_PDF : MAX_IMG)) throw err(ext === 'pdf' ? 'El PDF pesa más de 5 MB.' : 'La foto pesa más de 8 MB.', 413, 'archivo');
  const datos = ext === 'jpg' ? sinExif(b) : b, dir = dirTmp(uid), token = `${randomUUID()}.${ext}`;
  await mkdir(dir, { recursive: true });
  await limpiarViejos(dir);
  await writeFile(path.join(dir, token), datos, { flag: 'wx' });
  return { token, ext, mime: ext === 'pdf' ? 'application/pdf' : ext === 'jpg' ? 'image/jpeg' : `image/${ext}`, datos };
}

export async function descartarTemporal(uid: number, token: string) {
  if (TOKEN.test(token)) await unlink(path.join(dirTmp(uid), token)).catch(() => undefined);
}

/** Lleva la foto temporal a su carpeta definitiva y devuelve la ruta relativa (la que va a gastos.comprobante). */
export async function moverDefinitivo(uid: number, token: string, gastoId: number, fecha: string): Promise<string> {
  if (!TOKEN.test(token)) throw err('La foto no es válida. Tómala de nuevo.');
  const origen = path.join(dirTmp(uid), token);
  if (!(await stat(origen).catch(() => null))) throw err('La foto ya no está disponible (pasó mucho tiempo). Tómala de nuevo.', 410, 'foto');
  const rel = `gastos/${fecha.slice(0, 4)}/${fecha.slice(5, 7)}/gasto-${gastoId}-${randomUUID().slice(0, 8)}.${token.split('.').pop()}`;
  await mkdir(path.dirname(path.join(carpetaArchivos(), rel)), { recursive: true });
  await rename(origen, path.join(carpetaArchivos(), rel));
  return rel;
}

/** Vuelve a dejarla como temporal si el guardado falló después de moverla (para poder reintentar). */
export async function devolverTemporal(uid: number, token: string, rel: string) {
  await rename(path.join(carpetaArchivos(), rel), path.join(dirTmp(uid), token)).catch(() => undefined);
}

/** Ver el comprobante de un gasto (con sesión y permiso; nunca público). Los del CRM se copian al hacer el corte. */
export async function verComprobante(id: number): Promise<Response> {
  const g = await uno<{ ruta: string | null; numero: string | null }>(`SELECT coalesce(nullif(comprobante, ''), comprobante_path) AS ruta, numero FROM contabilidad.gastos WHERE id = :id`, { id });
  const r = g?.ruta ?? '';
  if (!/^gastos\/\d{4}\/\d{2}\/[\w.-]+\.(jpg|png|webp|pdf)$/.test(r)) throw err(r ? 'Ese comprobante se subió en el CRM anterior: estará aquí cuando se copien sus archivos.' : 'Este gasto no tiene comprobante.', 404, 'no_encontrado');
  const b = await leerArchivo(r);
  return responderArchivo(b, r.split('.').pop()!, `comprobante-${g?.numero || id}.${r.split('.').pop()}`);
}
