import { createDecipheriv } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { open } from 'node:fs/promises';
import { StringDecoder } from 'node:string_decoder';
import { PassThrough, Writable, type Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';
import type { PoolClient } from 'pg';
import { sel } from '@/lib/pg';
import type { Totales } from './exportar';
import { LARGO_CABECERA, LARGO_SELLO, type Llave } from './sobre';

/**
 * Prueba de restauración (res-3): abre del disco un respaldo recién hecho y mete cada tabla en una tabla de prueba con la
 * misma estructura, comparando fila por fila lo que entró con lo que dice el archivo. El servidor no tiene la clave de
 * recuperación, así que se abre con la llave de ese archivo, que solo vive en memoria mientras se hace el respaldo.
 * Los datos reales no se tocan: cada tabla de prueba nace y se deshace dentro de su transacción (siempre ROLLBACK), y
 * nadie más llega a verla. Armar la base entera desde cero se prueba en cada PR (e2e/flujos/47-respaldos.spec.ts).
 */
const PRUEBA = 'sistema.prueba_restauracion';
const LOTE = 500, LOTE_LETRAS = 4 * 1024 * 1024;
const id = (s: string) => `"${s.replace(/"/g, '""')}"`;
const completo = (t: string) => t.split('.').map(id).join('.');
/** Lo que está mal en el respaldo mismo; su texto se puede enseñar tal cual (sin datos de pacientes). */
export class ErrorPrueba extends Error {}

async function descifrador(ruta: string, l: Llave): Promise<[NodeJS.ReadableStream, Transform]> {
  const a = await open(ruta, 'r');
  const cab = Buffer.alloc(LARGO_CABECERA), sello = Buffer.alloc(LARGO_SELLO);
  let largo: number;
  try {
    largo = (await a.stat()).size;
    if (largo < LARGO_CABECERA + LARGO_SELLO) throw new ErrorPrueba('El archivo está incompleto.');
    await a.read(cab, 0, LARGO_CABECERA, 0);
    await a.read(sello, 0, LARGO_SELLO, largo - LARGO_SELLO);
  } finally {
    await a.close();
  }
  if (!cab.equals(l.cabecera)) throw new ErrorPrueba('El archivo del disco no es el que se escribió.');
  const d = createDecipheriv('aes-256-gcm', l.clave, l.iv, { authTagLength: LARGO_SELLO });
  d.setAAD(cab);
  d.setAuthTag(sello);
  return [createReadStream(ruta, { start: LARGO_CABECERA, end: largo - LARGO_SELLO - 1 }), d];
}

/** Líneas separadas solo por «\n»: readline también corta en U+2028, que sí sale en notas pegadas. */
async function* lineas(flujo: AsyncIterable<Buffer>): AsyncGenerator<string> {
  const texto = new StringDecoder('utf8');
  let resto: string[] = [];
  for await (const b of flujo) {
    const partes = texto.write(b).split('\n');
    resto.push(partes[0]!);
    if (partes.length === 1) continue;
    yield resto.join('');
    yield* partes.slice(1, -1);
    resto = [partes.at(-1)!];
  }
  const fin = resto.join('') + texto.end();
  if (fin) yield fin;
}

interface Abierta { nombre: string; insertar: string; filas: number }
type Marca = { tabla?: string; columnas?: [string, string][]; fin?: true; porTabla?: Record<string, number> };

async function empezar(c: PoolClient, nombre: string, columnas: [string, string][]): Promise<Abierta> {
  await c.query('BEGIN');
  await c.query("SET LOCAL statement_timeout = '90s'; SET LOCAL lock_timeout = '30s'; SET LOCAL TIME ZONE 'UTC'; SET LOCAL DateStyle = 'ISO, YMD'; SET LOCAL IntervalStyle = 'postgres'");
  await c.query(`CREATE UNLOGGED TABLE ${PRUEBA} (LIKE ${completo(nombre)} INCLUDING ALL)`);
  // Las reglas NOT VALID toleran filas viejas que no las cumplen; la copia las trae exigiéndolas a todas
  const viejas = await sel<{ n: string }>("SELECT conname::text AS n FROM pg_constraint WHERE conrelid = to_regclass(:t) AND contype = 'c' AND NOT convalidated", { t: completo(nombre) }, c);
  for (const v of viejas) await c.query(`ALTER TABLE ${PRUEBA} DROP CONSTRAINT ${id(v.n)}`);
  const cols = columnas.map(([x]) => id(x));
  return { nombre, filas: 0, insertar: `INSERT INTO ${PRUEBA} (${cols.join(', ')}) OVERRIDING SYSTEM VALUE
    SELECT ${columnas.map(([, tipo], i) => `(f->>${i})::${tipo}`).join(', ')} FROM json_array_elements($1::json) WITH ORDINALITY AS x(f, n) ORDER BY n
    RETURNING to_json(ARRAY[${cols.map((x) => `${x}::text`).join(', ')}])::text AS f` };
}

/** Lanza si algo no cuadra. `c` es una conexión propia, que se cierra si esto lanza (no vuelve al pool); `esperado` es lo que contó la exportación. */
export async function probar(c: PoolClient, ruta: string, llave: Llave, esperado: Totales, latido: () => void): Promise<void> {
  // Primero el sello del archivo entero: nada de lo que trae se usa antes de saber que es auténtico
  const [todo, sellar] = await descifrador(ruta, llave);
  await pipeline(todo, sellar, new Writable({ write(_b, _e, ok) { latido(); ok(); } })).catch((e: NodeJS.ErrnoException) => {
    throw e.code && !e.code.startsWith('ERR_') ? e : new ErrorPrueba('El archivo está dañado: no se puede abrir.');
  });

  const [cuerpo, d] = await descifrador(ruta, llave), paso = new PassThrough();
  const abriendo = pipeline(cuerpo, d, createGunzip(), paso);
  abriendo.catch(() => undefined); // el error ya llega por `paso`
  let t: Abierta | null = null, lote: string[] = [], letras = 0, fin: Marca | null = null;
  const cuenta: Record<string, number> = {};
  const vaciar = async () => {
    if (!t || !lote.length) return;
    const { rows } = await c.query<{ f: string }>(t.insertar, [`[${lote.join(',')}]`]);
    if (rows.length !== lote.length || rows.some((r, i) => r.f !== lote[i])) throw new ErrorPrueba(`La tabla ${t.nombre} no quedó igual a la del respaldo.`);
    t.filas += lote.length;
    lote = []; letras = 0;
    latido();
  };
  const cerrar = async () => {
    if (!t) return;
    await vaciar();
    cuenta[t.nombre] = t.filas;
    t = null;
    await c.query('ROLLBACK');
  };
  try {
    for await (const l of lineas(paso)) {
      if (!l) continue;
      if (l.startsWith('[')) {
        lote.push(l); letras += l.length;
        if (lote.length >= LOTE || letras >= LOTE_LETRAS) await vaciar();
        continue;
      }
      await cerrar();
      const v = JSON.parse(l) as Marca;
      if (v.tabla) t = await empezar(c, v.tabla, v.columnas ?? []);
      if (v.fin) fin = v;
    }
    await abriendo;
    const filas = Object.values(cuenta).reduce((a, b) => a + b, 0), tablas = Object.keys(cuenta).length;
    if (!fin) throw new ErrorPrueba('El respaldo está cortado: le falta el final.');
    const mal = Object.entries(fin.porTabla ?? {}).find(([n, x]) => cuenta[n] !== x);
    if (mal) throw new ErrorPrueba(`La tabla ${mal[0]} debe traer ${mal[1]} filas y trae ${cuenta[mal[0]] ?? 0}.`);
    if (tablas !== esperado.tablas || filas !== esperado.filas) throw new ErrorPrueba('El respaldo no trae todas las tablas o las filas.');
  } finally {
    paso.destroy();
    await c.query('ROLLBACK').catch(() => undefined);
  }
}
