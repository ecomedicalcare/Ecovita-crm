import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { opendir, stat } from 'node:fs/promises';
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

/** Todos los archivos, con «/» en la ruta aunque el servidor sea Windows. Los enlaces simbólicos no se siguen. */
export async function* recorrer(sub = ''): AsyncGenerator<Archivo> {
  const base = carpetaArchivos();
  for await (const d of await opendir(path.join(base, sub))) {
    const ruta = sub ? `${sub}/${d.name}` : d.name;
    if (d.isDirectory()) {
      if (!FUERA.has(ruta)) yield* recorrer(ruta);
    } else if (d.isFile() && !d.name.endsWith('.tmp')) {
      const s = await stat(path.join(base, ruta)).catch(() => null); // se pudo borrar mientras se recorría
      if (s) yield { ruta, bytes: s.size, modificado: Math.floor(s.mtimeMs) };
    }
  }
}

/** Nombre en OneDrive: no deja ver de qué carpeta ni de quién es. La ruta verdadera va dentro del sobre. */
export const nombreEnNube = (ruta: string) => {
  const h = createHash('sha256').update(ruta).digest('hex');
  return `archivos/${h.slice(0, 2)}/${h.slice(0, 40)}.eco`;
};

/** Mismo sobre que el respaldo de la base; dentro, una línea con la ruta y luego el archivo tal cual. */
export async function ensobrar(a: Archivo, publica: string, destino: string) {
  async function* dentro() {
    yield Buffer.from(`${JSON.stringify({ archivo: 1, ruta: a.ruta, bytes: a.bytes, modificado: a.modificado })}\n`);
    if (a.bytes) yield* createReadStream(path.join(carpetaArchivos(), a.ruta), { end: a.bytes - 1 });
  }
  await pipeline(Readable.from(dentro()), createGzip({ level: 1 }), cifrador(publica), createWriteStream(destino, { flags: 'wx', mode: 0o600 }));
}

/** ¿Faltan demasiados a la vez? No parece un borrado normal (carpeta mal puesta, disco dañado): se avisa por correo. */
export const esPerdida = (faltan: number, habia: number) => faltan > 20 && faltan > habia * 0.2;
