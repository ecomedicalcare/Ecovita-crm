import path from 'node:path';
import { rm } from 'node:fs/promises';
import { carpetaArchivos } from '@/lib/archivos';
import { sel, uno, type Cliente } from '@/lib/pg';

/** Piezas de los dos borrados definitivos (borrar.ts y borrar-prueba.ts): quién apunta a quién y los archivos del disco. */
/** Columnas con rutas de archivos privados que se borran del disco después (fotos, imágenes, adjuntos, PDF). */
const COL_ARCHIVO = /^(foto|logo|ruta|ruta_relativa|video_ruta|archivo_path|imagen_path|imagen_receta|pdf_path|pdf_ruta|apostilla_ruta|archivo|ruta_archivo|ruta_miniatura|miniatura)$/;

export interface Llave { hijo: string; col: string; padre: string }

export async function llaves(c: Cliente): Promise<Llave[]> {
  return sel<Llave>(`SELECT k.conrelid::regclass::text AS hijo, a.attname AS col, k.confrelid::regclass::text AS padre
    FROM pg_constraint k JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = k.conkey[1]
    JOIN pg_attribute r ON r.attrelid = k.confrelid AND r.attnum = k.confkey[1]
    WHERE k.contype = 'f' AND array_length(k.conkey, 1) = 1 AND r.attname = 'id'`, {}, c);
}

export const tieneId = (c: Cliente, t: string) => uno<{ x: number }>(`SELECT 1 AS x FROM pg_attribute WHERE attrelid = :t::regclass AND attname = 'id' AND NOT attisdropped`, { t }, c);
export const colsArchivo = (c: Cliente, t: string) => sel<{ c: string }>(`SELECT attname AS c FROM pg_attribute WHERE attrelid = :t::regclass AND attnum > 0 AND NOT attisdropped
  AND atttypid = 'text'::regtype`, { t }, c).then((r) => r.map((x) => x.c).filter((x) => COL_ARCHIVO.test(x)));

export async function borrarDelDisco(rutas: Set<string>) {
  const base = carpetaArchivos();
  for (const r of rutas) {
    const abs = path.resolve(base, r.replace(/^\/+/, ''));
    if (abs.startsWith(base + path.sep)) await rm(abs, { force: true }).catch((e: NodeJS.ErrnoException) => console.error('[papelera] un archivo no se pudo quitar del disco:', e.code));
  }
}
