/** N1-10: cookies de acceso con prefijo __Secure- / __Host- y paso sin cerrar las sesiones de antes. Todo ficticio. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const w = vi.hoisted(() => ({ env: { COOKIE_SECURE: true }, llegan: {} as Record<string, string>, cabeceras: {} as Record<string, string>, puestas: [] as [string, string, Record<string, unknown>][] }));
vi.mock('../src/lib/env', () => ({ env: () => w.env }));
vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(new Headers(w.cabeceras)),
  cookies: () => Promise.resolve({ get: (n: string) => (n in w.llegan ? { value: w.llegan[n] } : undefined), set: (...a: [string, string, Record<string, unknown>]) => void w.puestas.push(a) }),
}));
import { borrarCookie, leerCookie, nombresCookie, nombresLeer, ponerCookie } from '../src/lib/auth/galletas';

const O = { sameSite: 'strict', path: '/api/auth', maxAge: 60 } as const;
beforeEach(() => { w.env.COOKIE_SECURE = true; w.llegan = {}; w.cabeceras = {}; w.puestas = []; vi.useFakeTimers({ now: Date.UTC(2027, 0, 2) }); });
afterEach(() => { vi.useRealTimers(); });

describe('cookies de acceso', () => {
  it('con https pone la de prefijo, Secure y HttpOnly, y borra la de antes', async () => {
    await ponerCookie('eco_rt', 'nueva', O);
    expect(w.puestas).toEqual([
      ['__Secure-eco_rt', 'nueva', { httpOnly: true, secure: true, ...O }],
      ['eco_rt', '', { httpOnly: true, secure: true, ...O, maxAge: 0 }],
    ]);
  });

  it('reconoce https por la cabecera de iisnode aunque falte COOKIE_SECURE', async () => {
    w.env.COOKIE_SECURE = false; w.cabeceras = { 'x-iisnode-https': 'on' };
    await ponerCookie('eco_rt', 'nueva', O);
    expect(w.puestas[0]![0]).toBe('__Secure-eco_rt');
  });

  it('por http (desarrollo) va sin prefijo', async () => {
    w.env.COOKIE_SECURE = false;
    await ponerCookie('eco_rt', 'x', O);
    expect(w.puestas).toEqual([['eco_rt', 'x', { httpOnly: true, secure: false, ...O }]]);
    w.llegan = { eco_rt: 'x' };
    expect(await leerCookie('eco_rt')).toBe('x');
  });

  it('manda la de prefijo; la de antes vale sola hasta el 1-feb-2027', async () => {
    w.llegan = { eco_rt: 'vieja' };
    expect(await leerCookie('eco_rt')).toBe('vieja');
    vi.setSystemTime(Date.UTC(2027, 1, 2));
    expect(await leerCookie('eco_rt')).toBeUndefined();
    w.llegan = { eco_rt: 'plantada', '__Secure-eco_rt': 'buena' };
    vi.setSystemTime(Date.UTC(2027, 0, 2));
    expect(await leerCookie('eco_rt')).toBe('buena');
  });

  it('al salir borra las dos, y la de prefijo con Secure', async () => {
    await borrarCookie('eco_rt', '/api/auth');
    expect(w.puestas.map(([n, v, o]) => [n, v, o.maxAge, o.secure, o.path])).toEqual([['__Secure-eco_rt', '', 0, true, '/api/auth'], ['eco_rt', '', 0, true, '/api/auth']]);
  });

  it('el dispositivo de confianza usa __Host-', () => {
    expect(nombresCookie('ecomed_trusted_device', true, '__Host-')[0]).toBe('__Host-ecomed_trusted_device');
    expect(nombresLeer('ecomed_trusted_device', true, '__Host-', Date.UTC(2027, 1, 2))).toEqual(['__Host-ecomed_trusted_device']);
  });
});
