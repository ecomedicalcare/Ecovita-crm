/**
 * hon-4c2 · permiso por ruta en TODO Nómina (docs/seguridad.md). Dos partes:
 * 1. Cada ruta de Nómina, Ponche, Honorarios, Mis honorarios y el kiosco exporta solo GET/POST, y cada uno está envuelto
 *    entero en `conAuth('<su permiso>', …)`: ninguna acción queda fuera del permiso (se lee el archivo de la ruta).
 * 2. `conAuth` (el real) responde 403 sin el permiso, 401 sin sesión, y en ningún caso llama a la acción: no toca la base.
 * Sesión simulada y datos ficticios.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const s = vi.hoisted(() => ({ rol: 'recepcion', permisos: [] as string[], activo: true }));
vi.mock('../src/lib/pg', () => ({ sel: vi.fn(), uno: vi.fn(), ej: vi.fn(), tx: vi.fn() }));
vi.mock('../src/lib/auth/jwt', () => ({ verificarAccess: vi.fn(async () => ({ sub: '42', fam: 'f', rol: s.rol, permisos: s.permisos })) }));
vi.mock('../src/lib/auth/estado', () => ({ estadoSesion: vi.fn(async () => ({ activo: s.activo, famViva: true, rol: s.rol, permisos: s.permisos })) }));
vi.mock('../src/lib/alerta', () => ({ anotarLenta: vi.fn(), avisarError: vi.fn() }));
const { conAuth } = await import('../src/lib/auth/guard');

const leerRuta = (r: string) => readFileSync(fileURLToPath(new URL(`../src/app/api/${r}/[accion]/route.ts`, import.meta.url)), 'utf8');

const RUTAS = [
  { ruta: 'nomina', permiso: 'puede_ver_nomina' },
  { ruta: 'ponche', permiso: 'puede_ver_nomina' },
  { ruta: 'honorarios', permiso: 'puede_ver_honorarios' },
  { ruta: 'mis-honorarios', permiso: 'puede_ver_mis_honorarios' },
  { ruta: 'kiosco-ponche', permiso: 'puede_usar_kiosco_ponche' },
] as const;

describe('hon-4c2: cada ruta de Nómina está entera detrás de su permiso', () => {
  it.each(RUTAS)('/api/$ruta: GET y POST con conAuth(«$permiso»), sin otros métodos', ({ ruta, permiso }) => {
    const src = leerRuta(ruta);
    const metodos = [...src.matchAll(/^export (?:const|async function|function) (GET|POST|PUT|PATCH|DELETE)\b/gm)].map((m) => m[1]);
    expect(metodos.sort()).toEqual(['GET', 'POST']);
    for (const m of ['GET', 'POST']) expect(src).toMatch(new RegExp(`^export const ${m} = conAuth<P>\\('${permiso}', async`, 'm'));
    // Nada se despacha fuera del manejador protegido: no hay otro `export` con lógica
    expect(src.match(/^export /gm)?.length).toBe(3); // runtime, GET y POST
  });

  it('el portal del médico no se sirve con el permiso de gestión ni al revés', () => {
    expect(leerRuta('mis-honorarios')).not.toMatch(/puede_ver_honorarios'/);
    expect(leerRuta('honorarios')).not.toMatch(/puede_ver_mis_honorarios/);
  });
});

describe('hon-4c2: conAuth corta antes de la acción', () => {
  beforeEach(() => { s.rol = 'recepcion'; s.permisos = []; s.activo = true; });
  const pedir = async (permiso: string, auth = 'Bearer ficticio') => {
    const accion = vi.fn(async () => new Response('{}'));
    const h = conAuth<{ accion: string }>(permiso as never, accion);
    const r = await h(new Request('http://local/api/x/y', { headers: auth ? { authorization: auth } : {} }), { params: Promise.resolve({ accion: 'y' }) });
    return { status: r.status, cuerpo: await r.json(), llamada: accion.mock.calls.length };
  };

  it.each(RUTAS.map((r) => r.permiso))('sin %s → 403 «sin_permiso» y la acción no corre', async (permiso) => {
    const r = await pedir(permiso);
    expect(r).toMatchObject({ status: 403, llamada: 0 });
    expect(JSON.stringify(r.cuerpo)).toMatch(/sin_permiso/);
  });

  it('con otro permiso de Nómina tampoco entra (ver nómina no abre honorarios ni el portal)', async () => {
    s.permisos = ['puede_ver_nomina', 'puede_calcular_nomina', 'puede_aprobar_nomina', 'puede_pagar_nomina'];
    expect((await pedir('puede_ver_honorarios')).status).toBe(403);
    expect((await pedir('puede_ver_mis_honorarios')).status).toBe(403);
    s.permisos = ['puede_ver_mis_honorarios'];
    expect((await pedir('puede_ver_honorarios')).status).toBe(403);
    expect((await pedir('puede_ver_nomina')).status).toBe(403);
  });

  it('con su permiso la acción corre una vez', async () => {
    s.permisos = ['puede_ver_honorarios'];
    expect(await pedir('puede_ver_honorarios')).toMatchObject({ status: 200, llamada: 1 });
  });

  it('sin token o con la cuenta inactiva → 401 y la acción no corre', async () => {
    s.permisos = ['puede_ver_nomina'];
    expect(await pedir('puede_ver_nomina', '')).toMatchObject({ status: 401, llamada: 0 });
    s.activo = false;
    expect(await pedir('puede_ver_nomina')).toMatchObject({ status: 401, llamada: 0 });
  });
});
