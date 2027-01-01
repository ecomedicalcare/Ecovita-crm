/**
 * res-2 · La copia en OneDrive contra un OneDrive de mentira (tools/simulador-onedrive.mjs): huella, subida por trozos,
 * cortes, límites y archivos alterados en el camino; y el sobre de los archivos, que se abre con la herramienta. Datos
 * ficticios. El viaje completo (conectar, copiar, recuperar) está en e2e/flujos/78-onedrive.spec.ts.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as A from '../src/modulos/respaldos/nube/archivos';
import * as G from '../src/modulos/respaldos/nube/graph';
import * as H from '../src/modulos/respaldos/nube/huella';
import * as S from '../src/modulos/respaldos/sobre';
// @ts-expect-error herramienta en JavaScript, sin tipos
import { quickXor, simularOneDrive } from '../../../tools/simulador-onedrive.mjs';
// @ts-expect-error herramienta en JavaScript, sin tipos
import { devolver } from '../../../tools/respaldos/archivos.mjs';
// @ts-expect-error herramienta en JavaScript, sin tipos
import { leerClave } from '../../../tools/respaldos/sobre.mjs';

const dir = mkdtempSync(path.join(tmpdir(), 'res-2-'));
// La espera entre intentos es real (segundos): aquí no aporta nada
vi.mock('node:timers/promises', () => ({ setTimeout: () => Promise.resolve() }));
const cfg = { url: '' };
vi.mock('@/lib/env', () => ({ env: () => ({ GRAPH_BASE_URL: cfg.url }) }));
vi.mock('@/lib/archivos', () => ({ carpetaArchivos: () => path.join(dir, 'privada') }));
// Un disco que no deja leer: como root los permisos no frenan, así que el error se pone a mano
vi.mock('node:fs/promises', async (o) => {
  const fs = await o<typeof import('node:fs/promises')>();
  const traba = <T extends (...a: never[]) => unknown>(f: T) => ((...a: Parameters<T>) => (String(a[0]).includes('bloquead') ? Promise.reject(Object.assign(new Error('x'), { code: 'EPERM' })) : f(...a))) as T;
  return { ...fs, stat: traba(fs.stat as never), readdir: traba(fs.readdir as never) };
});
type Sim = Awaited<ReturnType<typeof simularOneDrive>>;
let sim: Sim;
beforeAll(async () => {
  sim = await simularOneDrive({ tenant: 't', cliente: 'c' });
  cfg.url = sim.url;
});
beforeEach(() => { sim.archivos.clear(); sim.pedidos.length = 0; sim.fallas.length = 0; sim.alterar = false; sim.sinHuella = false; });
afterAll(async () => { await sim.cerrar(); rmSync(dir, { recursive: true, force: true }); });

const permiso = async () => sim.acceso() as string;
let n = 0;
const archivo = (largo: number) => { const p = path.join(dir, `a${++n}`), b = randomBytes(largo); writeFileSync(p, b); return { p, b }; };
const MB = 1024 * 1024;
const esSubida = (m: string, r: string) => m === 'PUT' && r.startsWith('/subida/');

describe('res-2: la huella de OneDrive', () => {
  it('da los valores conocidos y es igual a la otra versión con cualquier largo', () => {
    const h = (b: Buffer) => new H.QuickXor().sumar(b).base64();
    expect(h(Buffer.alloc(0))).toBe('AAAAAAAAAAAAAAAAAAAAAAAAAAA=');
    expect(h(Buffer.from('Sg==', 'base64'))).toBe('SgAAAAAAAAAAAAAAAQAAAAAAAAA=');
    expect(h(Buffer.from('tbQ=', 'base64'))).toBe('taAFAAAAAAAAAAAAAgAAAAAAAAA=');
    for (const l of [3, 14, 15, 16, 159, 160, 161, 5000]) { const b = randomBytes(l); expect(h(b), String(l)).toBe(quickXor(b)); }
  });
  it('sumada por partes da lo mismo', () => {
    const b = randomBytes(1000);
    expect(new H.QuickXor().sumar(b.subarray(0, 333)).sumar(b.subarray(333)).base64()).toBe(quickXor(b));
  });
});

describe('res-2: subir', () => {
  it('lo chico va de una vez y lo grande por trozos, y llega igual', async () => {
    const chico = archivo(1000), grande = archivo(21 * MB);
    await G.subir(permiso, chico.p, 'base/chico.eco');
    await G.subir(permiso, grande.p, 'base/grande.eco');
    expect(sim.archivos.get('base/chico.eco').datos.equals(chico.b)).toBe(true);
    expect(sim.archivos.get('base/grande.eco').datos.equals(grande.b)).toBe(true);
    expect(sim.pedidos.filter((x: string) => x.startsWith('PUT /subida/'))).toHaveLength(3);
  }, 60_000);

  it('un corte a la mitad sigue donde iba y un «espera» se respeta', async () => {
    const g = archivo(12 * MB);
    sim.fallas.push({ si: (m: string, r: string) => r.endsWith('createUploadSession'), estado: 429, cabeceras: { 'Retry-After': '1' } });
    sim.fallas.push({ si: esSubida, estado: 503 });
    await G.subir(permiso, g.p, 'base/x.eco');
    expect(sim.archivos.get('base/x.eco').datos.equals(g.b)).toBe(true);
  }, 60_000);

  it('si OneDrive olvida la subida, empieza otra', async () => {
    const g = archivo(5 * MB);
    sim.fallas.push({ si: esSubida, estado: 404 });
    await G.subir(permiso, g.p, 'base/x.eco');
    expect(sim.pedidos.filter((x: string) => x.endsWith('createUploadSession'))).toHaveLength(2);
  }, 60_000);

  it('si lo que llegó no es igual, lo borra y falla', async () => {
    sim.alterar = true;
    await expect(G.subir(permiso, archivo(500).p, 'base/x.eco')).rejects.toMatchObject({ codigo: 'distinto' });
    expect(sim.archivos.size).toBe(0);
  });

  it('si OneDrive no dice la huella, baja lo subido y lo compara', async () => {
    sim.sinHuella = true;
    const a = archivo(9000);
    await G.subir(permiso, a.p, 'base/x.eco');
    expect(sim.pedidos.some((x: string) => /^GET \/me\/drive\/items\/.+\/content$/.test(x))).toBe(true);
    sim.alterar = true;
    await expect(G.subir(permiso, a.p, 'base/y.eco')).rejects.toMatchObject({ codigo: 'distinto' });
  });

  it('si Microsoft pide esperar mucho, no insiste', async () => {
    sim.fallas.push({ si: (m: string) => m === 'PUT', estado: 429, cabeceras: { 'Retry-After': '600' } });
    await expect(G.subir(permiso, archivo(10).p, 'base/x.eco')).rejects.toMatchObject({ codigo: 'espera' });
    expect(sim.pedidos).toHaveLength(1);
  });

  it('renueva el permiso vencido una sola vez y dice cuándo no queda espacio', async () => {
    let pedidos = 0;
    const vencido = async (nuevo?: boolean) => { if (nuevo) pedidos++; return pedidos ? (sim.acceso() as string) : 'vencido'; };
    await G.subir(vencido, archivo(10).p, 'base/x.eco');
    expect(pedidos).toBe(1);
    sim.fallas.push({ si: (m: string) => m === 'PUT', estado: 507, codigo: 'quotaLimitReached' });
    await expect(G.subir(permiso, archivo(10).p, 'base/y.eco')).rejects.toMatchObject({ codigo: 'lleno' });
  });

  it('lista todas las páginas; una carpeta que no existe está vacía', async () => {
    for (const k of 'abcde') await G.subir(permiso, archivo(5).p, `base/${k}.eco`);
    expect((await G.listar(permiso, 'base')).map((x) => x.name)).toEqual(['a.eco', 'b.eco', 'c.eco', 'd.eco', 'e.eco']);
    expect(await G.listar(permiso, 'otra')).toEqual([]);
  });
});

describe('res-2: los archivos', () => {
  const privada = path.join(dir, 'privada');
  const poner = (r: string, b: Buffer) => { mkdirSync(path.dirname(path.join(privada, r)), { recursive: true }); writeFileSync(path.join(privada, r), b); };

  it('recorre todo menos los respaldos, el audio de Eco y lo temporal', async () => {
    for (const r of ['pacs/1/2027-01/a.png', 'firmas/b.png', 'vacio.pdf']) poner(r, r === 'vacio.pdf' ? Buffer.alloc(0) : randomBytes(2000));
    for (const r of ['respaldos/x.eco', 'eco-voz/x.mp3', 'gastos/tmp/3/x', 'firmas/c.tmp']) poner(r, Buffer.from('no'));
    for (const r of ['bloqueada/a.png', 'firmas/bloqueado.png']) poner(r, Buffer.from('no se deja leer'));
    const vistos = [], malos: string[] = [];
    for await (const a of A.recorrer((r) => malos.push(r))) vistos.push(a.ruta);
    expect(vistos.sort()).toEqual(['firmas/b.png', 'pacs/1/2027-01/a.png', 'vacio.pdf']);
    expect(malos.sort()).toEqual(['bloqueada', 'firmas/bloqueado.png']); // no poder leerlo no es haberlo borrado
    for (const r of ['bloqueada', 'firmas/bloqueado.png']) rmSync(path.join(privada, r), { recursive: true });
  });

  it('el nombre en OneDrive no dice nada, y la herramienta los devuelve a su sitio sin pisar los que están', async () => {
    const k = S.parejaNueva(), bajada = path.join(dir, 'bajada'), destino = path.join(dir, 'devuelta');
    for await (const a of A.recorrer(() => undefined)) {
      const nombre = A.nombreEnNube(a.ruta), f = path.join(bajada, nombre);
      expect(nombre).toMatch(/^archivos\/[0-9a-f]{2}\/[0-9a-f]{40}\.eco$/);
      mkdirSync(path.dirname(f), { recursive: true });
      await A.ensobrar(a, k.publica, f);
      expect(readFileSync(f).includes('firmas')).toBe(false);
    }
    const avisos: string[] = [], opciones = { origen: bajada, destino, privada: leerClave(k.recuperacion), avisar: (t: string) => avisos.push(t) };
    expect(await devolver(opciones)).toEqual({ devueltos: 3, estaban: 0, fallidos: 0 });
    for (const r of ['pacs/1/2027-01/a.png', 'firmas/b.png', 'vacio.pdf']) {
      expect(readFileSync(path.join(destino, r)).equals(readFileSync(path.join(privada, r))), r).toBe(true);
      expect(Math.floor(statSync(path.join(destino, r)).mtimeMs)).toBe(Math.floor(statSync(path.join(privada, r)).mtimeMs));
    }
    expect(await devolver(opciones)).toMatchObject({ devueltos: 0, estaban: 3 });
    expect(avisos).toEqual([]);

    // Uno alterado no se escribe; una ruta que se sale de la carpeta, tampoco
    rmSync(destino, { recursive: true });
    const uno = path.join(bajada, A.nombreEnNube('firmas/b.png')), b = readFileSync(uno);
    b[b.length - 20]! ^= 1;
    writeFileSync(uno, b);
    const visto = { ruta: '../privada/firmas/b.png', bytes: 2000, modificado: Math.floor(statSync(path.join(privada, 'firmas/b.png')).mtimeMs) };
    await A.ensobrar(visto, k.publica, path.join(bajada, 'fuera.eco'));
    expect(await devolver(opciones)).toMatchObject({ devueltos: 2, fallidos: 2 });
    expect(existsSync(path.join(destino, 'firmas'))).toBe(false);
    expect(readdirSync(destino).filter((x) => x.endsWith('.tmp'))).toEqual([]);
  });

  it('un archivo que cambió después de verlo no se sube', async () => {
    const k = S.parejaNueva();
    await expect(A.ensobrar({ ruta: 'firmas/b.png', bytes: 2500, modificado: 1 }, k.publica, path.join(dir, 'c1'))).rejects.toBeInstanceOf(A.Cambio);
  });

  it('distingue un borrado normal de una pérdida', () => {
    expect(A.esPerdida(5, 10)).toBe(false);
    expect(A.esPerdida(30, 1000)).toBe(false);
    expect(A.esPerdida(300, 1000)).toBe(true);
    expect(A.esPerdida(3, 3)).toBe(true); // no quedó ninguno
    expect(A.esPerdida(0, 0)).toBe(false);
  });
});
