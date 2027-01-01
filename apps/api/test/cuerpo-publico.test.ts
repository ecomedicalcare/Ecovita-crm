import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { leerObjeto } from '../src/lib/cuerpo';

/** Lo que se puede mandar sin sesión se lee con tope (lib/cuerpo.ts), sin fiarse del tamaño que declara quien llama. */
const API = path.join(__dirname, '../src/app/api');
const rutas = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? rutas(path.join(dir, e.name)) : e.name === 'route.ts' ? [path.join(dir, e.name)] : []);

const conCuerpo = (texto: string, largo?: string) => {
  const trozos = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new TextEncoder().encode(texto)); c.close(); } });
  return new Request('http://localhost/x', { method: 'POST', body: trozos, headers: largo ? { 'content-length': largo } : {}, duplex: 'half' } as RequestInit);
};

describe('envíos sin sesión: con tope de tamaño', () => {
  it('ninguna ruta de acceso ni pública lee el JSON sin tope', () => {
    const sueltas = [...rutas(path.join(API, 'auth')), ...rutas(path.join(API, 'publico'))].filter((f) => /req\.json\(/.test(readFileSync(f, 'utf8')));
    expect(sueltas.map((f) => path.relative(API, f))).toEqual([]);
  });
  it('corta lo que pasa del tope aunque no diga su tamaño o mienta', async () => {
    const grande = JSON.stringify({ usuario: 'a'.repeat(30_000) });
    await expect(leerObjeto(conCuerpo(grande))).rejects.toMatchObject({ status: 413 });
    await expect(leerObjeto(conCuerpo(grande, '10'))).rejects.toMatchObject({ status: 413 });
  });
  it('lo normal pasa, y lo que no es un objeto queda vacío', async () => {
    expect(await leerObjeto(conCuerpo('{"usuario":"prueba"}'))).toEqual({ usuario: 'prueba' });
    for (const t of ['', 'null', '[1]', 'hola']) expect(await leerObjeto(conCuerpo(t))).toEqual({});
  });
});
