/** Plan de capacidad, fases cap-1 y cap-2 (docs/plan-capacidad.md): caché corta, tiempos por ruta y token corto. */
import { beforeAll, describe, expect, it } from 'vitest';
import { cacheCorta, olvidarPorEscritura } from '../src/lib/cacheCorta';
import { conMedida, anotarConsulta, encabezadoTiempos, registrarTiempo, resumenTiempos, rutaGenerica } from '../src/lib/medicion';

beforeAll(() => {
  process.env.JWT_ACCESS_SECRET = 'a'.repeat(40);
  process.env.JWT_REFRESH_SECRET = 'b'.repeat(40);
});

describe('cap-2 · caché corta (LAT-011)', () => {
  it('varias peticiones a la vez comparten un cálculo y el siguiente sale de la memoria', async () => {
    let n = 0;
    const calc = async () => { n++; await new Promise((r) => setTimeout(r, 5)); return { n }; };
    const [a, b] = await Promise.all([cacheCorta('prueba:a', 60_000, calc), cacheCorta('prueba:a', 60_000, calc)]);
    expect(a).toEqual({ n: 1 });
    expect(b).toBe(a);
    expect(await cacheCorta('prueba:a', 60_000, calc)).toBe(a);
    expect(n).toBe(1);
  });
  it('cualquier escritura la borra, y un cálculo que empezó antes no deja guardado el dato viejo', async () => {
    let n = 0;
    const lento = async () => { n++; await new Promise((r) => setTimeout(r, 10)); return n; };
    const viejo = cacheCorta('prueba:b', 60_000, lento);
    olvidarPorEscritura();
    expect(await viejo).toBe(1);
    expect(await cacheCorta('prueba:b', 60_000, lento)).toBe(2);
    olvidarPorEscritura();
    expect(await cacheCorta('prueba:b', 60_000, lento)).toBe(3);
  });
  it('vence a los ms indicados y no guarda un error', async () => {
    let n = 0;
    expect(await cacheCorta('prueba:c', 1, async () => ++n)).toBe(1);
    await new Promise((r) => setTimeout(r, 5));
    expect(await cacheCorta('prueba:c', 1, async () => ++n)).toBe(2);
    await expect(cacheCorta('prueba:d', 60_000, async () => { throw new Error('falla'); })).rejects.toThrow('falla');
    expect(await cacheCorta('prueba:d', 60_000, async () => 'bien')).toBe('bien');
  });
  it('exige el módulo en la clave', async () => {
    await expect(cacheCorta('sin-modulo', 1, async () => 1)).rejects.toThrow();
  });
});

describe('cap-1 · tiempos visibles (LAT-014)', () => {
  it('cada petición suma solo sus consultas, aunque corran a la vez', async () => {
    const a = { db: 0, n: 0 }, b = { db: 0, n: 0 };
    await Promise.all([
      conMedida(a, async () => { anotarConsulta(10); await new Promise((r) => setTimeout(r, 2)); anotarConsulta(5); }),
      conMedida(b, async () => { anotarConsulta(1); }),
    ]);
    expect(a).toEqual({ db: 15, n: 2 });
    expect(b).toEqual({ db: 1, n: 1 });
    expect(encabezadoTiempos(2, a, 30)).toBe('auth;dur=2.0, db;dur=15.0;desc="2 consultas", total;dur=30.0');
  });
  it('agrupa por ruta sin ids y resume p50, p95 y lentas', () => {
    expect(rutaGenerica('/api/pacientes/123/ficha')).toBe('/api/pacientes/:id/ficha');
    expect(rutaGenerica('/api/pacs/3f2a1b4c-0000-4000-8000-1234567890ab')).toBe('/api/pacs/:uuid');
    for (let i = 1; i <= 100; i++) registrarTiempo('GET /api/prueba', i * 10);
    const r = resumenTiempos().find((x) => x.ruta === 'GET /api/prueba')!;
    expect(r).toMatchObject({ n: 100, p50: 510, p95: 960, lentas: 50 });
  });
});

describe('cap-1 · token corto (SEG-L-017)', () => {
  it('el token no lleva la lista de permisos y al leerlo vienen vacíos (se toman de la base)', async () => {
    const { firmarAccess, verificarAccess } = await import('../src/lib/auth/jwt');
    const t = await firmarAccess({ sub: '7', rol: 'recepcion', fam: '3f2a1b4c-0000-4000-8000-1234567890ab' });
    expect(t.length).toBeLessThan(400);
    const cuerpo = JSON.parse(Buffer.from(t.split('.')[1]!, 'base64url').toString());
    expect(cuerpo.permisos).toBeUndefined();
    const c = await verificarAccess(t);
    expect(c).toMatchObject({ sub: '7', rol: 'recepcion', permisos: [] });
  });
});
