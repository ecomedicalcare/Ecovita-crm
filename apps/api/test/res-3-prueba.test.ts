/**
 * res-3 · Prueba de restauración: abre el archivo del disco con la llave de ese archivo y compara fila por fila. Aquí la
 * base es de mentira (devuelve lo que recibe); contra PostgreSQL de verdad va en e2e/flujos/47-respaldos.spec.ts.
 */
import { createWriteStream, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import { tocaPrueba } from '@ecovita/shared';
import type { PoolClient } from 'pg';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { probar } from '../src/modulos/respaldos/probar';
import { cifrador, parejaNueva, type Llave } from '../src/modulos/respaldos/sobre';

vi.mock('@/lib/pg', () => ({ sel: () => Promise.resolve([]) }));
const dir = mkdtempSync(path.join(tmpdir(), 'res-3-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const filas = (n: number) => Array.from({ length: n }, (_, i) => JSON.stringify([String(i), i % 7 ? `Ñandú ficticio\u2028${i}` : null]));
const lineasBien = (n: number) => [
  JSON.stringify({ ecognia: 1, migraciones: [] }),
  JSON.stringify({ tabla: 'sistema.a', columnas: [['id', 'bigint'], ['x', 'text']] }), ...filas(n),
  JSON.stringify({ tabla: 'sistema.vacia', columnas: [['id', 'bigint']] }),
  JSON.stringify({ secuencias: [] }),
  JSON.stringify({ fin: true, tablas: 2, filas: n, porTabla: { 'sistema.a': n, 'sistema.vacia': 0 } }),
];
let k = 0;
async function respaldo(lineas: string[]) {
  const ruta = path.join(dir, `r${++k}.eco`);
  let llave!: Llave;
  await pipeline(Readable.from(lineas.map((l) => `${l}\n`)), createGzip(), cifrador(parejaNueva().publica, (l) => { llave = l; }), createWriteStream(ruta));
  return { ruta, llave };
}
function base(cambiar = (f: string) => f) {
  const pedidos: string[] = [];
  const c = { query: async (sql: string, v?: unknown[]) => {
    pedidos.push(sql);
    return { rows: sql.startsWith('INSERT') ? (JSON.parse(v![0] as string) as unknown[]).map((f) => ({ f: cambiar(JSON.stringify(f)) })) : [] };
  } } as unknown as PoolClient;
  return { c, pedidos };
}
const nada = () => undefined;

describe('res-3: prueba de restauración', () => {
  it('pasa cuando todo entra igual, y siempre deshace: nunca confirma nada en la base', async () => {
    const { ruta, llave } = await respaldo(lineasBien(1203)), { c, pedidos } = base();
    await probar(c, ruta, llave, { tablas: 2, filas: 1203 }, nada);
    expect(pedidos.filter((p) => p.startsWith('INSERT'))).toHaveLength(3);
    expect(pedidos.filter((p) => p.startsWith('CREATE'))).toHaveLength(2);
    expect(pedidos.filter((p) => p === 'BEGIN')).toHaveLength(2);
    expect(pedidos.join()).not.toMatch(/COMMIT/);
    // Nada se escribe en una tabla real
    for (const p of pedidos.filter((x) => /^(INSERT|CREATE|ALTER)/.test(x))) expect(p).toMatch(/^(INSERT INTO|CREATE UNLOGGED TABLE|ALTER TABLE) sistema\.prueba_restauracion /);
  });
  it('un archivo con un solo bit cambiado no pasa, y no se toca la base', async () => {
    const { ruta, llave } = await respaldo(lineasBien(50)), b = readFileSync(ruta);
    b[200]! ^= 1;
    writeFileSync(ruta, b);
    const { c, pedidos } = base();
    await expect(probar(c, ruta, llave, { tablas: 2, filas: 50 }, nada)).rejects.toThrow('dañado');
    expect(pedidos).toEqual([]);
  });
  it('avisa si una fila entra distinta, si falta el final o si faltan filas', async () => {
    const r = await respaldo(lineasBien(50)), esperado = { tablas: 2, filas: 50 };
    await expect(probar(base((f) => f.replace('"49"', '"48"')).c, r.ruta, r.llave, esperado, nada)).rejects.toThrow('sistema.a no quedó igual');
    await expect(probar(base().c, r.ruta, r.llave, { tablas: 2, filas: 51 }, nada)).rejects.toThrow('no trae todas');
    const corto = await respaldo(lineasBien(50).slice(0, -1));
    await expect(probar(base().c, corto.ruta, corto.llave, esperado, nada)).rejects.toThrow('le falta el final');
    const menos = await respaldo(lineasBien(50).filter((_, i) => i !== 5));
    await expect(probar(base().c, menos.ruta, menos.llave, esperado, nada)).rejects.toThrow('debe traer 50 filas y trae 49');
  });
  it('toca una vez al mes, o enseguida si la última no salió bien', () => {
    const ahora = Date.parse('2027-02-01T06:00:00Z'), hace = (d: number) => new Date(ahora - d * 86_400_000);
    expect(tocaPrueba(null, ahora)).toBe(true);
    expect(tocaPrueba({ en: hace(29), bien: true }, ahora)).toBe(false);
    expect(tocaPrueba({ en: hace(30), bien: true }, ahora)).toBe(true);
    // La última falló ayer: se repite, aunque la anterior buena sea reciente
    expect(tocaPrueba({ en: hace(1), bien: false }, ahora)).toBe(true);
  });
});
