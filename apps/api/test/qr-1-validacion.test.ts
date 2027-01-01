import { beforeEach, describe, expect, it, vi } from 'vitest';

const filas = vi.hoisted(() => [] as Record<string, unknown>[]);
// El alias @/ no se resuelve en vitest: cada ruta se simula (o se apunta al archivo real) por las dos vías
const { pg, lim } = vi.hoisted(() => ({ pg: () => ({ ej: vi.fn(async () => 1), uno: vi.fn(async () => filas.shift()), num: vi.fn(async () => 0), sel: vi.fn(async () => []) }),
  lim: () => ({ permitir: vi.fn(async () => true), intentos: vi.fn(async () => 0) }) }));
vi.mock('@/lib/pg', pg); vi.mock('../src/lib/pg', pg);
vi.mock('@/lib/limites', lim); vi.mock('../src/lib/limites', lim);
vi.mock('../src/lib/env', () => ({ env: () => ({ JWT_ACCESS_SECRET: 'x'.repeat(40) }) }));
vi.mock('@/lib/http', () => import('../src/lib/http'));
vi.mock('@/lib/validacion', () => import('../src/lib/validacion'));

const { mascaraNombre, mascaraDoc, crearPase, exigirPase } = await import('../src/lib/validacion');
const { pedirPase } = await import('../src/modulos/validacion/pase');
const tok = 'a'.repeat(32);

describe('qr-1 · paciente enmascarado', () => {
  it('iniciales del nombre', () => { expect(mascaraNombre('maría josé  Peña')).toBe('M. J. P.'); });
  it('últimos 4 del documento; nada si es muy corto', () => {
    expect(mascaraDoc('001-1234567-8')).toBe('•••• 5678');
    expect(mascaraDoc('123')).toBe('');
  });
});

describe('qr-1 · pase de descarga', () => {
  beforeEach(() => { filas.length = 0; });
  it('un pase sirve solo para su documento', () => {
    const { pase } = crearPase('indicacion', tok);
    expect(() => exigirPase('indicacion', tok, pase)).not.toThrow();
    expect(() => exigirPase('indicacion', 'b'.repeat(32), pase)).toThrow(/fecha de nacimiento/);
    expect(() => exigirPase('pacs', tok, pase)).toThrow();
    expect(() => exigirPase('indicacion', tok, null)).toThrow();
  });
  it('entrega el pase solo con la fecha de nacimiento correcta', async () => {
    // qr-2b: antes de la fecha se consulta si la visita tiene ticket (V6); aquí no lo tiene
    filas.push({ si: false }, { f: '1990-05-04' });
    await expect(pedirPase({ codigo: `IN-${tok}`, nacimiento: '1990-05-05' }, '203.0.113.4')).rejects.toMatchObject({ status: 403 });
    filas.push({ si: false }, { f: '1990-05-04' });
    const r = await pedirPase({ codigo: `IN-${tok}`, nacimiento: '1990-05-04' }, '203.0.113.4');
    expect(() => exigirPase('indicacion', tok, r.pase)).not.toThrow();
  });
  it('sin fecha de nacimiento en la ficha no se descarga; tipos sin descarga se rechazan', async () => {
    filas.push({ si: false }, { f: null });
    await expect(pedirPase({ codigo: `PA-${tok}`, nacimiento: '1990-05-04' }, 'x')).rejects.toMatchObject({ status: 409 });
    await expect(pedirPase({ codigo: `EV-${tok}`, nacimiento: '1990-05-04' }, 'x')).rejects.toMatchObject({ status: 400 });
  });
  it('qr-2b (V6): si la visita del documento tiene ticket, se descarga en el portal y no aquí', async () => {
    filas.push({ si: true });
    await expect(pedirPase({ codigo: `IN-${tok}`, nacimiento: '1990-05-04' }, 'x')).rejects.toMatchObject({ status: 409, codigo: 'portal' });
  });
});
