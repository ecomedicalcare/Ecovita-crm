import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import { carpetaArchivos } from '@/lib/archivos';
import { cifrador } from '../sobre';

/** Qué archivos de la carpeta privada se copian a OneDrive (res-2) y cómo se meten en el sobre cifrado. */
export interface Archivo { ruta: string; bytes: number; modificado: number }

/** Lo que no hace falta copiar: los respaldos van por su lado, el audio de Eco se vuelve a generar y lo temporal se borra solo. */
const FUERA = new Set(['respaldos', 'eco-voz', 'gastos/tmp']);

const noEsta = (e: unknown) => (e as { code?: string }).code === 'ENOENT';

/**
 * Todos los archivos, con «/» en la ruta aunque el servidor sea Windows. Los enlaces simbólicos no se siguen. Lo que no se
 * puede leer va a `malo` (un archivo o una carpeta entera): no es lo mismo que haberlo borrado.
 */
export async function* recorrer(malo: (ruta: string) => void, sub = ''): AsyncGenerator<Archivo> {
  const base = carpetaArchivos();
  let dir;
  try {
    dir = await readdir(path.join(base, sub), { withFileTypes: true });
  } catch (e) {
    if (!sub) throw e; // sin la carpeta principal no hay nada que comparar
    if (!noEsta(e)) malo(sub);
    return;
  }
  for (const d of dir) {
    const ruta = sub ? `${sub}/${d.name}` : d.name;
    if (d.isDirectory()) {
      if (!FUERA.has(ruta)) yield* recorrer(malo, ruta);
    } else if (d.isFile() && !d.name.endsWith('.tmp')) {
      try {
        const s = await stat(path.join(base, ruta));
        yield { ruta, bytes: s.size, modificado: Math.floor(s.mtimeMs) };
      } catch (e) {
        if (!noEsta(e)) malo(ruta); // ENOENT: se borró mientras se recorría
      }
    }
  }
}

/** Nombre en OneDrive: no deja ver de qué carpeta ni de quién es. La ruta verdadera va dentro del sobre. */
export const nombreEnNube = (ruta: string) => {
  const h = createHash('sha256').update(ruta).digest('hex');
  return `archivos/${h.slice(0, 2)}/${h.slice(0, 40)}.eco`;
};

/** El archivo cambió entre que se vio y que se leyó: no se sube a medias, queda para la próxima vuelta. */
export class Cambio extends Error {}

/** Mismo sobre que el respaldo de la base; dentro, una línea con la ruta y luego el archivo tal cual. */
export async function ensobrar(a: Archivo, publica: string, destino: string) {
  const origen = path.join(carpetaArchivos(), a.ruta);
  let leidos = 0;
  async function* dentro() {
    yield Buffer.from(`${JSON.stringify({ archivo: 1, ruta: a.ruta, bytes: a.bytes, modificado: a.modificado })}\n`);
    for await (const b of createReadStream(origen)) {
      leidos += (b as Buffer).length;
      yield b as Buffer;
    }
  }
  await pipeline(Readable.from(dentro()), createGzip({ level: 1 }), cifrador(publica), createWriteStream(destino, { flags: 'wx', mode: 0o600 }));
  const s = await stat(origen);
  if (leidos !== a.bytes || s.size !== a.bytes || Math.floor(s.mtimeMs) !== a.modificado) throw new Cambio(a.ruta);
}

/** ¿Faltan demasiados a la vez? No parece un borrado normal (carpeta mal puesta, disco dañado): se para y se pregunta. */
export const esPerdida = (faltan: number, habia: number) => (faltan > 20 && faltan > habia * 0.2) || (faltan > 0 && faltan === habia);
