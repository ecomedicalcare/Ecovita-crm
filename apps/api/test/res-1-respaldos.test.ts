/**
 * res-1 · El respaldo se cifra con la clave pública y solo lo abre la clave de recuperación (tools/respaldos/sobre.mjs,
 * escrito aparte). Un byte cambiado, un archivo cortado u otra clave: no abre. Datos ficticios. El viaje completo con la
 * base (crear, descargar, restaurar y comparar) está en e2e/flujos/46-respaldos.spec.ts.
 */
import { createWriteStream, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import { afterAll, describe, expect, it } from 'vitest';
import { cifrador, huellaDe, parejaNueva } from '../src/modulos/respaldos/sobre';
// @ts-expect-error herramienta en JavaScript, sin tipos
import { leerClave, recorrer } from '../../../tools/respaldos/sobre.mjs';

const dir = mkdtempSync(path.join(tmpdir(), 'res-1-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const LINEAS = ['{"ecognia":1,"migraciones":[]}', '{"tabla":"x.y","columnas":[["a","text"]]}', '["Ñandú ficticio\\n\\"1\\" \u2028\u2029"]', '[null]', '{"fin":true,"tablas":1,"filas":2,"porTabla":{"x.y":2}}'];
let n = 0;
async function guardar(publica: string, lineas = LINEAS) {
  const ruta = path.join(dir, `${++n}.eco`);
  await pipeline(Readable.from(lineas.map((l) => `${l}\n`)), createGzip(), cifrador(publica), createWriteStream(ruta));
  return ruta;
}
const leer = async (ruta: string, recuperacion: string) => {
  const filas: string[] = [];
  const fin = await recorrer(ruta, leerClave(recuperacion), async (v: unknown, l: string) => { if (!v) filas.push(l); });
  return { filas, fin };
};

describe('res-1: el sobre del respaldo', () => {
  it('la clave de recuperación abre lo cifrado y sale igual', async () => {
    const k = parejaNueva();
    expect(k.recuperacion).toMatch(/^([A-Z2-7]{5}-){10}[A-Z2-7]{5}$/);
    expect(k.huella).toBe(huellaDe(k.publica));
    const r = await leer(await guardar(k.publica), k.recuperacion.toLowerCase().replaceAll('-', ' '));
    expect(r.filas).toEqual([LINEAS[2], LINEAS[3]]);
    expect(r.fin.filas).toBe(2);
  });

  it('el archivo no deja ver nada del contenido', async () => {
    const b = readFileSync(await guardar(parejaNueva().publica)).toString('latin1');
    expect(b).not.toContain('ficticio');
    expect(b.startsWith('ECORESP1')).toBe(true);
  });

  it('con otra clave no abre y dice cuál hace falta', async () => {
    const buena = parejaNueva();
    await expect(leer(await guardar(buena.publica), parejaNueva().recuperacion)).rejects.toThrow(buena.huella);
  });

  it('una letra mal copiada se detecta antes de abrir', () => {
    const { recuperacion } = parejaNueva();
    const mala = (recuperacion[0] === 'A' ? 'B' : 'A') + recuperacion.slice(1);
    expect(() => leerClave(mala)).toThrow('letra equivocada');
    expect(() => leerClave(recuperacion.slice(0, -1))).toThrow('11 grupos');
  });

  it('un byte cambiado en cualquier parte, o un archivo cortado, no abre', async () => {
    const k = parejaNueva(), ruta = await guardar(k.publica), bien = readFileSync(ruta);
    for (const i of [10, 75, 100, bien.length - 1]) {
      const mal = Buffer.from(bien);
      mal[i]! ^= 1;
      writeFileSync(ruta, mal);
      await expect(leer(ruta, k.recuperacion)).rejects.toThrow();
    }
    writeFileSync(ruta, bien.subarray(0, bien.length - 20));
    await expect(leer(ruta, k.recuperacion)).rejects.toThrow();
  });

  it('si faltan filas, no dice que abre bien', async () => {
    const k = parejaNueva();
    await expect(leer(await guardar(k.publica, LINEAS.filter((l) => l !== '[null]')), k.recuperacion)).rejects.toThrow('no cuadra');
  });

  it('si al contenido le falta la línea final, avisa que está cortado', async () => {
    const k = parejaNueva();
    await expect(leer(await guardar(k.publica, LINEAS.slice(0, -1)), k.recuperacion)).rejects.toThrow('cortado');
  });
});
